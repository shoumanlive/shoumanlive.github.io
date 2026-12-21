/* Dec 21, 2026 (owner): a red "on air" badge on every page of shoumanlive.com (Arabic, English and story pages)
   whenever Mustafa is live. Reads the same live switch as the homepage screen. Free, no tracking. */
(function () {
  var URL = 'https://n8n-150-136-33-164.sslip.io/webhook/site-live';
  var en = (document.documentElement.lang || '').slice(0, 2) === 'en';
  var path = location.pathname;
  var home = path === '/' || /\/(index|home)\.html$/.test(path);
  var enHome = /^\/en\/?(index\.html)?$/.test(path);
  var target = enHome ? '#watch' : home ? '#live' : (en ? '/en/#watch' : '/#live');
  var css = '#sl-onair{position:fixed;z-index:9999;top:10px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;' +
    'padding:8px 10px 8px 14px;border-radius:999px;background:#c8102e;color:#fff;font:800 14px/1.2 Tajawal,system-ui,sans-serif;' +
    'box-shadow:0 8px 24px #0007,0 0 0 2px #ffffff30;max-width:calc(100vw - 24px)}' +
    '#sl-onair a{color:#fff;text-decoration:none;display:flex;align-items:center;gap:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#sl-onair i{width:9px;height:9px;border-radius:50%;background:#fff;flex:none;animation:slpulse 1.2s infinite}' +
    '#sl-onair button{all:unset;cursor:pointer;width:22px;height:22px;display:grid;place-items:center;border-radius:50%;background:#0003;font-size:14px}' +
    '@keyframes slpulse{50%{opacity:.25}}@media(prefers-reduced-motion:reduce){#sl-onair i{animation:none}}';
  var box = null, closed = false;
  function hide() { if (box) { box.remove(); box = null; } }
  function show(title) {
    if (closed) return;
    if (!box) {
      var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
      box = document.createElement('div'); box.id = 'sl-onair'; box.setAttribute('role', 'status');
      box.dir = en ? 'ltr' : 'rtl';
      var a = document.createElement('a'); a.href = target;
      var dot = document.createElement('i');
      var t = document.createElement('span');
      a.append(dot, t);
      var x = document.createElement('button'); x.type = 'button'; x.textContent = '×';
      x.setAttribute('aria-label', en ? 'Close' : 'إغلاق');
      x.onclick = function () { closed = true; hide(); };
      box.append(a, x);
      document.body.appendChild(box);
    }
    box.querySelector('span').textContent = en ? 'Dr. Mustafa Shouman is live now — watch' : 'مصطفى شومان على الهواء الآن — شاهد';
    box.querySelector('a').title = title || '';
  }
  function check() {
    fetch(URL, { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (d) { if (d && d.live === true) show(d.title); else hide(); })
      .catch(function () {});
  }
  check();
  setInterval(check, 60000);
})();
