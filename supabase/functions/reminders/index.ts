// Scheduled Web Push reminders. Invoked by cron (see the Zaban reminders cron job).
// verify_jwt is disabled for this function; it authenticates with the ZABAN_CRON_SECRET header.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import webpush from 'npm:web-push@3.6.7';
import { dateKey, reminderSlot, type State } from '../_shared/engine.ts';

const url = Deno.env.get('SUPABASE_URL')!;
const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const publicKey = Deno.env.get('VAPID_PUBLIC_KEY') ?? '';
const privateKey = Deno.env.get('VAPID_PRIVATE_KEY') ?? '';
const contact = Deno.env.get('ZABAN_VAPID_CONTACT') || 'mailto:zaban@example.com';
const cronSecret = Deno.env.get('ZABAN_CRON_SECRET') ?? '';
const admin = createClient(url, service, { auth: { persistSession: false } });
if (publicKey && privateKey) webpush.setVapidDetails(contact, publicKey, privateKey);

type Row = { user_id: string; state: Pick<State, 'prefs' | 'activity'> };

Deno.serve(async (req) => {
  if (!cronSecret || req.headers.get('x-zaban-cron') !== cronSecret)
    return Response.json({ error: 'Forbidden' }, { status: 403 });
  if (!publicKey || !privateKey) return Response.json({ error: 'Push not configured' }, { status: 503 });

  const now = new Date();
  const { data: rows, error } = await admin
    .from('learner_state')
    .select('user_id,state,profiles!inner(status)')
    .eq('profiles.status', 'active');
  if (error) return Response.json({ error: 'State unavailable' }, { status: 503 });

  let checked = 0;
  let sent = 0;
  for (const row of (rows ?? []) as Row[]) {
    const prefs = row.state?.prefs;
    if (!prefs) continue;
    checked++;
    const today = dateKey(now, prefs.timezone);
    const minutes = row.state.activity?.[today] || 0;
    const slot = reminderSlot(prefs, now, minutes);
    if (slot === null) continue;
    const { data: subs } = await admin
      .from('push_subscriptions')
      .select('id,subscription')
      .eq('user_id', row.user_id);
    if (!subs?.length) continue;
    // The title should not repeat the app name (iOS already shows "from Zaban").
    const message =
      slot === 3
        ? { title: '30 minutes left today', body: 'Finish your Zaban before the day ends.' }
        : slot === 0
          ? { title: 'Time for your Persian practice', body: 'A few minutes keeps your streak alive.' }
          : { title: 'Still time to practice', body: 'A short session counts — keep going.' };
    for (const s of subs) {
      // A learner may finish practice while the cron run is handling other devices.
      const { data: current } = await admin
        .from('learner_state')
        .select('state,profiles!inner(status)')
        .eq('user_id', row.user_id)
        .eq('profiles.status', 'active')
        .maybeSingle();
      const state = current?.state as Row['state'] | undefined;
      if (!state?.prefs) break;
      const sendAt = new Date();
      const day = dateKey(sendAt, state.prefs.timezone);
      if (day !== today || reminderSlot(state.prefs, sendAt, state.activity?.[day] || 0) !== slot) break;

      // Claim the device/day/slot before delivery, even when cron runs overlap.
      const { data: claim, error: claimError } = await admin
        .from('notification_history')
        .upsert(
          { user_id: row.user_id, subscription_id: s.id, civil_day: today, slot, status: 'pending' },
          { onConflict: 'subscription_id,civil_day,slot', ignoreDuplicates: true },
        )
        .select('subscription_id')
        .maybeSingle();
      if (claimError || !claim) continue;

      let status = 'sent';
      try {
        await webpush.sendNotification(
          s.subscription,
          JSON.stringify({
            title: message.title,
            body: message.body,
            url: './',
            tag: `zaban-${today}-${slot}`,
          }),
          { TTL: 0 },
        );
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number })?.statusCode;
        if (code === 404 || code === 410) {
          await admin.from('push_subscriptions').delete().eq('id', s.id);
          continue;
        }
        status = 'failed';
      }
      await admin
        .from('notification_history')
        .update({ status })
        .eq('subscription_id', s.id)
        .eq('civil_day', today)
        .eq('slot', slot);
    }
  }
  return Response.json({ ok: true, checked, sent });
});
