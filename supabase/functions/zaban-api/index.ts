// Authenticated beta server. AI content generation is implemented but disabled until
// OPENAI_API_KEY + ZABAN_TEXT_MODEL secrets are set and a budget is reserved; it fails closed.
// Deploy only after validation of hosted Auth and redirect settings.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { fresh, reviewKey, dateKey, shiftDay, type State } from '../_shared/engine.ts';
import { readingForDay, readingLevels, type DailyReadings } from '../_shared/content.ts';
import { mutateSession, SessionError, type SessionCommand } from '../_shared/session.ts';
import {
  buildPrompt,
  buildDailyReadingPrompt,
  buildWordPrompt,
  estimateCents,
  estimateLookupCents,
  generationRequest,
  mergeGenerated,
  parseGenerated,
  parseDailyReadings,
  parseWordLookup,
} from '../_shared/generate.ts';
import { beginPlan, planDaily } from '../_shared/planner.ts';
const url = Deno.env.get('SUPABASE_URL')!;
const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const origin = Deno.env.get('ZABAN_APP_ORIGIN') || 'https://auveenhajar.github.io';
const redirect = Deno.env.get('ZABAN_INVITE_REDIRECT') || origin + '/Zaban/';
const admin = createClient(url, service, { auth: { persistSession: false } });
const headers = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  Vary: 'Origin',
};
const json = (value: unknown, status = 200) => Response.json(value, { status, headers });
// AI content generation is opt-in and fail-closed: it only runs when both a key and a
// model are configured as Edge secrets AND the user's budget reservation succeeds.
const aiConfigured = !!(Deno.env.get('OPENAI_API_KEY') && Deno.env.get('ZABAN_TEXT_MODEL'));
const aiInfo = (profile: { monthly_limit_cents: number }) => ({
  configured: aiConfigured,
  budget_cents: profile.monthly_limit_cents,
});
// Web Push: the public key is shared with the client so learners can subscribe in-app.
const pushInfo = { publicKey: Deno.env.get('VAPID_PUBLIC_KEY') ?? null };
async function openAiRequest(
  key: string,
  model: string,
  system: string,
  user: string,
  responseFormat: unknown,
  maxCompletionTokens?: number,
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        response_format: responseFormat,
        max_completion_tokens: maxCompletionTokens,
      }),
    });
    if (!res.ok) {
      const detail = (await res.text().catch(() => '')).slice(0, 300);
      console.error('zaban ai error', res.status, detail);
      const err = new Error('AI provider error ' + res.status + (detail ? ': ' + detail : ''));
      (err as { status?: number }).status = res.status;
      throw err;
    }
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string') throw new Error('The AI returned an empty response.');
    return JSON.parse(content);
  } finally {
    clearTimeout(timer);
  }
}
// Note: no temperature is sent — reasoning models reject non-default values.
async function callOpenAiJson(key: string, model: string, system: string, user: string, schema: unknown) {
  try {
    return await openAiRequest(key, model, system, user, {
      type: 'json_schema',
      json_schema: { name: 'zaban', strict: true, schema },
    });
  } catch (e) {
    // Some models do not accept json_schema; retry once in plain JSON mode.
    if ((e as { status?: number }).status === 400)
      return await openAiRequest(key, model, system, user, { type: 'json_object' });
    throw e;
  }
}
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (req.headers.get('origin') && req.headers.get('origin') !== origin)
    return json({ error: 'Forbidden origin' }, 403);
  if (Deno.env.get('ZABAN_SERVER_ENABLED') !== 'true')
    return json({ error: 'Server integration disabled' }, 503);
  const token = req.headers.get('authorization')?.replace(/^Bearer /i, '');
  if (!token) return json({ error: 'Authentication required' }, 401);
  const {
    data: { user },
    error: authError,
  } = await admin.auth.getUser(token);
  if (authError || !user || !user.email_confirmed_at) return json({ error: 'Authentication required' }, 401);
  let { data: profile } = await admin
    .from('profiles')
    .select('id,name,role,status,monthly_limit_cents')
    .eq('id', user.id)
    .maybeSingle();
  if (!profile && user.email && user.email_confirmed_at) {
    const { data: claimed, error } = await admin.rpc('claim_zaban_owner', {
      p_user: user.id,
      p_email: user.email.toLowerCase(),
    });
    if (error) return json({ error: 'Account activation unavailable' }, 503);
    if (claimed) {
      const r = await admin
        .from('profiles')
        .select('id,name,role,status,monthly_limit_cents')
        .eq('id', user.id)
        .single();
      profile = r.data;
    }
  }
  if (profile?.status !== 'active') return json({ error: 'Inactive account' }, 403);
  try {
    const raw = await req.text();
    if (raw.length > 9000) return json({ error: 'Request too large' }, 413);
    const body = JSON.parse(raw);
    const action = body.action;
    if (
      action === 'me' ||
      [
        'start',
        'answer',
        'finish',
        'word',
        'word_remove',
        'goal',
        'name',
        'reminders',
        'flag',
        'freeze',
      ].includes(action)
    ) {
      let { data: row, error } = await admin
        .from('learner_state')
        .select('state,revision')
        .eq('user_id', user.id)
        .maybeSingle();
      if (error) return json({ error: 'Progress unavailable' }, 503);
      if (!row) {
        const initial = fresh();
        if (typeof body.timezone === 'string') {
          try {
            new Intl.DateTimeFormat('en', { timeZone: body.timezone });
            initial.prefs.timezone = body.timezone;
          } catch {}
        }
        const { error: createError } = await admin
          .from('learner_state')
          .upsert({ user_id: user.id, state: initial }, { onConflict: 'user_id', ignoreDuplicates: true });
        if (createError) return json({ error: 'Progress initialization failed' }, 503);
        const r = await admin.from('learner_state').select('state,revision').eq('user_id', user.id).single();
        if (r.error || !r.data) return json({ error: 'Progress unavailable' }, 503);
        row = r.data;
      }
      if (action === 'me')
        return json({
          profile,
          ai: aiInfo(profile),
          push: pushInfo,
          state: row.state,
          revision: row.revision,
        });
      const state = row.state as State;
      let next: State;
      try {
        next = mutateSession(state, body as SessionCommand, new Date());
      } catch (e) {
        if (e instanceof SessionError) return json({ error: e.message }, 409);
        throw e;
      }
      if (next === state)
        return json({ profile, ai: aiInfo(profile), push: pushInfo, state, revision: row.revision });
      const { data: saved, error: writeError } = await admin
        .from('learner_state')
        .update({ state: next, revision: row.revision + 1, updated_at: new Date().toISOString() })
        .eq('user_id', user.id)
        .eq('revision', row.revision)
        .select('state,revision')
        .maybeSingle();
      if (writeError) return json({ error: 'Could not save progress' }, 503);
      if (!saved) return json({ error: 'Progress changed on another device. Refresh and resume.' }, 409);
      return json({
        profile,
        ai: aiInfo(profile),
        push: pushInfo,
        state: saved.state,
        revision: saved.revision,
      });
    }
    if (action === 'daily_readings') {
      const { data: learner, error } = await admin
        .from('learner_state')
        .select('timezone:state->prefs->>timezone')
        .eq('user_id', user.id)
        .maybeSingle();
      if (error || !learner) return json({ error: 'Progress unavailable' }, 503);
      const day = dateKey(new Date(), learner.timezone);
      const yesterday = shiftDay(day, -1);
      const { data: cached, error: cacheError } = await admin
        .from('daily_readings')
        .select('civil_day,passages')
        .in('civil_day', [day, yesterday]);
      if (cacheError) return json({ error: 'Daily readings unavailable' }, 503);
      const existing = cached.find((row) => row.civil_day === day);
      if (
        existing ||
        !aiConfigured ||
        profile.monthly_limit_cents < 4 ||
        Deno.env.get('ZABAN_DAILY_READINGS_ENABLED') !== 'true'
      )
        return json({ day, readings: existing?.passages ?? null });

      const previous =
        parseDailyReadings(cached.find((row) => row.civil_day === yesterday)?.passages) ??
        (Object.fromEntries(
          readingLevels.map((level) => [level, readingForDay(level, yesterday)]),
        ) as DailyReadings);
      const { data: claim, error: claimError } = await admin
        .from('daily_readings')
        .upsert({ civil_day: day }, { onConflict: 'civil_day', ignoreDuplicates: true })
        .select('civil_day')
        .maybeSingle();
      if (claimError || !claim) return json({ day, readings: null });

      const { data: reservation, error: reserveError } = await admin.rpc('reserve_ai', {
        p_user: user.id,
        p_cents: 4,
      });
      if (reserveError || !reservation) {
        // Another learner with budget can try later. No provider request was made.
        await admin.from('daily_readings').delete().eq('civil_day', day);
        return json({ day, readings: null });
      }
      try {
        const { system, user: prompt, schema } = buildDailyReadingPrompt(day, previous);
        const raw = await openAiRequest(
          Deno.env.get('OPENAI_API_KEY')!,
          Deno.env.get('ZABAN_TEXT_MODEL')!,
          system,
          prompt,
          { type: 'json_schema', json_schema: { name: 'daily_readings', strict: true, schema } },
          1800,
        );
        const passages = parseDailyReadings(raw, previous);
        if (passages) {
          const { error: saveError } = await admin
            .from('daily_readings')
            .update({ passages })
            .eq('civil_day', day);
          if (!saveError) return json({ day, readings: passages });
        }
      } catch {
        // Keep the claim and reservation: the provider may have billed this attempt.
      }
      return json({ day, readings: null });
    }
    if (action === 'generate') {
      if (!aiConfigured) return json({ error: 'AI integration not configured' }, 503);
      let { data: row, error } = await admin
        .from('learner_state')
        .select('state,revision')
        .eq('user_id', user.id)
        .maybeSingle();
      if (error || !row) return json({ error: 'Progress unavailable' }, 503);
      const state = row.state as State;
      const spec = generationRequest(state);
      const estimate = estimateCents(spec);
      // Reserve budget atomically before any provider call; the reservation counts against
      // the cap even if reconciliation is deferred, so we never under-count.
      const { data: reservation, error: reserveError } = await admin.rpc('reserve_ai', {
        p_user: user.id,
        p_cents: estimate,
      });
      if (reserveError || !reservation) return json({ error: 'AI budget unavailable' }, 503);
      try {
        const { system, user: prompt, schema } = buildPrompt(spec);
        const raw = await callOpenAiJson(
          Deno.env.get('OPENAI_API_KEY')!,
          Deno.env.get('ZABAN_TEXT_MODEL')!,
          system,
          prompt,
          schema,
        );
        const existing = [
          ...Object.values(state.reviews).map((r) => r.skill + ':' + r.concept),
          ...(state.generated ?? []).map(reviewKey),
        ];
        const exercises = parseGenerated(spec, raw, existing);
        const merged = mergeGenerated(state, exercises);
        if (merged === state)
          return json({
            profile,
            ai: aiInfo(profile),
            push: pushInfo,
            state,
            revision: row.revision,
            generated: 0,
          });
        // Rebuild an unstarted session so freshly generated material appears immediately instead of
        // waiting for the next session. A session that has already progressed is left untouched.
        let result = merged;
        const pending = merged.pendingSession;
        if (pending && pending.sessionId && (pending.cursor ?? 0) === 0) {
          const day = pending.createdDay ?? dateKey(new Date(), merged.prefs.timezone);
          result = {
            ...merged,
            pendingSession: beginPlan(
              planDaily({ ...merged, pendingSession: undefined }),
              pending.sessionId,
              day,
            ),
          };
        }
        const { data: saved, error: writeError } = await admin
          .from('learner_state')
          .update({ state: result, revision: row.revision + 1, updated_at: new Date().toISOString() })
          .eq('user_id', user.id)
          .eq('revision', row.revision)
          .select('state,revision')
          .maybeSingle();
        if (writeError || !saved) return json({ error: 'Could not save generated content' }, 409);
        return json({
          profile,
          ai: aiInfo(profile),
          push: pushInfo,
          state: saved.state,
          revision: saved.revision,
          generated: exercises.length,
        });
      } catch (e) {
        await admin.from('ai_usage').delete().eq('id', reservation);
        return json({ error: e instanceof Error ? e.message : 'Content generation failed' }, 503);
      }
    }
    if (action === 'lookup') {
      if (!aiConfigured) return json({ error: 'AI integration not configured' }, 503);
      const en = String(body.en || '').trim();
      if (!en || en.length > 200) return json({ error: 'Enter an English word or phrase' }, 400);
      const { data: row, error } = await admin
        .from('learner_state')
        .select('state,revision')
        .eq('user_id', user.id)
        .maybeSingle();
      if (error || !row) return json({ error: 'Progress unavailable' }, 503);
      const state = row.state as State;
      const { data: reservation, error: reserveError } = await admin.rpc('reserve_ai', {
        p_user: user.id,
        p_cents: estimateLookupCents(),
      });
      if (reserveError || !reservation) return json({ error: 'AI budget unavailable' }, 503);
      try {
        const { system, user: prompt, schema } = buildWordPrompt(en);
        const raw = await callOpenAiJson(
          Deno.env.get('OPENAI_API_KEY')!,
          Deno.env.get('ZABAN_TEXT_MODEL')!,
          system,
          prompt,
          schema,
        );
        const parsed = parseWordLookup(raw);
        if (!parsed) throw new Error('unusable response');
        const merged = state.words.some((w) => w.fa === parsed.fa)
          ? state
          : { ...state, words: [...state.words, { fa: parsed.fa, en: parsed.en }] };
        if (merged === state)
          return json({
            profile,
            ai: aiInfo(profile),
            push: pushInfo,
            state,
            revision: row.revision,
            word: parsed,
          });
        const { data: saved, error: writeError } = await admin
          .from('learner_state')
          .update({ state: merged, revision: row.revision + 1, updated_at: new Date().toISOString() })
          .eq('user_id', user.id)
          .eq('revision', row.revision)
          .select('state,revision')
          .maybeSingle();
        if (writeError || !saved) return json({ error: 'Could not save the word' }, 409);
        return json({
          profile,
          ai: aiInfo(profile),
          push: pushInfo,
          state: saved.state,
          revision: saved.revision,
          word: parsed,
        });
      } catch (e) {
        await admin.from('ai_usage').delete().eq('id', reservation);
        return json({ error: e instanceof Error ? e.message : 'Could not look up that word' }, 503);
      }
    }
    if (action === 'push_subscribe') {
      const sub = body.subscription as Record<string, unknown> | undefined;
      if (!sub || typeof sub !== 'object' || typeof sub.endpoint !== 'string' || sub.endpoint.length > 1000)
        return json({ error: 'Invalid subscription' }, 400);
      const { error } = await admin
        .from('push_subscriptions')
        .upsert({ user_id: user.id, endpoint: sub.endpoint, subscription: sub }, { onConflict: 'endpoint' });
      if (error) return json({ error: 'Could not save subscription' }, 503);
      return json({ ok: true });
    }
    if (action === 'push_unsubscribe') {
      const endpoint = String(body.endpoint || '');
      if (!endpoint) return json({ error: 'Invalid subscription' }, 400);
      await admin.from('push_subscriptions').delete().eq('user_id', user.id).eq('endpoint', endpoint);
      return json({ ok: true });
    }
    if (action === 'accounts') {
      if (profile.role !== 'admin') return json({ error: 'Administrator required' }, 403);
      const { data, error } = await admin
        .from('profiles')
        .select('id,name,role,status,monthly_limit_cents')
        .order('created_at');
      if (error) return json({ error: 'Cannot load accounts' }, 503);
      return json({ accounts: data });
    }
    if (action === 'invite') {
      if (profile.role !== 'admin') return json({ error: 'Administrator required' }, 403);
      const email = String(body.email || '')
          .trim()
          .toLowerCase(),
        name = String(body.name || '').trim();
      if (!email.includes('@') || email.length > 254 || !name || name.length > 80)
        return json({ error: 'Invalid invitation' }, 400);
      const budget = Number(body.budget_cents ?? 500);
      if (!Number.isInteger(budget) || budget < 0 || budget > 10000)
        return json({ error: 'Invalid budget' }, 400);
      // Auth provider owns the one-time invitation link lifecycle; public signup remains disabled.
      const { data, error } = await admin.auth.admin.generateLink({
        type: 'invite',
        email,
        options: { redirectTo: redirect, data: { name } },
      });
      if (error || !data.user) return json({ error: 'Invite could not be created' }, 409);
      const { error: profileError } = await admin
        .from('profiles')
        .insert({ id: data.user.id, name, role: 'learner', monthly_limit_cents: budget });
      if (profileError)
        return json({ error: 'Invite generated but account registration failed; review manually' }, 409);
      await admin
        .from('audit_logs')
        .insert({ actor: user.id, action: 'invite_created', details: { target: data.user.id } });
      return json({ invite_url: data.properties.action_link, user_id: data.user.id });
    }
    if (action === 'account_status') {
      if (profile.role !== 'admin') return json({ error: 'Administrator required' }, 403);
      if (
        !['active', 'suspended'].includes(body.status) ||
        typeof body.user_id !== 'string' ||
        body.user_id === user.id
      )
        return json({ error: 'Invalid status request' }, 400);
      const { data, error } = await admin
        .from('profiles')
        .update({ status: body.status })
        .eq('id', body.user_id)
        .eq('role', 'learner')
        .select('id')
        .maybeSingle();
      if (error || !data) return json({ error: 'Account not found' }, 404);
      await admin.from('audit_logs').insert({
        actor: user.id,
        action: 'account_status',
        details: { target: data.id, status: body.status },
      });
      return json({ ok: true });
    }
    if (action === 'export') {
      const tables = [
        'learner_state',
        'attempts',
        'review_cards',
        'lesson_progress',
        'daily_activity',
        'learner_preferences',
        'saved_vocabulary',
      ] as const;
      const result: Record<string, unknown> = {};
      for (const table of tables) {
        const { data, error } = await admin.from(table).select('*').eq('user_id', user.id);
        if (error) return json({ error: 'Export incomplete' }, 500);
        result[table] = data;
      }
      return json(result);
    }
    // Fail closed; no paid calls or untrusted grading until model/rate configuration and live verification.
    if (['grade', 'tutor', 'audio', 'transcribe'].includes(action))
      return json({ error: 'AI integration not enabled in this milestone' }, 503);
    return json({ error: 'Unsupported action' }, 400);
  } catch {
    return json({ error: 'Invalid or failed request' }, 400);
  }
});
