/* Dec 22, 2026 (owner, after seeing Sky News Arabia's bottom bar: "قول يارب"): a thin red «عاجل» bar that sticks to
   the bottom of the phone screen, just above the bottom menu. It shows only when the channel posted a real breaking
   story (attack, sirens, strike, martyrs...) in the last hour, only after the top breaking strip has scrolled away,
   and it has a × to close it. Arabic and English. Free: reads the same news files the site already uses. */
(function () {
  'use strict';
  var en = (document.documentElement.lang || '').slice(0, 2) === 'en';
  var path = location.pathname;
  var isHome = en ? (path === '/en' || path === '/en/' || path === '/en/index.html') : (path === '/' || path === '/index.html' || path === '/home.html');
  if (!isHome) return;

  var HOUR = 3600000;
  var big = en
    ? /siren|missile|rocket|air ?strike|strikes|shell|explosion|blast|assassinat|martyr|attack|drone|intercept|shooting|clash|killed/i
    : /صافرات|صفارات|صاروخ|صواريخ|غارة|غارات|قصف|انفجار|اغتيال|استشهاد|شهيد|شهداء|هجوم|هجمات|مسيرة|مسيّرة|مسيرات|اعتراض|إطلاق نار|اطلاق نار|اشتباك|عاجل جداً|عاجل جدا/;

  var css =
    '.sl-bb{position:fixed;left:0;right:0;z-index:9990;display:none;align-items:stretch;height:46px;background:#b0000c;color:#fff;' +
    'box-shadow:0 -6px 20px #0008;font-family:Tajawal,system-ui,sans-serif;border-top:2px solid #ff3b47}' +
    '.sl-bb.on{display:flex}' +
    '.sl-bb b{flex:none;display:grid;place-items:center;padding:0 14px;background:#111;color:#fff;font-size:17px;font-weight:900}' +
    '.sl-bb a{flex:1;min-width:0;display:flex;align-items:center;padding:0 12px;color:#fff;text-decoration:none;font-size:16px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.sl-bb a span{overflow:hidden;text-overflow:ellipsis}' +
    '.sl-bb button{all:unset;flex:none;width:44px;display:grid;place-items:center;font-size:22px;cursor:pointer;background:#0002}' +
    '@media(min-width:901px){.sl-bb{display:none!important}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var bar = document.createElement('div'); bar.className = 'sl-bb'; bar.setAttribute('role', 'status'); bar.dir = en ? 'ltr' : 'rtl';
  var label = document.createElement('b'); label.textContent = en ? 'Breaking' : 'عاجل';
  var link = document.createElement('a'); var txt = document.createElement('span'); link.appendChild(txt);
  var x = document.createElement('button'); x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', en ? 'Close' : 'إغلاق');
  bar.appendChild(label); bar.appendChild(link); bar.appendChild(x);
  document.body.appendChild(bar);

  var current = null, topVisible = true, closed = '';
  try { closed = sessionStorage.getItem('sl-bb-closed') || ''; } catch (e) {}
  x.onclick = function () { if (current) { closed = current.key; try { sessionStorage.setItem('sl-bb-closed', closed); } catch (e) {} } render(); };

  function headline(t) {
    var first = String(t || '').split(String.fromCharCode(10))[0];
    first = first.replace(/^[«»"🚨⚡🔴 ]+/, '').replace(/^(عاجل جداً|عاجل جدا|عاجل|Breaking|Urgent)[ »:|ـ-]*/i, '').replace(/^[«» ]+/, '').trim();
    return first.length > 140 ? first.slice(0, 138) + '…' : first;
  }
  function pick(list) {
    var now = Date.now(), best = null;
    (list || []).forEach(function (p) {
      if (!p || !p.msg || !p.text) return;
      var at = Date.parse(p.at); if (!(now - at < HOUR) || now - at < -300000) return;
      var h = headline(p.text);
      if (!h || !(en ? /^\s*Breaking:/i.test(p.text) : window.shoumanQuality && window.shoumanQuality.breaking ? window.shoumanQuality.breaking(p, 1) : big.test(h))) return;
      if (!best || at > best.at) best = { at: at, text: h, msg: String(p.msg), post: p, key: String(p.msg) };
    });
    return best;
  }
  function dockHeight() {
    var d = document.querySelector('.app-dock');
    if (!d) return 0;
    var r = d.getBoundingClientRect();
    return r.height && getComputedStyle(d).display !== 'none' ? Math.max(0, window.innerHeight - r.top) : 0;
  }
  function render() {
    var show = current && current.key !== closed && !topVisible;
    bar.classList.toggle('on', !!show);
    if (!show) return;
    bar.style.bottom = dockHeight() + 'px';
    txt.textContent = current.text;
    link.href = en ? '#latest' : 'https://t.me/shoumanm/' + encodeURIComponent(current.msg);
    if (!en) { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
  }
  link.addEventListener('click', function (e) {
    if (!current) return;
    if (!en && typeof window.shoumanRead === 'function' && current.post && current.post.id) {
      try { e.preventDefault(); window.shoumanRead(current.post); return; } catch (er) { /* fall back to the Telegram link */ }
    }
  });

  // Show only once the top breaking strip (Arabic) or the top of the page (English) is out of view.
  var top = en ? document.querySelector('#watch') : document.querySelector('.ticker');
  if (top && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { topVisible = es[0].isIntersecting; render(); }).observe(top);
  } else {
    var onScroll = function () { topVisible = window.scrollY < 400; render(); };
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  }
  window.addEventListener('resize', render);
  window.addEventListener('scroll', function () { if (bar.classList.contains('on')) bar.style.bottom = dockHeight() + 'px'; }, { passive: true });

  function load() {
    if (!en && Array.isArray(window.shoumanPosts) && window.shoumanPosts.length) { current = pick(window.shoumanPosts); render(); return; }
    fetch(en ? '/assets/english-edition.json' : '/posts.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { current = pick(d && d.posts); render(); })
      .catch(function () {});
  }
  setTimeout(load, 1500);
  setInterval(function () { if (!document.hidden) load(); }, 90000);
})();
