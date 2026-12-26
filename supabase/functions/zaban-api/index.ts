// Authenticated beta server. AI requests require a configured model and a budget reservation.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { fresh, dateKey, shiftDay, streak, type State } from '../_shared/engine.ts';
import { readingForDay, readingLevels, type DailyReadings, type Exercise } from '../_shared/content.ts';
import {
  answerExercise,
  currentExercise,
  answeredExercise,
  mutateSession,
  needsLanguageGrade,
  SessionError,
  type AnswerCommand,
  type PracticeEvaluation,
  type SessionCommand,
} from '../_shared/session.ts';
import { pronunciationAnswer } from '../_shared/pronunciation.ts';
import { gradePrompt, parseEvaluation, recordingFile, synthesize, transcribe } from './practice-ai.ts';
import { recordingByteLimit } from '../_shared/practice-audio.ts';
import {
  audioCost,
  gradeCost,
  gradeOutputLimit,
  gradePromptByteLimit,
  practiceModels,
  transcriptionCost,
} from './practice-cost.ts';
import {
  buildDailyReadingPrompt,
  buildPersianNamePrompt,
  buildWordPrompt,
  estimateLookupCents,
  parseDailyReadings,
  parseWordLookup,
  persianName,
} from '../_shared/generate.ts';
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
const practiceKey =
  Deno.env.get('ZABAN_PRACTICE_AI_ENABLED') === 'true' ? Deno.env.get('OPENAI_API_KEY') : undefined;
const practiceText = Deno.env.get('ZABAN_PRACTICE_TEXT_MODEL') || practiceModels.grade;
const transcriptionModel = Deno.env.get('ZABAN_TRANSCRIPTION_MODEL') || practiceModels.transcription;
const speechModel = Deno.env.get('ZABAN_SPEECH_MODEL') || practiceModels.audio;
const speechCache = new Map<string, Promise<Uint8Array<ArrayBuffer>>>();
class PracticeError extends Error {}

async function reservePractice(user: string, kind: 'speaking' | 'writing' | 'listening') {
  const { data, error } = await admin.rpc('zaban_reserve_practice', {
    p_user: user,
    p_kind: kind,
  });
  if (error || !data)
    throw new PracticeError('AI practice budget is unavailable. You can skip without a score.');
  return data as Record<'practice_grade' | 'practice_transcription' | 'practice_audio', string>;
}

async function recordPracticeCost(
  reservation: string,
  cents: number | null,
  tokens?: {
    input_tokens: number;
    output_tokens: number;
  },
) {
  if (cents === null && !tokens) return;
  const { error } = await admin
    .from('ai_usage')
    .update({ ...tokens, actual_cents: cents })
    .eq('id', reservation)
    .is('actual_cents', null);
  if (error) console.error('Could not reconcile practice usage', error.code);
}

function practiceGradePrompt(exercise: Exercise, response: string) {
  const prompt = gradePrompt(exercise, response);
  if (new TextEncoder().encode(JSON.stringify(prompt)).length > gradePromptByteLimit)
    throw new PracticeError('This answer is too long to check. Try a shorter answer.');
  return prompt;
}

