// Modo sin conexión (apartado 44) para la app de ella y la de la familia.
// Solo guarda EL PROGRAMA de las aplicaciones (sus páginas), nunca datos personales:
// las peticiones a Supabase y a otros sitios no pasan por aquí.
// Estrategia: primero la red (siempre la versión más nueva); si no hay conexión, la última copia guardada.
const CACHE = 'apps-v3';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('apps-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const r = e.request;
  // «Compartir» un audio (WhatsApp…) con «Mi app»: se guarda solo en este móvil y se abre «Entender un audio».
  if (r.method === 'POST' && new URL(r.url).pathname === new URL('compartir', self.registration.scope).pathname) {
    e.respondWith((async () => {
      try {
        const datos = await r.formData();
        const f = datos.get('audio');
        if (f && typeof f !== 'string' && f.size <= 50 * 1024 * 1024) {
          const c = await caches.open('compartido-app');
          await c.put('audio-compartido', new Response(f, { headers: { 'Content-Type': f.type || 'audio/ogg', 'X-Nombre': encodeURIComponent((f.name || 'audio').slice(0, 120)) } }));
        }
      } catch { /* si falla, se abre la app sin audio */ }
      return Response.redirect(new URL('./?compartido=audio', self.registration.scope).href, 303);
    })());
    return;
  }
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

// Notificaciones (Web Push): solo «X pide ayuda» o «X te está llamando», sin datos de salud.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { /* aviso sin datos */ }
  const titulo = typeof d.titulo === 'string' ? d.titulo.slice(0, 80) : 'Aviso de la familia';
  const base = self.registration.scope;
  const url = typeof d.url === 'string' && d.url.startsWith(base) ? d.url : base;
  e.waitUntil(self.registration.showNotification(titulo, {
    body: typeof d.texto === 'string' ? d.texto.slice(0, 120) : '',
    icon: base + 'icono-192.png', badge: base + 'icono-192.png',
    tag: typeof d.etiqueta === 'string' ? d.etiqueta.slice(0, 80) : undefined,
    renotify: true,
    requireInteraction: true,
    data: { url },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || self.registration.scope;
  e.waitUntil((async () => {
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const v of ventanas) if (v.url.startsWith(url) && 'focus' in v) return v.focus();
    return self.clients.openWindow(url);
  })());
});
