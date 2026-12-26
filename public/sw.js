const CACHE = 'zaban-shell-v4';
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) =>
        c.addAll([
          new Request(self.registration.scope, { cache: 'reload' }),
          './manifest.webmanifest',
          './zaban-icon.svg',
          './zaban-icon-192.png',
          './zaban-icon-512.png',
        ]),
      ),
  );
  self.skipWaiting();
});
self.addEventListener('activate', (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k.startsWith('zaban-shell-') && k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener('fetch', (event) => {
  const r = event.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') {
    const url = new URL(r.url);
    const home = self.registration.scope;
    event.respondWith(
      fetch(r, { cache: 'no-store' })
        .then(async (response) => {
          if (response.ok && !response.redirected && url.href === home) {
            try {
              const cache = await caches.open(CACHE);
              await cache.put(home, response.clone());
            } catch {
              // Cache failures must not prevent opening the online app.
            }
          }
          return response;
        })
        .catch(async () => (await caches.match(home)) || Response.error()),
    );
    return;
  }
  if (/\.(js|css|png|svg|webmanifest)$/.test(new URL(r.url).pathname))
    event.respondWith(
      caches.match(r).then(
        (hit) =>
          hit ||
          fetch(r).then((res) => {
            if (res.ok) caches.open(CACHE).then((c) => c.put(r, res.clone()));
            return res;
          }),
      ),
    );
});
self.addEventListener('push', (event) => {
  let data = { title: 'Zaban', body: 'Time for Persian practice!', url: './' };
  try {
    data = { ...data, ...event.data.json() };
  } catch {}
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: './zaban-icon-192.png',
      tag: data.tag || 'zaban-reminder',
      data: { url: data.url },
    }),
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || './', self.registration.scope);
  if (target.origin !== location.origin) return;
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
      const existing = cs.find((x) => x.url.startsWith(self.registration.scope));
      return existing
        ? existing.focus().then((c) => c.navigate(target.href))
        : clients.openWindow(target.href);
    }),
  );
});