async function requestBytes(req: Request, limit: number) {
  const reader = req.body?.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let size = 0;
  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return null;
      }
      chunks.push(new Uint8Array(value));
    }
  }
  return new Blob(chunks);
}
// Web Push: the public key is shared with the client so learners can subscribe in-app.
const pushInfo = { publicKey: Deno.env.get('VAPID_PUBLIC_KEY') ?? null };
async function openAiRequest(
  key: string,
  model: string,
  system: string,
  user: string,
  responseFormat: unknown,
  reservation: string,
  maxCompletionTokens: number,
  meterPractice = false,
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
      console.error('zaban ai error', res.status);
      const err = new Error('AI provider error ' + res.status + (detail ? ': ' + detail : ''));
      (err as { status?: number }).status = res.status;
      throw err;
    }
    const data = await res.json();
    const usage = data?.usage;
    if (Number.isInteger(usage?.prompt_tokens) && Number.isInteger(usage?.completion_tokens)) {
      const cached = usage.prompt_tokens_details?.cached_tokens ?? 0;
      const billedModel = typeof data.model === 'string' ? data.model : model;
      const cost =
        meterPractice &&
        (billedModel === practiceModels.grade || /^gpt-4o-mini-\d{4}-\d{2}-\d{2}$/.test(billedModel))
          ? gradeCost(usage.prompt_tokens, usage.completion_tokens, cached)
          : null;
      const { error } = await admin
        .from('ai_usage')
        .update({
          model: billedModel,
          input_tokens: usage.prompt_tokens,
          cached_input_tokens: cached,
          output_tokens: usage.completion_tokens,
          ...(cost !== null ? { actual_cents: cost } : {}),
        })
        .eq('id', reservation);
      if (error) console.error('Could not record AI token usage', error.code);
    }
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string') throw new Error('The AI returned an empty response.');
    return JSON.parse(content);
  } finally {
    clearTimeout(timer);
  }
}
// Note: no temperature is sent — reasoning models reject non-default values.
async function callOpenAiJson(
  key: string,
  model: string,
  system: string,
  user: string,
  schema: unknown,
  reservation: string,
) {
  try {
    return await openAiRequest(
      key,
      model,
      system,
      user,
      { type: 'json_schema', json_schema: { name: 'zaban', strict: true, schema } },
      reservation,
      1024,
    );
  } catch (e) {
    // Some models do not accept json_schema; retry once in plain JSON mode.
    if ((e as { status?: number }).status === 400)
      return await openAiRequest(key, model, system, user, { type: 'json_object' }, reservation, 1024);
    throw e;
  }
}
async function evaluate(
  { system, user, schema, exactMatch }: ReturnType<typeof gradePrompt>,
  reservation: string,
  transcript?: string,
) {
  try {
    const raw = await openAiRequest(
      practiceKey!,
      practiceText,
      system,
      user,
      { type: 'json_schema', json_schema: { name: 'practice_grade', strict: true, schema } },
      reservation,
      gradeOutputLimit,
      true,
    );
    const grade = parseEvaluation(raw, transcript);
    if (grade) return exactMatch === null || exactMatch === grade.correct ? grade : undefined;
  } catch {
    throw new PracticeError('Feedback could not load. Try again or skip without a score.');
  }
  throw new PracticeError(
    transcript
      ? 'The recording could not be graded confidently. Please try recording again.'
      : 'Feedback could not load. Try again or skip without a score.',
  );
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
  let canManageLearners = false;
  if (profile.role === 'admin') {
    const { data, error } = await admin.rpc('zaban_is_owner', { p_user: user.id });
    canManageLearners = !error && data === true;
  }
  const clientProfile = { ...profile, can_manage_learners: canManageLearners };
  try {
    const contentType = req.headers.get('content-type') ?? '';
    const multipart = contentType.startsWith('multipart/form-data;');
    const raw = await requestBytes(req, multipart ? recordingByteLimit + 9000 : 9000);
    if (!raw) return json({ error: 'Request too large' }, 413);
    const form = multipart
      ? await new Response(raw, { headers: { 'Content-Type': contentType } }).formData()
      : null;
    const payload = form ? form.get('answer') : await raw.text();
    if (typeof payload !== 'string' || payload.length > 9000) return json({ error: 'Invalid request' }, 400);
    const body = JSON.parse(payload);
    const action = body.action;
    if (form && action !== 'answer') return json({ error: 'Invalid recording request' }, 400);
    if (
      action === 'me' ||
      [
        'start',
        'answer',
        'pause',
        'mini_lesson',
        'audio',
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
        if (action === 'audio' || action === 'answer' || action === 'mini_lesson')
          return json({ error: 'No active practice' }, 409);
        const initial = fresh();
        if (typeof body.timezone === 'string') {
          try {
            new Intl.DateTimeFormat('en', { timeZone: body.timezone });
            initial.prefs.timezone = body.timezone;
          } catch {
            // Keep the default time zone when the client sends an invalid zone.
          }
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
          profile: clientProfile,
          push: pushInfo,
          state: row.state,
          revision: row.revision,
        });
      const state = row.state as State;
      const now = new Date();
      let next: State;
      let evaluation: PracticeEvaluation | undefined;
      try {
        if (action === 'audio') {
          const answered =
            body.attempt_id === undefined
              ? undefined
              : answeredExercise(state, body.session_id, body.exercise_id, body.attempt_id);
          const exercise = answered?.exercise ?? currentExercise(state, body.session_id, body.exercise_id);
          const text = answered ? pronunciationAnswer(exercise, answered.result.example) : exercise.audio;
          if (!text || text.length > 240) return json({ error: 'No audio for this exercise' }, 400);
          if (!practiceKey || speechModel !== practiceModels.audio)
            return json({ error: 'AI listening audio is unavailable.' }, 503);
          const cacheKey = JSON.stringify([exercise.register, text]);
          let pending = speechCache.get(cacheKey);
          if (!pending) {
            pending = (async () => {
              const { practice_audio: reservation } = await reservePractice(user.id, 'listening');
              const speech = await synthesize(practiceKey, speechModel, text, exercise.register);
              const tokens =
                speech.inputTokens !== undefined && speech.outputTokens !== undefined
                  ? { input_tokens: speech.inputTokens, output_tokens: speech.outputTokens }
                  : undefined;
              await recordPracticeCost(reservation, audioCost(speech.usage), tokens);
              return speech.wav;
            })();
            speechCache.set(cacheKey, pending);
            if (speechCache.size > 16) speechCache.delete(speechCache.keys().next().value!);
            void pending.catch(() => {
              if (speechCache.get(cacheKey) === pending) speechCache.delete(cacheKey);
            });
          }
          const audio = await pending.catch((error) => {
            if (error instanceof PracticeError) throw error;
            throw new PracticeError('Persian audio could not load. Try again or skip without a score.');
          });
          return new Response(audio, {
            headers: { ...headers, 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' },
          });
        }
        if (action === 'answer') {
          const command = body as AnswerCommand;
          const exercise = answerExercise(state, command);
          const speaking = exercise?.kind === 'speak' && !command.skip && command.unknown !== true;
          if (speaking && command.revealed)
            return json({ error: 'Record a new answer before checking.' }, 400);
          if (exercise && needsLanguageGrade(exercise, command)) {
            if (
              !practiceKey ||
              practiceText !== practiceModels.grade ||
              (speaking && transcriptionModel !== practiceModels.transcription)
            )
              throw new PracticeError('Feedback is unavailable. You can skip without a score.');
            if (speaking) {
              const file = await recordingFile(form?.get('recording') ?? null);
              if (!file || command.revealed)
                return json({ error: 'Record a new answer (up to 15 seconds) before checking.' }, 400);
              const reservations = await reservePractice(user.id, 'speaking');
              const gradeReservation = reservations.practice_grade;
              let speech;
              try {
                speech = await transcribe(practiceKey, transcriptionModel, file);
              } catch {
                // The grader was never called; the transcription attempt may still be billed.
                await admin.from('ai_usage').delete().eq('id', gradeReservation);
                throw new PracticeError(
                  'Could not transcribe your recording. Try again or record another answer.',
                );
              }
              await recordPracticeCost(
                reservations.practice_transcription,
                transcriptionCost(speech.seconds),
              );
              const transcript = speech.transcript;
              if (!transcript) {
                await admin.from('ai_usage').delete().eq('id', gradeReservation);
                return json({ error: 'No clear speech was detected. Please record again.' }, 422);
              }
              let prompt: ReturnType<typeof practiceGradePrompt>;
              try {
                prompt = practiceGradePrompt(exercise, transcript);
              } catch (error) {
                await admin.from('ai_usage').delete().eq('id', gradeReservation);
                throw error;
              }
              evaluation = await evaluate(prompt, gradeReservation, transcript);
            } else {
              const prompt = practiceGradePrompt(exercise, command.response);
              const { practice_grade: reservation } = await reservePractice(user.id, 'writing');
              evaluation = await evaluate(prompt, reservation);
            }
          }
        }
        next = mutateSession(state, body as SessionCommand, now, evaluation);
      } catch (e) {
        if (e instanceof SessionError) return json({ error: e.message }, 409);
        if (e instanceof PracticeError) return json({ error: e.message }, 503);
        throw e;
      }
      if (next === state)
        return json({ profile: clientProfile, push: pushInfo, state, revision: row.revision });
      let { data: saved, error: writeError } = await admin
        .from('learner_state')
        .update({ state: next, revision: row.revision + 1, updated_at: new Date().toISOString() })
        .eq('user_id', user.id)
        .eq('revision', row.revision)
        .select('state,revision')
        .maybeSingle();
      // Reuse the provider verdict when an unrelated state update wins the first write.
      if (!writeError && !saved && (evaluation || action === 'pause' || action === 'mini_lesson')) {
        const { data: latest } = await admin
          .from('learner_state')
          .select('state,revision')
          .eq('user_id', user.id)
          .maybeSingle();
        if (latest) {
          try {
            const merged = mutateSession(latest.state, body as SessionCommand, now, evaluation);
            if (merged === latest.state) saved = latest;
            else
              ({ data: saved, error: writeError } = await admin
                .from('learner_state')
                .update({
                  state: merged,
                  revision: latest.revision + 1,
                  updated_at: new Date().toISOString(),
                })
                .eq('user_id', user.id)
                .eq('revision', latest.revision)
                .select('state,revision')
                .maybeSingle());
          } catch (error) {
            if (!(error instanceof SessionError)) throw error;
          }
        }
      }
      if (writeError) return json({ error: 'Could not save progress' }, 503);
      if (!saved) return json({ error: 'Progress changed on another device. Refresh and resume.' }, 409);
      return json({
        profile: clientProfile,
        push: pushInfo,
        state: saved.state,
        revision: saved.revision,
      });
    }
    if (action === 'persian_name') {
      const { data: learner, error } = await admin
        .from('learner_state')
        .select('name:state->prefs->>faName')
        .eq('user_id', user.id)
        .maybeSingle();
      if (error || !learner) return json({ error: 'Progress unavailable' }, 503);
      if (learner.name != null) return json({ faName: learner.name });

      const profileName = profile.name.trim();
      let spelling = persianName(profileName);
      if (!spelling && aiConfigured && profileName.length > 0 && profileName.length <= 80) {
        const { data: reservation } = await admin.rpc('zaban_reserve_persian_name', { p_user: user.id });
        if (reservation) {
          try {
            const { system, user: prompt, schema } = buildPersianNamePrompt(profileName);
            const result = await openAiRequest(
              Deno.env.get('OPENAI_API_KEY')!,
              Deno.env.get('ZABAN_TEXT_MODEL')!,
              system,
              prompt,
              { type: 'json_schema', json_schema: { name: 'persian_profile_name', strict: true, schema } },
              reservation,
              512,
            );
            spelling = persianName(result?.name);
          } catch {
            // The greeting and manual name editor remain available if the provider is unavailable.
          }
        }
      }
      if (!spelling) return json({ faName: null });
      const { data: saved, error: saveError } = await admin.rpc('zaban_save_persian_name', {
        p_user: user.id,
        p_name: spelling,
      });
      if (saveError) return json({ error: 'Could not save Persian name' }, 503);
      return json({ faName: saved ?? null });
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

      const { data: reservation, error: reserveError } = await admin.rpc('reserve_ai_usage', {
        p_user: user.id,
        p_cents: 4,
        p_purpose: 'daily_readings',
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
          reservation,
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
      const { data: reservation, error: reserveError } = await admin.rpc('reserve_ai_usage', {
        p_user: user.id,
        p_cents: estimateLookupCents(),
        p_purpose: 'word_lookup',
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
          reservation,
        );
        const parsed = parseWordLookup(raw);
        if (!parsed) throw new Error('unusable response');
        const existing = state.words.find((word) => word.fa === parsed.fa);
        const merged = existing
          ? parsed.pronunciation && !existing.pronunciation
            ? {
                ...state,
                words: state.words.map((word) =>
                  word === existing ? { ...word, pronunciation: parsed.pronunciation } : word,
                ),
              }
            : state
          : {
              ...state,
              words: [...state.words, { fa: parsed.fa, en: parsed.en, pronunciation: parsed.pronunciation }],
            };
        if (merged === state)
          return json({
            profile: clientProfile,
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
          profile: clientProfile,
          push: pushInfo,
          state: saved.state,
          revision: saved.revision,
          word: parsed,
        });
      } catch (e) {
        // A provider call may have been billed even if its output could not be used.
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
      if (!canManageLearners) return json({ error: 'Owner access required' }, 403);
      const now = new Date();
      const month = body.month ?? now.toISOString().slice(0, 7);
      if (typeof month !== 'string' || !/^[2-9]\d{3}-(0[1-9]|1[0-2])$/.test(month))
        return json({ error: 'Choose a valid reporting month' }, 400);
      const pageSize = 200;
      const accounts = [];
      for (let offset = 0; ; offset += pageSize) {
        const { data, error } = await admin
          .rpc('zaban_learner_report', { p_owner: user.id, p_month: `${month}-01` })
          .order('name')
          .order('id')
          .range(offset, offset + pageSize - 1);
        if (error) return json({ error: 'Cannot load accounts' }, 503);
        for (const { streak_state, ...learner } of data) {
          accounts.push({ ...learner, streak: streak_state ? streak(streak_state, now) : 0 });
        }
        if (data.length < pageSize) break;
      }
      return json({ accounts, month });
    }
    if (action === 'invite') {
      if (!canManageLearners) return json({ error: 'Owner access required' }, 403);
      const email = String(body.email || '')
          .trim()
          .toLowerCase(),
        name = String(body.name || '').trim();
      if (!email.includes('@') || email.length > 254 || !name || name.length > 80)
        return json({ error: 'Invalid invitation' }, 400);
      const budget = Number(body.budget_cents ?? 500);
      if (!Number.isInteger(budget) || budget < 0 || budget > 10000)
        return json({ error: 'Invalid budget' }, 400);
      const { data: existingStatus, error: lookupError } = await admin.rpc('zaban_invitation_status', {
        p_owner: user.id,
        p_email: email,
      });
      if (lookupError) return json({ error: 'Could not check for an existing learner' }, 503);
      if (existingStatus === 'suspended')
        return json(
          { error: 'This account is under Disabled. Reactivate it there to get a setup link.' },
          409,
        );
      if (existingStatus)
        return json({ error: 'This account already exists. Use its row in the Active list.' }, 409);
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
    if (action === 'account_setup_link') {
      if (!canManageLearners) return json({ error: 'Owner access required' }, 403);
      const target = body.user_id;
      if (
        typeof target !== 'string' ||
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(target) ||
        target.toLowerCase() === user.id.toLowerCase()
      )
        return json({ error: 'Choose a learner account' }, 400);
      const { data: learner, error: learnerError } = await admin
        .from('profiles')
        .select('status')
        .eq('id', target)
        .maybeSingle();
      if (learnerError) return json({ error: 'Could not look up learner account' }, 503);
      if (learner?.status !== 'active')
        return json({ error: 'Reactivate this learner to get a setup link' }, 409);
      const { data: account, error: accountError } = await admin.auth.admin.getUserById(target);
      if (accountError || !account.user?.email) return json({ error: 'Learner account unavailable' }, 503);
      if (account.user.email_confirmed_at) return json({ kind: 'app', link: redirect });
      const { data, error } = await admin.auth.admin.generateLink({
        type: 'invite',
        email: account.user.email,
        options: { redirectTo: redirect },
      });
      if (error || data.user?.id !== target || !data.properties?.action_link)
        return json({ error: 'Could not renew the invitation link' }, 409);
      await admin.from('audit_logs').insert({
        actor: user.id,
        action: 'invite_renewed',
        details: { target },
      });
      return json({ kind: 'invite', link: data.properties.action_link });
    }
    if (action === 'account_ai_limit') {
      if (!canManageLearners) return json({ error: 'Owner access required' }, 403);
      const target = body.user_id;
      const cents = body.monthly_limit_cents;
      if (
        typeof target !== 'string' ||
        !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(target) ||
        !Number.isInteger(cents) ||
        cents < 0 ||
        cents > 10000
      )
        return json({ error: 'Choose a monthly AI limit from $0 to $100' }, 400);
      const { data, error } = await admin.rpc('zaban_set_ai_limit', {
        p_owner: user.id,
        p_user: target,
        p_cents: cents,
      });
      if (error) return json({ error: 'Could not update the monthly AI limit' }, 503);
      if (data == null) return json({ error: 'Account not found' }, 404);
      return json({ monthly_limit_cents: data });
    }
    if (action === 'account_status') {
      if (!canManageLearners) return json({ error: 'Owner access required' }, 403);
      if (
        !['active', 'suspended'].includes(body.status) ||
        typeof body.user_id !== 'string' ||
        body.user_id.toLowerCase() === user.id.toLowerCase()
      )
        return json({ error: 'Invalid status request' }, 400);
      const { data, error } = await admin
        .from('profiles')
        .update({ status: body.status })
        .eq('id', body.user_id)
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
    if (['grade', 'tutor', 'transcribe'].includes(action))
      return json({ error: 'AI integration not enabled in this milestone' }, 503);
    return json({ error: 'Unsupported action' }, 400);
  } catch {
    return json({ error: 'Invalid or failed request' }, 400);
  }
});
