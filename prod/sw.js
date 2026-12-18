/**
 * SOFAZ: this site no longer uses a service worker. Any browser that still has the old one
 * installed loads this file on its next update check; it then removes itself and reloads its
 * pages so they come straight from the network.
 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => caches.delete(key)));
    await self.registration.unregister();
    const clients = await self.clients.matchAll({type: 'window'});
    clients.forEach((client) => client.navigate(client.url));
  })());
});
