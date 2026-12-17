// Recibe audios desde «Compartir» (WhatsApp u otras apps) y los guarda SOLO en este dispositivo
// hasta que la página los abre. No se envía nada a ningún servidor.
const CACHE = 'compartido-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === 'POST' && url.pathname.endsWith('/compartir')) {
    e.respondWith((async () => {
      const datos = await e.request.formData();
      const f = datos.get('audio');
      if (f && typeof f !== 'string') {
        const c = await caches.open(CACHE);
        await c.put('./ultimo-audio', new Response(f, { headers: { 'Content-Type': f.type || 'audio/ogg', 'X-Nombre': encodeURIComponent(f.name || 'audio') } }));
      }
      return Response.redirect('./?compartido=1', 303);
    })());
  }
});
