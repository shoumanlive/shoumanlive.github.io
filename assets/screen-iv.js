/* Dec 22, 2026 (owner: "Shouman's latest interview on the big screen after the live"): when Mustafa is not live, the
   big screen on shoumanlive.com (Arabic and English) shows his newest TV interview (from interviews.json, YouTube
   copies from Mekameleen/Gaweesh), and it plays right there, filling the whole screen. A TikTok/Facebook/TV live
   always takes the screen back. If there's no interview from the last 7 days, the latest Facebook video stays. Free. */
(function () {
  'use strict';
  var en = (document.documentElement.lang || '').slice(0, 2) === 'en';
  var path = location.pathname;
  var isHome = en ? (path === '/en' || path === '/en/' || path === '/en/index.html') : (path === '/' || path === '/index.html' || path === '/home.html');
  if (!isHome) return;
  var screen = document.getElementById(en ? 'stage' : 'screen');
  if (!screen) return;
  var liveBox = document.getElementById('live');

  var css =
    '.sl-iv-screen{position:absolute;inset:0;background:#000;overflow:hidden;z-index:1}' +
    '.sl-iv-screen button{all:unset;position:absolute;inset:0;cursor:pointer;display:block}' +
    '.sl-iv-screen img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.9}' +
    '.sl-iv-screen .sh{position:absolute;inset:0;background:linear-gradient(0deg,#000d 0%,#0000 55%)}' +
    '.sl-iv-screen .pl{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:68px;height:68px;border-radius:50%;background:#c8102e;display:grid;place-items:center;box-shadow:0 6px 24px #000a}' +
    '.sl-iv-screen .pl:after{content:"";margin-left:6px;border-style:solid;border-width:13px 0 13px 21px;border-color:transparent transparent transparent #fff}' +
    '.sl-iv-screen .tt{position:absolute;left:14px;right:14px;bottom:12px;color:#fff;font:800 clamp(15px,2.2vw,20px)/1.45 Tajawal,system-ui,sans-serif;text-shadow:0 2px 8px #000;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
    '.sl-iv-screen .tg{position:absolute;top:12px;' + (en ? 'left' : 'right') + ':12px;background:#c8102e;color:#fff;font:800 13px Tajawal,system-ui,sans-serif;padding:5px 10px;border-radius:6px;z-index:2}' +
    '.sl-iv-screen iframe{position:absolute;inset:0;width:100%;height:100%;border:0;background:#000}' +
    // Dec 22, 2026 (owner: the screen used to be on top): on phones the big screen goes first, under the breaking strip, while it shows the interview.
    '@media(max-width:760px){main.wrap>.hero:has(.sl-iv-screen){order:1;margin-top:0}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var iv = null, mounting = false;
  function live() {
    if (en) { var em = screen.querySelector(':scope > em'); return !!(em && /live now/i.test(em.textContent || '')); }
    return !!(liveBox && liveBox.classList.contains('is-live'));
  }
  function clean(t) { return String(t || '').replace(/للدكتور +(?=مصطفى)/g, 'ل').replace(/(?:الدكتور|د[.]) *(?=مصطفى)/g, '').trim(); }
  function mount() {
    if (!iv || live() || screen.querySelector('.sl-iv-screen')) return;
    mounting = true;
    var box = document.createElement('div'); box.className = 'sl-iv-screen';
    var b = document.createElement('button'); b.type = 'button';
    var title = en ? 'Mustafa Shouman · latest interview' : clean(iv.title);
    b.setAttribute('aria-label', (en ? 'Play: ' : 'تشغيل: ') + title);
    var img = document.createElement('img'); img.alt = ''; img.referrerPolicy = 'no-referrer';
    img.src = 'https://i.ytimg.com/vi/' + iv.yt + '/maxresdefault.jpg';
    img.onerror = function () { if (img.src.indexOf('hqdefault') < 0) img.src = 'https://i.ytimg.com/vi/' + iv.yt + '/hqdefault.jpg'; else img.remove(); };
    var sh = document.createElement('span'); sh.className = 'sh';
    var pl = document.createElement('span'); pl.className = 'pl';
    var tt = document.createElement('span'); tt.className = 'tt'; tt.textContent = title;
    b.appendChild(img); b.appendChild(sh); b.appendChild(pl);
    var tg = document.createElement('span'); tg.className = 'tg'; tg.textContent = en ? 'Latest interview' : 'آخر لقاء لمصطفى';
    box.appendChild(b); box.appendChild(tg);
    b.onclick = function () {
      var f = document.createElement('iframe');
      f.title = title;
      f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
      f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
      f.src = 'https://www.youtube.com/embed/' + encodeURIComponent(iv.yt) + '?autoplay=1&playsinline=1&rel=0';
      box.replaceChildren(f);
    };
    screen.replaceChildren(box);
    if (!en) {
      var cap = document.getElementById('onair-caption');
      if (cap) { var a = document.createElement('a'); a.href = 'https://www.youtube.com/watch?v=' + iv.yt; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = title; cap.replaceChildren(a); }
    } else {
      var h = document.getElementById('feature-title'); if (h) h.textContent = 'Mustafa Shouman · Latest interview';
    }
    setTimeout(function () { mounting = false; }, 0);
  }
  // Whenever the screen is redrawn by the other scripts and Mustafa isn't live, put the interview back.
  var t = null;
  new MutationObserver(function () {
    if (mounting) return;
    clearTimeout(t);
    t = setTimeout(mount, 80);
  }).observe(screen, { childList: true });
  if (liveBox) new MutationObserver(function () { clearTimeout(t); t = setTimeout(mount, 80); }).observe(liveBox, { attributes: true, attributeFilter: ['class'] });

  // Don't let the regular news refresh swap the screen (and stop the interview while it plays).
  if (!en && typeof window.updateReplay === 'function') {
    var prev = window.updateReplay;
    window.updateReplay = function (post) {
      if (iv && !live() && screen.querySelector('.sl-iv-screen')) return;
      return prev(post);
    };
  }

  fetch('/interviews.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    var items = (d && Array.isArray(d.items) ? d.items : []).filter(function (it) { return it && typeof it.yt === 'string' && /^[A-Za-z0-9_-]{11}$/.test(it.yt); });
    items.sort(function (a, b) { return (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0); });
    var top = items[0];
    if (!top || !(Date.now() - (Date.parse(top.at) || 0) < 7 * 86400000)) return;
    iv = top;
    setTimeout(mount, 1500);
  }).catch(function () {});
})();
