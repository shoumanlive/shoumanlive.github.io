/* Dec 21, 2026 (owner, after seeing Al Jazeera's phone menu: "Do it"): a clean side menu for phones on
   shoumanlive.com (Arabic and English). On phones the long row of section links is replaced by one ☰ button;
   the menu holds a search box and the sections in groups. On the Arabic site the search also finds
   Mustafa's TV interviews (from interviews.json), not only news. Free: no AI, no tracking, no new requests
   except interviews.json, which the site already loads. Desktop is unchanged. */
(function () {
  'use strict';
  var en = (document.documentElement.lang || '').slice(0, 2) === 'en';
  var PHONE = en ? 800 : 760;
  var path = location.pathname;
  var isHome = en ? (path === '/en' || path === '/en/' || path === '/en/index.html') : (path === '/' || path === '/index.html' || path === '/home.html');
  if (!isHome) return;

  var T = en ? {
    menu: 'Menu', close: 'Close menu', search: 'Search the news', go: 'Search',
    groups: [
      ['News', [['Shorts', '/en/shorts/'], ['Event map', '/en/map/'], ['Latest news', '#latest'], ['Top story', '#live'], ['News videos', '#videos']]],
      ['Mustafa Shouman', [['Live now', '#watch'], ['Interviews', '#mustafa'], ['Analysis', '#analysis'], ['Library', '#library']]],
      ['More', [['Saved news', 'saved'], ['العربية', '/']]]
    ]
  } : {
    menu: 'القائمة', close: 'إغلاق القائمة', search: 'ابحث في الأخبار واللقاءات', go: 'بحث',
    groups: [
      ['الأخبار', [['لقطات', '/shorts/'], ['خريطة الأحداث', '/map/'], ['آخر الأخبار', '#latest'], ['فلسطين', '#palestine'], ['الأردن', '#jordan'], ['المنطقة', '#region'], ['الأكثر تداولاً', '#popular'], ['فيديو الأخبار', '#video']]],
      ['مصطفى شومان', [['بث مباشر', '#live'], ['أحدث الفيديوهات', '#mustafa'], ['اللقاءات', '#interviews'], ['التحليلات', '#analysis'], ['المكتبة', '#books']]],
      ['المزيد', [['الأرشيف والخريطة', '#news-desk'], ['الأخبار المحفوظة', 'saved'], ['عن شومان لايف', '#about'], ['English', '/en/']]]
    ]
  };
  var follow = [
    ['Telegram', 'https://t.me/shoumanm'],
    ['X', 'https://x.com/ShoumanLive'],
    ['Facebook', 'https://www.facebook.com/profile.php?id=61576618283696'],
    ['TikTok', 'https://www.tiktok.com/@mustafa.shouman8']
  ];
  // Reuse the site's existing vector social marks (no external icon requests).
  var socialPaths = {
    Telegram: 'M9.8 15.6 9.6 19c.4 0 .6-.2.8-.4l2-1.9 4.1 3c.8.4 1.3.2 1.5-.7l2.7-12.7c.3-1.1-.4-1.6-1.2-1.3L3.7 11.1c-1.1.4-1.1 1-.2 1.3l4.1 1.3 9.6-6c.5-.3.9-.1.5.2z',
    X: 'M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L1.8 3h6.4l4.4 5.8zM16.7 19.2h1.7L7.3 4.7H5.5z',
    Facebook: 'M14 8.5V6.6c0-.9.6-1.1 1-1.1h2.5V2H14c-3.6 0-4.4 2.7-4.4 4.4v2.1H7.5V12h2.1v10H14V12h3l.4-3.5z',
    TikTok: 'M16.6 2h-3.4v13.4a2.9 2.9 0 1 1-2.1-2.8V9.1a6.3 6.3 0 1 0 5.5 6.3V8.6a8 8 0 0 0 4.6 1.5V6.7a4.6 4.6 0 0 1-4.6-4.7z'
  };
  var socialLabels = en
    ? {Telegram:'Telegram', X:'X', Facebook:'Facebook', TikTok:'TikTok'}
    : {Telegram:'تلغرام', X:'إكس', Facebook:'فيسبوك', TikTok:'تيك توك'};

  var side = en ? 'left' : 'right';
  var css =
    '.sl-dr-open{display:grid;place-items:center;width:44px;height:44px;flex:none;border-radius:12px;border:1px solid #d6ae5c66;background:#ffffff0d;color:#fff;cursor:pointer;padding:0;margin:0;position:relative;z-index:2}' +
    '.sl-dr-open svg{width:23px;height:23px;stroke:currentColor;stroke-width:2;fill:none;stroke-linecap:round}' +
    '@media(max-width:' + PHONE + 'px){' +
      (en ? 'header.mast>nav.wrap{display:none!important}.head{position:relative}'
          : '#main-nav{display:none!important}.tools .bell{display:none!important}') +
    '}' +
    '.sl-dr-veil{position:fixed;inset:0;z-index:10000;background:#000a;opacity:0;pointer-events:none;transition:opacity .2s}' +
    '.sl-dr{position:fixed;top:0;bottom:0;' + side + ':0;z-index:10001;width:min(88vw,380px);display:flex;flex-direction:column;' +
      'background:linear-gradient(180deg,#121b29,#0a0f17);border-' + (en ? 'right' : 'left') + ':2px solid #d6ae5c;box-shadow:0 0 40px #000c;' +
      'transform:translateX(' + (en ? '-105%' : '105%') + ');transition:transform .22s ease;color:#fff;font-family:Tajawal,system-ui,sans-serif;overflow-y:auto;overscroll-behavior:contain}' +
    '.sl-dr-on .sl-dr{transform:none}.sl-dr-on .sl-dr-veil{opacity:1;pointer-events:auto}' +
    'html.sl-dr-lock,html.sl-dr-lock body{overflow:hidden}' +
    '.sl-dr-top{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid #ffffff14}' +
    '.sl-dr-top b{font-size:19px;font-weight:900;color:#f3dca5}' +
    '.sl-dr-x{all:unset;cursor:pointer;width:40px;height:40px;display:grid;place-items:center;border-radius:10px;border:1px solid #ffffff2a;font-size:24px;line-height:1}' +
    '.sl-dr form{display:flex;align-items:center;gap:8px;margin:14px 16px 6px;padding:5px;border:1.5px solid #d6ae5c;border-radius:999px;background:#060a10}' +
    '.sl-dr input{flex:1;min-width:0;border:0;outline:0;background:none;color:#fff;font:600 16px Tajawal,system-ui,sans-serif;padding:8px 12px}' +
    '.sl-dr input::placeholder{color:#9aa3b1}' +
    '.sl-dr form button{all:unset;cursor:pointer;flex:none;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:#c8102e;color:#fff}' +
    '.sl-dr form button svg{width:20px;height:20px;stroke:#fff;stroke-width:2.4;fill:none;stroke-linecap:round;stroke-linejoin:round}' +
    '.sl-dr details{border-bottom:1px solid #ffffff12}' +
    '.sl-dr summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;padding:16px 18px;font-size:18px;font-weight:900}' +
    '.sl-dr summary::-webkit-details-marker{display:none}' +
    '.sl-dr summary:after{content:"";width:9px;height:9px;border:solid #d6ae5c;border-width:0 2px 2px 0;transform:rotate(45deg);transition:transform .2s;margin-top:-4px}' +
    '.sl-dr details[open] summary{background:#ffffff08}.sl-dr details[open] summary:after{transform:rotate(225deg);margin-top:4px}' +
    '.sl-dr-grid{display:grid;grid-template-columns:1fr 1fr;gap:2px 10px;padding:6px 18px 14px}' +
    '.sl-dr-grid a{display:block;padding:11px 0;color:#e8ebf0;text-decoration:none;font-size:16px;font-weight:700}' +
    '.sl-dr-grid a:active,.sl-dr-grid a:hover{color:#f3dca5}' +
    '.sl-dr-follow{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px;padding:16px 13px 24px;margin-top:auto;direction:ltr}' +
    '.sl-dr-follow a{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;min-width:0;min-height:82px;padding:9px 3px;border:1px solid #ffffff24;border-radius:14px;background:linear-gradient(160deg,#223248,#141e2d);color:#f6f7fb;text-decoration:none;font:800 11px/1.2 system-ui,Tajawal,sans-serif;white-space:nowrap;transition:background .15s,border-color .15s}' +
    '.sl-dr-follow a:hover,.sl-dr-follow a:focus-visible{border-color:#e8c891;background:#263b54;outline-offset:2px}' +
    '.sl-dr-social-icon{width:38px;height:38px;flex:none;border-radius:12px;display:grid;place-items:center;background:#142130;box-shadow:0 3px 12px #0005}' +
    '.sl-dr-social-icon svg{width:21px;height:21px;display:block;fill:currentColor;stroke:none}' +
    '.sl-dr-follow [data-social=Telegram] .sl-dr-social-icon{background:#229ed9}' +
    '.sl-dr-follow [data-social=X] .sl-dr-social-icon{background:#090c12;border:1px solid #5b6574}' +
    '.sl-dr-follow [data-social=Facebook] .sl-dr-social-icon{background:#1877f2}' +
    '.sl-dr-follow [data-social=TikTok] .sl-dr-social-icon{background:#0b0f14;border:1px solid #314655}' +
    '@media(max-width:340px){.sl-dr-follow{gap:5px;padding-inline:10px}.sl-dr-follow a{font-size:10px}}' +
    '.sl-iv-hits{margin:0 0 12px;padding:10px 12px;border:1px solid #d6ae5c66;border-radius:12px;background:#d6ae5c12}' +
    '.sl-iv-hits h3{margin:0 0 6px;font-size:15px;color:#f3dca5}' +
    '.sl-iv-hits a{display:block;padding:8px 0;border-top:1px solid #ffffff12;color:#fff;text-decoration:none;font-weight:700;line-height:1.5}' +
    '.sl-iv-hits a:first-of-type{border-top:0}.sl-iv-hits small{display:block;color:#aab2bf;font-weight:600}' +
    '@media(prefers-reduced-motion:reduce){.sl-dr,.sl-dr-veil{transition:none}}';

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
  function svg(d) { var s = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; var t = document.createElement('span'); t.innerHTML = s; return t.firstChild; }

  var st = el('style'); st.textContent = css; document.head.appendChild(st);

  // Menu button in the header (on the Arabic site it takes the Telegram bell's place on phones; Telegram is in the menu).
  var openBtn = el('button', 'sl-dr-open'); openBtn.type = 'button';
  openBtn.setAttribute('aria-label', T.menu); openBtn.setAttribute('aria-expanded', 'false');
  openBtn.appendChild(svg('M4 7h16M4 12h16M4 17h16'));
  var host = en ? document.querySelector('header .head') : document.querySelector('header .mast');
  var logo = host && host.querySelector('.brand');
  if (!host || !logo) return;
  // One predictable identity order: menu then complete logo, mirrored by page direction.
  host.insertBefore(openBtn, logo);

  var veil = el('div', 'sl-dr-veil');
  var dr = el('aside', 'sl-dr'); dr.setAttribute('role', 'dialog'); dr.setAttribute('aria-modal', 'true'); dr.setAttribute('aria-label', T.menu);
  dr.dir = en ? 'ltr' : 'rtl';
  var top = el('div', 'sl-dr-top'); top.appendChild(el('b', '', en ? 'Shouman Live' : 'شومان لايف'));
  var x = el('button', 'sl-dr-x', '×'); x.type = 'button'; x.setAttribute('aria-label', T.close); top.appendChild(x);
  dr.appendChild(top);

  var form = el('form'); form.setAttribute('role', 'search');
  var input = el('input'); input.type = 'search'; input.placeholder = T.search; input.setAttribute('aria-label', T.search); input.enterKeyHint = 'search';
  var go = el('button'); go.type = 'submit'; go.setAttribute('aria-label', T.go); go.appendChild(svg('M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14zM20 20l-4-4'));
  form.appendChild(input); form.appendChild(go); dr.appendChild(form);

  T.groups.forEach(function (g, gi) {
    var d = el('details'); if (gi === 0) d.open = true;
    d.appendChild(el('summary', '', g[0]));
    var grid = el('div', 'sl-dr-grid');
    g[1].forEach(function (it) {
      var a = el('a', '', it[0]);
      if (it[1] === 'saved') { a.href = '#'; a.dataset.saved = '1'; }
      else a.href = it[1];
      grid.appendChild(a);
    });
    d.appendChild(grid); dr.appendChild(d);
  });
  var fol = el('div', 'sl-dr-follow');
  fol.setAttribute('aria-label', en ? 'Follow Shouman Live' : 'تابع شومان لايف');
  follow.forEach(function (f) {
    var a = el('a');
    a.href = f[1]; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.dataset.social = f[0];
    a.setAttribute('aria-label', f[0]);
    var mark = el('span', 'sl-dr-social-icon');
    mark.setAttribute('aria-hidden', 'true');
    mark.appendChild(svg(socialPaths[f[0]]));
    a.appendChild(mark);
    a.appendChild(el('span', 'sl-dr-social-name', socialLabels[f[0]]));
    fol.appendChild(a);
  });
  dr.appendChild(fol);
  document.body.appendChild(veil); document.body.appendChild(dr);

  function open() { document.documentElement.classList.add('sl-dr-on', 'sl-dr-lock'); openBtn.setAttribute('aria-expanded', 'true'); setTimeout(function () { x.focus({ preventScroll: true }); }, 50); }
  function close() { document.documentElement.classList.remove('sl-dr-on', 'sl-dr-lock'); openBtn.setAttribute('aria-expanded', 'false'); }
  openBtn.onclick = open; x.onclick = close; veil.onclick = close;
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && document.documentElement.classList.contains('sl-dr-on')) { close(); openBtn.focus(); } });

  dr.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('.sl-dr-grid a');
    if (!a) return;
    if (a.dataset.saved) {
      e.preventDefault(); close();
      var s = en ? document.getElementById('saved') : document.querySelector('[data-action="saved"]');
      if (s) { s.click(); if (en) { var l = document.getElementById('latest'); if (l) l.scrollIntoView({ behavior: 'smooth' }); } }
      return;
    }
    var href = a.getAttribute('href');
    if (href.charAt(0) === '#') {
      e.preventDefault(); close();
      var t = document.querySelector(href);
      if (t && t.hidden && href === '#interviews') t = document.querySelector('#mustafa') || t;
      setTimeout(function () { if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); try { history.replaceState(null, '', href); } catch (er) {} window.dispatchEvent(new HashChangeEvent('hashchange')); }, 230);
    } else close();
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = input.value.trim();
    close();
    if (en) {
      var s = document.getElementById('search'); if (!s) return;
      s.value = q; s.dispatchEvent(new Event('input', { bubbles: true }));
      var l = document.getElementById('latest'); if (l) setTimeout(function () { l.scrollIntoView({ behavior: 'smooth' }); }, 230);
      return;
    }
    var btn = document.querySelector('[data-action="search"]');
    var fi = document.querySelector('#finder input');
    if (!btn || !fi) return;
    btn.click();
    fi.value = q; fi.dispatchEvent(new Event('input', { bubbles: true }));
  });

  if (en) return;

  // Arabic search also finds Mustafa's TV interviews (shown above the news results), wherever search is opened from.
  var interviews = null;
  function loadInterviews() {
    if (interviews) return Promise.resolve(interviews);
    return fetch('/interviews.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { interviews = (d && Array.isArray(d.items) ? d.items : []).filter(function (it) { return it && it.title; }); return interviews; })
      .catch(function () { interviews = []; return interviews; });
  }
  var MARKS = new RegExp('[' + String.fromCharCode(0x64b) + '-' + String.fromCharCode(0x65f) + String.fromCharCode(0x640) + ']', 'g');
  function fold(s) {
    return String(s || '').trim().toLowerCase().replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(MARKS, '');
  }
  function clean(t) { return String(t).replace(/للدكتور +(?=مصطفى)/g, 'ل').replace(/(?:الدكتور|د[.]) *(?=مصطفى)/g, '').replace(/^[^ء-ي0-9A-Za-z«"]+/, '').trim(); }
  var day = new Intl.DateTimeFormat('ar-JO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Amman' });
  var timer = null;
  function showInterviews(fi) {
    var box = document.querySelector('#finder .results');
    if (!box) return;
    var old = box.querySelector('.sl-iv-hits'); if (old) old.remove();
    var words = fold(fi.value).split(' ').filter(function (w) { return w.length >= 2; });
    if (!words.length) return;
    loadInterviews().then(function (list) {
      if (fold(fi.value).split(' ').filter(function (w) { return w.length >= 2; }).join(' ') !== words.join(' ')) return;
      var hits = list.filter(function (it) { var t = fold(it.title + ' ' + (it.show || '')); return words.every(function (w) { return t.indexOf(w) >= 0; }); }).slice(0, 5);
      var prev = box.querySelector('.sl-iv-hits'); if (prev) prev.remove();
      if (!hits.length) return;
      var wrap = el('div', 'sl-iv-hits'); wrap.appendChild(el('h3', '', '🎙️ لقاءات مصطفى شومان'));
      hits.forEach(function (it) {
        var a = el('a', '', clean(it.title));
        a.href = it.yt ? 'https://www.youtube.com/watch?v=' + encodeURIComponent(it.yt) : 'https://t.me/shoumanm/' + encodeURIComponent(it.msg || '');
        a.target = '_blank'; a.rel = 'noopener noreferrer';
        var d = Date.parse(it.at); if (d) a.appendChild(el('small', '', (it.show ? it.show + ' · ' : '') + day.format(new Date(d))));
        wrap.appendChild(a);
      });
      box.insertBefore(wrap, box.firstChild);
      var none = Array.prototype.filter.call(box.children, function (c) { return c.tagName === 'P' && /لا توجد نتائج/.test(c.textContent); });
      none.forEach(function (c) { c.remove(); });
    });
  }
  document.addEventListener('input', function (e) {
    var fi = e.target;
    if (!fi || !fi.matches || !fi.matches('#finder input')) return;
    clearTimeout(timer);
    timer = setTimeout(function () { showInterviews(fi); }, 260);
  }, true);
  var finder = document.getElementById('finder');
  if (finder) {
    var fi0 = finder.querySelector('input');
    if (fi0) fi0.placeholder = 'ابحث في الأخبار واللقاءات';
  }
})();
