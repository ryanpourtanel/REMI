/* Service worker de Rémi : réception des notifications Web Push et ouverture du bon écran.
   Aucune mise en cache de données : rien de vos souvenirs n'est stocké ici. */

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  // Sur iPhone, chaque message push doit afficher une notification (sinon l'abonnement est révoqué).
  event.waitUntil(
    self.registration.showNotification(data.title || 'Rémi', {
      body: data.body || 'Tu as reçu quelque chose dans Rémi ❤️',
      icon: '/icons/icon-192.png',
      badge: '/icons/badge-96.png',
      tag: data.tag,
      silent: Boolean(data.silent),
      data: { route: typeof data.route === 'string' ? data.route : '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const route = event.notification.data && event.notification.data.route ? event.notification.data.route : '/';
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of windows) {
        client.postMessage({ type: 'remi:navigate', route });
        return client.focus();
      }
      return self.clients.openWindow(route);
    })(),
  );
});
