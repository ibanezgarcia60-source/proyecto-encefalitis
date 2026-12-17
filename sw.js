// Modo sin conexión (apartado 44) para la app de ella y la de la familia.
// Solo guarda EL PROGRAMA de las aplicaciones (sus páginas), nunca datos personales:
// las peticiones a Supabase y a otros sitios no pasan por aquí.
// Estrategia: primero la red (siempre la versión más nueva); si no hay conexión, la última copia guardada.
const CACHE = 'apps-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('apps-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const url = new URL(r.url);
  if (url.origin !== self.location.origin) return;           // nada de terceros ni de la base de datos
  if (url.pathname.includes('/audios/')) return;              // /audios/ tiene su propio service worker
  const pagina = r.mode === 'navigate' || /\/(index\.html)?$|\.(webmanifest|svg|png)$/.test(url.pathname);
  if (!pagina) return;
  e.respondWith((async () => {
    const clave = url.origin + url.pathname;                  // sin parámetros (?code=… del correo no se guarda)
    try {
      const resp = await fetch(r);
      if (resp.ok) { const c = await caches.open(CACHE); await c.put(clave, resp.clone()); }
      return resp;
    } catch {
      const guardada = await caches.match(clave);
      return guardada ?? new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="font:20px system-ui;padding:24px">Sin conexión. Vuelve a abrir la aplicación cuando haya internet.</body>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
  })());
});
