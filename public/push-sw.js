/* Web Push handler imported by VitePWA Workbox Service Worker */
self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    try {
      payload = { body: event.data.text() };
    } catch {
      payload = {};
    }
  }

  const title =
    typeof payload.title === 'string' && payload.title.trim()
      ? payload.title.trim().slice(0, 100)
      : 'My Home · Spesa aggiornata';
  const body =
    typeof payload.body === 'string' && payload.body.trim()
      ? payload.body.trim().slice(0, 240)
      : 'La lista della spesa condivisa è stata modificata.';
  const tag =
    typeof payload.tag === 'string' && payload.tag.trim()
      ? payload.tag.trim().slice(0, 80)
      : 'myhome-spesa-sync';
  const baseScope = (self.registration && self.registration.scope) || '/';
  const icon = new URL('pwa-192x192.png', baseScope).href;
  const targetUrl =
    typeof payload.url === 'string' && payload.url.trim()
      ? payload.url.trim()
      : new URL('#spesa', baseScope).href;

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon,
      badge: icon,
      tag,
      renotify: true,
      data: { url: targetUrl },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const baseScope = (self.registration && self.registration.scope) || '/';
  const fallbackUrl = new URL('#spesa', baseScope).href;
  const rawUrl =
    event.notification &&
    event.notification.data &&
    typeof event.notification.data.url === 'string'
      ? event.notification.data.url
      : fallbackUrl;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client && client.url.startsWith(baseScope)) {
            if ('navigate' in client && !client.url.includes('#spesa')) {
              return client.navigate(fallbackUrl).then((navigated) => (navigated || client).focus());
            }
            try {
              client.postMessage({ type: 'MYHOME_OPEN_SPESA' });
            } catch {
              // ignore postMessage errors
            }
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(rawUrl || fallbackUrl);
        }
        return undefined;
      })
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (!req || (req.method !== 'GET' && req.method !== 'HEAD')) return;
  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.includes('/__myhome_download/')) return;

  event.respondWith(
    (async () => {
      try {
        const cache = await caches.open('myhome-temp-downloads');
        const matched = await cache.match(url.href);
        if (matched) {
          return req.method === 'HEAD'
            ? new Response(null, { status: matched.status, headers: matched.headers })
            : matched;
        }
      } catch {
        // fallback cleanly
      }
      return new Response('File non disponibile', { status: 404 });
    })()
  );
});

