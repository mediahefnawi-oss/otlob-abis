/* Service worker: shows order notifications even when the app is closed (Web Push). */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// (installable web app) pages and files go straight to the network, nothing is cached here
self.addEventListener('fetch', () => {});

self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = { title: 'أطلب أبيس', body: event.data ? event.data.text() : '' }; }
  const title = data.title || 'أطلب أبيس';
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || '',
    tag: data.tag || 'otlob',
    renotify: true,                          // ring again even if a notification with the same tag is already showing
    requireInteraction: data.requireInteraction !== false, // stays on screen until the user opens or dismisses it
    vibrate: [300, 150, 300, 150, 300, 150, 300],
    data: { url: data.url || '/' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  // an order notification carries its order in the tag (order-<id>): the tap opens that order, not just the app
  const tag = String(data.tag || '');
  const orderId = data.orderId || (tag.startsWith('order-') ? tag.slice(6) : '');
  const url = orderId ? '/?order=' + encodeURIComponent(orderId) : (data.url || '/');
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) {
      if ('navigate' in c) return c.navigate(url).then((w) => (w || c).focus()).catch(() => c.focus());
      if ('focus' in c) return c.focus();
    }
    return self.clients.openWindow(url);
  }));
});
