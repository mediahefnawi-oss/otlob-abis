/* Preview-only service worker for the bell notification demo. */
self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', event => {
  const action = event.action;
  event.notification.close();
  if (action !== 'accept' && action !== 'reject') return;

  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    const previewPath = new URL('bell-notification-preview.html', self.registration.scope).pathname;
    for (const client of clients) {
      if (new URL(client.url).pathname === previewPath) {
        client.postMessage({type: 'bell-preview-result', action});
      }
    }
  })());
});
