// Dec 20, 2026: shoumanlive.com app shell + breaking alerts. Alerts carry no data: the phone asks the server for the latest one.
const LATEST = 'https://n8n-150-136-33-164.sslip.io/webhook/site-push-latest';
const CACHE = 'sl-v1';
const ASSETS = 'sl-static-v2';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(self.clients.claim()); });
// Network first; cache only existing same-origin public files, never the news-server webhooks.
const offlinePage=()=>new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>شومان لايف</title><body style="font:18px system-ui;padding:2rem"><h1>الاتصال غير متاح</h1><p>لم تُحفظ هذه الصفحة على هذا الجهاز. أعد المحاولة بعد عودة الاتصال.</p><a href="/">العودة إلى الرئيسية</a></body></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}});
self.addEventListener('fetch',e=>{
 const r=e.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==location.origin)return;
 const nav=r.mode==='navigate',feed=u.pathname==='/posts.json';
 const core=/^\/assets\/[^/]+\.(?:js|css|svg|webp)$/.test(u.pathname)||/^\/assets\/(?:brand|topics)\//.test(u.pathname);
 if(!nav&&!feed&&!core)return;
 const cacheName=nav?CACHE:ASSETS;
 const network=fetch(r).then(response=>{if(response.status>=500)throw Error('Unavailable');return response});
 e.waitUntil(network.then(async response=>{if(response.ok&&response.type!=='opaque'){const copy=response.clone();const c=await caches.open(cacheName);await c.put(r,copy)}}).catch(()=>{}));
 e.respondWith(network.catch(async()=>{
  const c=await caches.open(cacheName);const cached=await c.match(r);
  if(cached&&feed){const headers=new Headers(cached.headers);headers.set('X-Shouman-Cached','1');return new Response(cached.body,{status:200,headers})}
  if(cached)return cached;
  if(nav)return offlinePage();
  return Response.error();
 }));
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
