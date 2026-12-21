// Dec 20, 2026: shoumanlive.com app shell + breaking alerts. Alerts carry no data: the phone asks the server for the latest one.
const LATEST = 'https://n8n-150-136-33-164.sslip.io/webhook/site-push-latest';
const CACHE = 'sl-v1';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });
// Network first for pages, so news is always fresh; offline falls back to the last copy.
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || r.mode !== 'navigate' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(r, copy)).catch(() => {});
    return res;
  }).catch(() => caches.match(r).then(m => m || caches.match('/'))));
});
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let a = {};
    try { a = await (await fetch(LATEST, { cache: 'no-store' })).json(); } catch (err) { /* show a generic alert */ }
    const title = a.title || 'شومان لايف';
    return self.registration.showNotification(title, {
      body: a.body || 'خبر عاجل جديد على شومان لايف',
      icon: '/assets/brand/icon-192.png',
      badge: '/assets/brand/favicon-48.png',
      image: a.photo || undefined,
      tag: a.tag || 'shouman',
      renotify: true,
      silent: !!a.silent,
      dir: 'rtl',
      lang: 'ar',
      data: { url: a.url || 'https://shoumanlive.com/' }
    });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.startsWith(self.location.origin) && 'focus' in c) { c.navigate(url); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
