// The service worker receives Web Push; actual delivery is deliberately disabled until
// VAPID configuration, authenticated scheduling, per-slot deduplication and device validation.
Deno.serve(() => Response.json({ error: 'Reminder delivery not configured' }, { status: 503 }));
