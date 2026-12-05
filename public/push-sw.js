/* Web Push handler imported by VitePWA Workbox Service Worker */
self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      try {
        payload = { body: event.data.text() };
      } catch {
        payload = {};
      }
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
      : `myhome-spesa-${Date.now()}`;
  const baseScope = (self.registration && self.registration.scope) || '/';
  const icon = new URL('pwa-192x192.png', baseScope).href;
  const rawTarget =
    typeof payload.url === 'string' && payload.url.trim()
      ? payload.url.trim()
      : '#spesa';
  let targetUrl = new URL('#spesa', baseScope).href;
  try {
    targetUrl = new URL(rawTarget, baseScope).href;
  } catch {
    // keep default #spesa targetUrl
  }

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon,
      badge: icon,
      tag,
      renotify: true,
      vibrate: [180, 80, 180],
      data: { url: targetUrl },
    })
  );
});

self.addEventListener('pushsubscriptionchange', (event) => {
  const applicationServerKey =
    event.oldSubscription &&
    event.oldSubscription.options &&
    event.oldSubscription.options.applicationServerKey;
  event.waitUntil(
    (async () => {
      try {
        if (applicationServerKey && self.registration && self.registration.pushManager) {
          await self.registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey,
          });
        }
      } catch {
        // ignore if re-subscribe requires foreground refresh
      }
      try {
        const clientList = await self.clients.matchAll({
          type: 'window',
          includeUncontrolled: true,
        });
        for (const client of clientList) {
          client.postMessage({ type: 'MYHOME_PUSH_SUBSCRIPTION_CHANGED' });
        }
      } catch {
        // ignore client broadcast errors
      }
    })()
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
            try {
              client.postMessage({ type: 'MYHOME_OPEN_SPESA' });
            } catch {
              // ignore postMessage errors
            }
            if ('navigate' in client && !client.url.includes('#spesa')) {
              return client
                .navigate(fallbackUrl)
                .then((navigated) => (navigated || client).focus())
                .catch(() => client.focus());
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

