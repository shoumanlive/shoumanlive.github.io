/* Dec 22, 2026 (owner: "Let's try the free app, go for it"): a Sky-style "get the app" card at the top of the page on
   phones. Shouman Live installs as a free app (home-screen icon, full screen, breaking alerts) with no store and no
   owner name anywhere. Android installs in one tap; on iPhone it shows the two Safari taps Apple requires; inside
   Telegram/Facebook/TikTok browsers it says to open the site in Safari/Chrome first. Shown up to 3 visits, never again
   once closed or installed. Arabic and English. */
(function () {
  'use strict';
  var en = (document.documentElement.lang || '').slice(0, 2) === 'en';
  var ua = navigator.userAgent || '';
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  if (standalone) return;
  var phone = window.matchMedia && matchMedia('(max-width: 900px)').matches && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  var isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var inApp = /FBAN|FBAV|FB_IAB|Instagram|Telegram|TikTok|musical_ly|Bytedance|Line|Snapchat|Twitter|GSA/i.test(ua);

  // English page: give iPhone a proper icon and name when it is added to the home screen.
  if (en) {
    if (!document.querySelector('link[rel="apple-touch-icon"]')) { var ic = document.createElement('link'); ic.rel = 'apple-touch-icon'; ic.href = '/assets/brand/apple-touch-icon.png'; document.head.appendChild(ic); }
    if (!document.querySelector('meta[name="apple-mobile-web-app-title"]')) { var mt = document.createElement('meta'); mt.name = 'apple-mobile-web-app-title'; mt.content = 'Shouman Live'; document.head.appendChild(mt); }
    if (!document.querySelector('meta[name="apple-mobile-web-app-capable"]')) { var mc = document.createElement('meta'); mc.name = 'apple-mobile-web-app-capable'; mc.content = 'yes'; document.head.appendChild(mc); }
  }

  var prompt = null;
  window.addEventListener('beforeinstallprompt', function (e) { prompt = e; });
  window.addEventListener('appinstalled', function () { save('installed'); hide(); });

  var KEY = 'sl-app-banner';
  function get() { try { return localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function save(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  var state = get();
  if (!phone || state === 'closed' || state === 'installed') return;
  var seen = parseInt(state, 10) || 0;
  if (seen >= 3) return;

  var T = en ? {
    name: 'Shouman Live app', sub: 'Breaking news from Jordan & Palestine', get: 'Get', close: 'Close',
    iosTitle: 'Add Shouman Live to your home screen', ios: ['Tap the Share button ⬆️ in Safari', 'Choose “Add to Home Screen”', 'Tap “Add”'],
    inAppTitle: 'Open in your browser first', inAppIOS: ['Tap ⋯ or the compass at the bottom', 'Choose “Open in Safari”', 'Then tap “Get” again'],
    inAppAnd: ['Tap ⋮ at the top', 'Choose “Open in Chrome”', 'Then tap “Get” again'],
    andTitle: 'Install Shouman Live', and: ['Tap ⋮ at the top of Chrome', 'Choose “Install app” or “Add to Home screen”'], ok: 'Got it'
  } : {
    name: 'تطبيق شومان لايف', sub: 'عاجل الأردن وفلسطين لحظة بلحظة', get: 'تثبيت', close: 'إغلاق',
    iosTitle: 'أضف شومان لايف إلى شاشتك', ios: ['اكبس زر المشاركة ⬆️ في Safari', 'اختر «إضافة إلى الشاشة الرئيسية»', 'اكبس «إضافة»'],
    inAppTitle: 'افتح الموقع بالمتصفح أولاً', inAppIOS: ['اكبس ⋯ أو أيقونة البوصلة تحت', 'اختر «فتح في Safari»', 'بعدها اكبس «تثبيت» مرة ثانية'],
    inAppAnd: ['اكبس ⋮ فوق', 'اختر «فتح في Chrome»', 'بعدها اكبس «تثبيت» مرة ثانية'],
    andTitle: 'ثبّت شومان لايف', and: ['اكبس ⋮ أعلى Chrome', 'اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»'], ok: 'تمام'
  };

  var css =
    '.sl-app{display:flex;align-items:center;gap:10px;padding:10px 12px;background:#f4f5f7;color:#111;font-family:Tajawal,system-ui,sans-serif;border-bottom:1px solid #d9dce1}' +
    '.sl-app .x{all:unset;flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:#e4e7ec;color:#1c5bd8;font-size:18px;cursor:pointer}' +
    '.sl-app img{flex:none;width:46px;height:46px;border-radius:11px;box-shadow:0 1px 4px #0003}' +
    '.sl-app .t{flex:1;min-width:0;line-height:1.3}' +
    '.sl-app .t b{display:block;font-size:15px;font-weight:900;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.sl-app .t small{display:block;font-size:12.5px;color:#5b616b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.sl-app .g{all:unset;flex:none;padding:8px 20px;border-radius:999px;background:#c8102e;color:#fff;font-weight:900;font-size:15px;cursor:pointer}' +
    '.sl-app-sheet{position:fixed;inset:0;z-index:10050;background:#000a;display:flex;align-items:flex-end;justify-content:center}' +
    '.sl-app-sheet div{width:100%;max-width:520px;background:#121b29;color:#fff;border-radius:18px 18px 0 0;border-top:2px solid #d6ae5c;padding:20px 20px calc(24px + env(safe-area-inset-bottom));font-family:Tajawal,system-ui,sans-serif}' +
    '.sl-app-sheet h3{margin:0 0 12px;font-size:19px;color:#f3dca5}' +
    '.sl-app-sheet ol{margin:0 0 16px;padding-inline-start:22px;font-size:16px;line-height:1.9;font-weight:700}' +
    '.sl-app-sheet button{all:unset;display:block;text-align:center;width:100%;padding:12px 0;border-radius:12px;background:#c8102e;font-weight:900;cursor:pointer}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var box = null;
  function hide() { if (box) { box.remove(); box = null; } }
  function sheet(title, steps) {
    var s = document.createElement('div'); s.className = 'sl-app-sheet'; s.dir = en ? 'ltr' : 'rtl';
    var d = document.createElement('div');
    var h = document.createElement('h3'); h.textContent = title; d.appendChild(h);
    var ol = document.createElement('ol'); steps.forEach(function (x) { var li = document.createElement('li'); li.textContent = x; ol.appendChild(li); }); d.appendChild(ol);
    var b = document.createElement('button'); b.type = 'button'; b.textContent = T.ok; d.appendChild(b);
    s.appendChild(d); document.body.appendChild(s);
    b.onclick = function () { s.remove(); };
    s.onclick = function (e) { if (e.target === s) s.remove(); };
  }
  function install() {
    if (prompt) {
      var p = prompt; prompt = null;
      p.prompt();
      if (p.userChoice) p.userChoice.then(function (c) { if (c && c.outcome === 'accepted') { save('installed'); hide(); } }).catch(function () {});
      return;
    }
    if (inApp) { sheet(T.inAppTitle, isIOS ? T.inAppIOS : T.inAppAnd); return; }
    if (isIOS) { sheet(T.iosTitle, T.ios); return; }
    sheet(T.andTitle, T.and);
  }

  function show() {
    if (box || get() === 'closed' || get() === 'installed') return;
    save(String(seen + 1));
    box = document.createElement('div'); box.className = 'sl-app'; box.dir = en ? 'ltr' : 'rtl';
    var x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', T.close);
    var img = document.createElement('img'); img.src = '/assets/brand/icon-192.png'; img.alt = '';
    var t = document.createElement('span'); t.className = 't';
    var b = document.createElement('b'); b.textContent = T.name; var sm = document.createElement('small'); sm.textContent = T.sub;
    t.appendChild(b); t.appendChild(sm);
    var g = document.createElement('button'); g.type = 'button'; g.className = 'g'; g.textContent = T.get;
    box.appendChild(x); box.appendChild(img); box.appendChild(t); box.appendChild(g);
    document.body.insertBefore(box, document.body.firstChild);
    x.onclick = function () { save('closed'); hide(); };
    g.onclick = install;
  }
  setTimeout(show, 4000);
})();
