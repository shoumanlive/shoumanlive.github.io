// Dec 20, 2026: extras for shoumanlive.com — share buttons, story links, install as app, breaking alerts,
// light mode, bigger text, Mustafa's Facebook/TikTok videos, and a private visit counter (owner's bot only).
(() => {
  'use strict';
  const API = 'https://n8n-150-136-33-164.sslip.io/webhook/';
  const SITE = 'https://shoumanlive.com/';
  const $ = s => document.querySelector(s);
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* optional */ } }
  };
  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  function svg(path, box = '0 0 24 24') {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', box);
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = path;
    return s;
  }
  let toastTimer;
  function toast(msg) {
    let t = $('.x-toast');
    if (!t) { t = el('div', 'x-toast'); t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
  }
  const ICON = {
    wa: '<path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8 0-1.4.7-2 1-2.3.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.2 1.4 2.5 1.6.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.6-.1l2 1c.3.1.5.2.5.3.1.1.1.6-.1 1.2z"/>',
    tg: '<path d="M9.8 15.6 9.6 19c.4 0 .6-.2.8-.4l2-1.9 4.1 3c.8.4 1.3.2 1.5-.7l2.7-12.7c.3-1.1-.4-1.6-1.2-1.3L3.7 11.1c-1.1.4-1.1 1-.2 1.3l4.1 1.3 9.6-6c.5-.3.9-.1.5.2z"/>',
    x: '<path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L1.8 3h6.4l4.4 5.8zM16.7 19.2h1.7L7.3 4.7H5.5z"/>',
    fb: '<path d="M14 8.5V6.6c0-.9.6-1.1 1-1.1h2.5V2H14c-3.6 0-4.4 2.7-4.4 4.4v2.1H7.5V12h2.1v10H14V12h3l.4-3.5z"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    tt: '<path d="M16.6 2h-3.4v13.4a2.9 2.9 0 1 1-2.1-2.8V9.1a6.3 6.3 0 1 0 5.5 6.3V8.6a8 8 0 0 0 4.6 1.5V6.7a4.6 4.6 0 0 1-4.6-4.7z"/>'
  };

  // ---------- private visit counter (no names, no IPs; report goes only to the owner's bot) ----------
  let visitor = store.get('sl:v');
  if (!visitor || !/^[a-z0-9]{8,24}$/.test(visitor)) { visitor = Math.random().toString(36).slice(2, 12) + Date.now().toString(36); store.set('sl:v', visitor); }
  function count(page, story) {
    let r = '';
    try { const h = new URL(document.referrer).hostname; if (h && h !== location.hostname) r = h; } catch { /* none */ }
    const body = JSON.stringify({ v: visitor, p: page, s: story || '', r, tz: Intl.DateTimeFormat().resolvedOptions().timeZone || '', m: matchMedia('(pointer:coarse)').matches ? 1 : 0 });
    try { fetch(API + 'site-hit', { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'content-type': 'text/plain' }, body }).catch(()=>{}); } catch { /* ignore */ }
  }
  window.shoumanCount = count;

  // ---------- share ----------
  function storyUrl(p) {
    if (p && /^\d+$/.test(p.msg || '')) return SITE + 'news/' + p.msg;
    if (p && /^w\d+$/.test(String(p.id || ''))) return SITE + 'news/' + p.id; // website-only stories
    return SITE;
  }
  function shareRow(url, text) {
    const row = el('div', 'x-share');
    row.append(el('b', '', 'شارك الخبر:'));
    const t = encodeURIComponent(text), u = encodeURIComponent(url);
    const items = [
      ['wa', 'واتساب', 'https://wa.me/?text=' + t + '%0A' + u, ICON.wa],
      ['tg', 'تلغرام', 'https://t.me/share/url?url=' + u + '&text=' + t, ICON.tg],
      ['xx', 'X', 'https://x.com/intent/post?text=' + t + '&url=' + u, ICON.x],
      ['fb', 'فيسبوك', 'https://www.facebook.com/sharer/sharer.php?u=' + u, ICON.fb]
    ];
    for (const [cls, label, href, icon] of items) {
      const a = el('a', cls);
      a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.append(svg(icon), label);
      row.append(a);
    }
    const cp = el('button', 'cp');
    cp.type = 'button';
    cp.append(svg(ICON.link), 'نسخ الرابط');
    cp.onclick = async () => {
      if (navigator.share && matchMedia('(pointer:coarse)').matches) {
        try { await navigator.share({ title: text, url }); return; } catch { /* fall back to copy */ }
      }
      try { await navigator.clipboard.writeText(url); toast('تم نسخ رابط الخبر ✔'); } catch { prompt('انسخ الرابط:', url); }
    };
    row.append(cp);
    return row;
  }
  window.shoumanShareRow = shareRow;
  const opened = new Set();
  window.shoumanAfterRead = (p, body) => {
    const head = body.querySelector('h2')?.textContent || '';
    const save = body.querySelector('.save');
    const row = shareRow(storyUrl(p), head);
    if (save) save.before(row); else body.append(row);
    if (p.msg && !opened.has(p.msg)) { opened.add(p.msg); count('story-open', p.msg + '|' + head.slice(0, 90)); }
  };

  // ---------- open a story from its permanent URL while awaiting the static page ----------
  const wanted = new URLSearchParams(location.search).get('s');
  if (wanted && /^(?:w)?\d+$/.test(wanted)) {
    let done = false;
    const openStory = p => {
      if (done || !p || typeof window.shoumanRead !== 'function') return false;
      done = true; window.shoumanRead(p); return true;
    };
    const tryOpen = () => openStory((window.shoumanPosts || []).find(x => String(x.msg || x.id) === wanted));
    window.addEventListener('shouman:posts', tryOpen);
    tryOpen();
    const timedJson = async url => {
      const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 4000);
      try {const res=await fetch(url,{cache:'no-store',signal:controller.signal});return res.ok?await res.json():null}
      catch{return null}finally{clearTimeout(timer)}
    };
    setTimeout(async () => {
      if (done || tryOpen()) return;
      const archive = await timedJson('/archive-index.json');
      let match = archive?.posts?.find(x => String(x.msg || x.id) === wanted);
      if(!match&&!done){
        const lookup=await timedJson('/archive-days/lookup.json'),date=lookup?.[wanted];
        if(/^\d{4}-\d{2}-\d{2}$/.test(date||'')){
          const shard=await timedJson('/archive-days/'+date+'.json');
          match=shard?.posts?.find(x=>String(x.msg||x.id)===wanted);
        }
      }
      if (match && openStory({...match,id:wanted,msg:/^\d+$/.test(wanted)?wanted:'',text:String(match.text||'')})) return;
      if (done || tryOpen()) return;
      if (/^\d+$/.test(wanted)) {
        const alert = await timedJson(API + 'site-push-latest');
        if (alert && String(alert.msg) === wanted && (alert.text||alert.body) && openStory({id:wanted,msg:wanted,text:String(alert.text||alert.body),photo:alert.photo||'',video:!!alert.video,at:alert.at,views:0})) return;
      }
      if (done || tryOpen()) return;
      const notice=el('div','x-toast','الخبر غير متاح الآن. يمكنك البحث في الأرشيف أو فتح المصدر الأصلي.');
      notice.style.cssText='position:fixed;bottom:90px;z-index:9999;opacity:1;pointer-events:auto';
      notice.setAttribute('role','status');document.body.append(notice);
      if (/^\d+$/.test(wanted)) {
        const link=el('a','',' فتح المصدر الأصلي ↗');link.href='https://t.me/shoumanm/'+wanted;notice.append(link);
      }
    }, 2500);
  }

  // ---------- header buttons: install, alerts, light mode, text size ----------
  const tools = $('.tools');
  const bell = tools && tools.querySelector('.bell');
  function toolButton(label, content) {
    const b = el('button', 'x-btn');
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.append(content);
    return b;
  }
  // Light / dark
  const root = document.documentElement;
  const sun = '<circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.2M12 19.8V22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2 12h2.2M19.8 12H22M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/>';
  const moon = '<path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z"/>';
  const themeBtn = toolButton('وضع النهار / الليل', svg(root.classList.contains('x-light') ? moon : sun));
  themeBtn.classList.add('x-theme');
  const mobileThemeBtn = $('#sl-mobile-theme');
  function refreshThemeButtons() {
    const light = root.classList.contains('x-light');
    const label = light ? 'الوضع الليلي' : 'وضع النهار';
    for (const button of [themeBtn, mobileThemeBtn]) {
      if (!button) continue;
      button.replaceChildren(svg(light ? moon : sun));
      button.title = label;
      button.setAttribute('aria-label', label);
    }
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', light ? '#f5f5f4' : '#171b22');
  }
  themeBtn.onclick = () => {
    const light = root.classList.toggle('x-light');
    store.set('sl:theme', light ? 'light' : 'dark');
    refreshThemeButtons();
    mobLabels();
  };
  if (mobileThemeBtn) {
    mobileThemeBtn.onclick = () => themeBtn.click();
    mobileThemeBtn.hidden = false;
  }
  refreshThemeButtons();
  window.addEventListener('pageshow', () => {
    root.classList.toggle('x-light', store.get('sl:theme') === 'light');
    refreshThemeButtons();
    mobLabels();
  });
  // Text size
  const sizeBtn = toolButton('تكبير الخط', el('span', 'x-aa', 'أ+'));
  sizeBtn.classList.add('x-size');
  const setSize = big => { root.classList.toggle('x-big', big); sizeBtn.firstChild.textContent = big ? 'أ−' : 'أ+'; sizeBtn.title = big ? 'تصغير الخط' : 'تكبير الخط'; sizeBtn.setAttribute('aria-label', sizeBtn.title); };
  setSize(root.classList.contains('x-big'));
  sizeBtn.onclick = () => { const big = !root.classList.contains('x-big'); setSize(big); store.set('sl:big', big ? '1' : null); };

  // Install as app
  let installEvent = null;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installBtn = toolButton('ثبّت شومان لايف على جهازك', svg('<path d="M12 3v12m0 0-4.5-4.5M12 15l4.5-4.5M4 17v3h16v-3"/>'));
  installBtn.hidden = standalone || !(isIOS || 'BeforeInstallPromptEvent' in window || 'onbeforeinstallprompt' in window);
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; installBtn.hidden = false; });
  window.addEventListener('appinstalled', () => { installBtn.hidden = true; toast('تم تثبيت شومان لايف ✔'); });
  installBtn.onclick = async () => {
    if (installEvent) { installEvent.prompt(); try { await installEvent.userChoice; } catch { /* ignore */ } installEvent = null; return; }
    if (isIOS) { toast('على آيفون: اضغط زر المشاركة ⬆️ ثم «إضافة إلى الشاشة الرئيسية»'); return; }
    toast('من قائمة المتصفح اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»');
  };

  // Breaking alerts on this device
  const pushOK = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  let swReg = null;
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).then(r => { swReg = r; refreshBell(); }).catch(() => {});
  }
  const pop = el('div', 'x-pop');
  pop.setAttribute('role', 'menu');
  const pushBtn = el('button');
  pushBtn.type = 'button';
  const pushDot = el('span', 'x-dot');
  const pushLabel = el('span', '', 'فعّل تنبيهات العاجل على هذا الجهاز');
  pushBtn.append(pushDot, pushLabel);
  const pushNote = el('small', '', 'تنبيه للأخبار العاجلة فقط، بدون إزعاج. تقدر توقفها بأي وقت.');
  const tgLink = el('a');
  tgLink.href = 'https://t.me/shoumanm'; tgLink.target = '_blank'; tgLink.rel = 'noopener noreferrer';
  tgLink.append(svg(ICON.tg), 'تابع قناة تلغرام');
  const mobTheme = el('button', 'x-mob'); mobTheme.type = 'button';
  const mobSize = el('button', 'x-mob'); mobSize.type = 'button';
  const mobLabels = () => {
    mobTheme.replaceChildren(svg(root.classList.contains('x-light') ? moon : sun), root.classList.contains('x-light') ? 'الوضع الليلي' : 'وضع النهار');
    mobSize.replaceChildren(el('span', 'x-aa', root.classList.contains('x-big') ? 'أ−' : 'أ+'), root.classList.contains('x-big') ? 'خط عادي' : 'تكبير الخط');
  };
  mobTheme.onclick = () => { themeBtn.click(); mobLabels(); };
  mobSize.onclick = () => { sizeBtn.click(); mobLabels(); };
  mobLabels();
  pop.append(pushBtn, pushNote, tgLink, mobTheme, mobSize);
  async function current() {
    if (!pushOK || !swReg) return null;
    try { return await swReg.pushManager.getSubscription(); } catch { return null; }
  }
  async function refreshBell() {
    const sub = await current();
    const on = !!sub && Notification.permission === 'granted';
    pushDot.classList.toggle('on', on);
    pushLabel.textContent = !pushOK ? (isIOS ? 'للتنبيهات على آيفون: ثبّت الموقع أولاً على الشاشة الرئيسية' : 'متصفحك لا يدعم التنبيهات') : on ? 'التنبيهات مفعّلة — اضغط للإيقاف' : 'فعّل تنبيهات العاجل على هذا الجهاز';
    pushLabel.classList.toggle('on', on);
  }
  const b64u = s => { const p = '='.repeat((4 - s.length % 4) % 4); const raw = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(raw, c => c.charCodeAt(0)); };
  function sendSub(sub, op) {
    return fetch(API + 'site-push-sub', { method: 'POST', mode: 'no-cors', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ op, sub: sub.toJSON(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone || '' }) });
  }
  pushBtn.onclick = async () => {
    if (!pushOK) { if (isIOS) installBtn.click(); return; }
    if (!swReg) { toast('لحظة… جرّب مرة ثانية'); return; }
    const sub = await current();
    if (sub) {
      try { await sendSub(sub, 'off'); await sub.unsubscribe(); } catch { /* ignore */ }
      toast('تم إيقاف التنبيهات');
      return refreshBell();
    }
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('التنبيهات مقفلة من إعدادات المتصفح'); return refreshBell(); }
    try {
      const k = (await (await fetch(API + 'site-push-key', { cache: 'no-store' })).json()).key;
      if (!k) throw new Error('no key');
      const s = await swReg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(k) });
      await sendSub(s, 'on');
      toast('تم ✔ رح يوصلك العاجل أول بأول');
    } catch { toast('ما زبطت، جرّب بعد شوي'); }
    refreshBell();
  };
  if (bell && tools) {
    // The bell now opens a small menu (phone alerts + Telegram) instead of jumping straight to Telegram.
    const wrap = el('span', 'x-btn');
    wrap.style.position = 'relative';
    const bellBtn = toolButton('التنبيهات', svg('<path d="M5 10a7 7 0 1 1 14 0c0 5 2 6 2 7H3c0-1 2-2 2-7M9 20q3 3 6 0M12 1v2"/>'));
    bellBtn.classList.add('bell');
    bellBtn.setAttribute('aria-haspopup', 'menu');
    bellBtn.onclick = e => { e.stopPropagation(); pop.classList.toggle('open'); refreshBell(); };
    document.addEventListener('click', e => { if (!pop.contains(e.target)) pop.classList.remove('open'); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') pop.classList.remove('open'); });
    wrap.append(bellBtn, pop);
    bell.replaceWith(wrap);
    tools.append(installBtn, themeBtn, sizeBtn);
  }

  // ---------- Mustafa's videos: newest Facebook video on the screen when he isn't live, plus a videos row ----------
  const liveBox = $('#live'), screen = $('#screen'), caption = $('#onair-caption');
  let fbList = [];
  const ago = iso => {
    const d = (Date.now() - Date.parse(iso)) / 60000;
    if (!(d >= 0)) return '';
    if (d < 60) return 'منذ ' + Math.max(1, Math.round(d)) + ' دقيقة';
    if (d < 1440) return 'منذ ' + Math.round(d / 60) + ' ساعة';
    return 'منذ ' + Math.round(d / 1440) + ' يوم';
  };
  // Dec 20, 2026: Facebook's own player sits on the screen right away, already sized to the video
  // (vertical reels stand upright in the middle), so one tap plays it and nothing jumps around.
  function fbPlayer(v, w, h) {
    const f = el('iframe');
    f.title = v.title || 'فيديو مصطفى شومان';
    f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture; clipboard-write';
    f.allowFullscreen = true;
    f.setAttribute('scrolling', 'no');
    f.width = w; f.height = h;
    f.style.width = w + 'px'; f.style.height = h + 'px';
    f.src = 'https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(v.url) + '&show_text=false&autoplay=true&width=' + w + '&height=' + h;
    return f;
  }
  // Only the selected recorded player is mounted. A live broadcast remains independent.
  let activeRecorded=null;
  window.shoumanMountRecorded=(stage,restore,frame)=>{
    if(activeRecorded&&activeRecorded.stage!==stage&&activeRecorded.stage.isConnected)activeRecorded.restore();
    activeRecorded={stage,restore};
    stage.replaceChildren(frame);
  };
  function facebookStage(stage,v,hero=false){
    const restore=()=>{
      const b=el('button','sl-video-preview');b.type='button';
      b.setAttribute('aria-label','تشغيل '+(v.title||'فيديو مصطفى شومان'));
      let img;
      if(typeof v.photo==='string'&&/^https:\/\//.test(v.photo)){
        img=el('img');img.alt='';img.loading=hero?'eager':'lazy';img.decoding='async';img.referrerPolicy='no-referrer';img.src=v.photo;img.onerror=()=>img.remove();b.append(img);
      }
      b.append(el('span','sl-preview-play','▶'),el('span','sl-preview-text','شاهد الفيديو'));
      b.onclick=()=>{
        const ratio=img?.naturalWidth&&img?.naturalHeight?img.naturalWidth/img.naturalHeight:Number(v.width)/Number(v.height);
        const vertical=Number.isFinite(ratio)?ratio<1:true;
        const H=Math.max(180,Math.round(stage.clientHeight||340)),W=Math.max(200,Math.round(stage.clientWidth||400));
        let w=vertical?Math.min(W,Math.round(H*9/16)):W,h=vertical?Math.round(w*16/9):Math.round(w*9/16);
        if(h>H){h=H;w=Math.round(h*(vertical?9/16:16/9))}
        const f=fbPlayer(v,w,h);f.className=vertical?'ed-tall':'ed-wide';
        window.shoumanMountRecorded(stage,restore,f);
      };
      stage.replaceChildren(b);
    };
    restore();
  }
  let screenVideo='';
  async function fbOnScreen(v){
    if(!screen||liveBox?.classList.contains('is-live'))return false;
    if(screenVideo===v.id&&screen.querySelector('.x-fbbox'))return true;
    const box=el('div','x-fbbox'),stage=el('div','sl-hero-stage');
    facebookStage(stage,v,true);box.append(stage,el('span','tag','آخر فيديو لمصطفى'));
    screen.replaceChildren(box);screenVideo=v.id;
    if(caption){const c=el('a','',v.title||'آخر فيديو لمصطفى شومان على فيسبوك');c.href=v.url;c.target='_blank';c.rel='noopener noreferrer';caption.replaceChildren(c)}
    return true;
  }
  const original = window.updateReplay;
  if (typeof original === 'function') {
    window.updateReplay = post => {
      // Keep Mustafa's video playing when new posts arrive: don't swap the screen back and forth.
      if (fbList[0] && !(liveBox && liveBox.classList.contains('is-live'))) { fbOnScreen(fbList[0]); return; }
      original(post);
    };
  }
  function videosSection() {
    let sec = $('#mustafa');
    if (sec) return sec;
    sec = el('section');
    sec.id = 'mustafa';
    const h = el('h2', 'label', 'فيديوهات مصطفى شومان');
    sec.append(h, el('div', 'x-vrow'), el('div', 'x-tt'));
    const anchor = $('#video');
    if (anchor) anchor.before(sec); else $('main')?.append(sec);
    return sec;
  }
  function renderVideos() {
    const sec = videosSection();
    const row = sec.querySelector('.x-vrow');
    // Keep existing players mounted when the feed changes, and use Facebook's native play control.
    const old = new Map([...row.children].map(card => [card.dataset.videoId, card]));
    const cards = fbList.slice(0, 6).map(v => {
      const key = String(v.id || v.url);
      if (old.has(key)) return old.get(key);
      const card = el('article', 'x-v');
      card.dataset.videoId = key;
      const stage = el('div', 'ed-video-stage');
      const title = el('h3', '', v.title || 'فيديو جديد لمصطفى شومان');
      const link = el('a', 'ed-original', 'شاهد على فيسبوك');
      link.href = v.url; link.target = '_blank'; link.rel = 'noopener noreferrer';
      card.append(stage, el('span', 'src', 'فيسبوك'), title, el('small', '', ago(v.at)), link);
      facebookStage(stage,v);
      return card;
    });
    // Moving or replacing an iframe can restart playback: leave existing order alone unless it changed.
    const next = cards.map(c => c.dataset.videoId).join('|');
    if (row.dataset.ids !== next) { row.replaceChildren(...cards); row.dataset.ids = next; }
    row.hidden = !fbList.length;
  }
  function tiktokBlock() {
    const sec = videosSection();
    const box = sec.querySelector('.x-tt');
    if (box.childElementCount) return;
    const btn = el('a', 'x-ttbtn');
    btn.href = 'https://www.tiktok.com/@mustafa.shouman8'; btn.target = '_blank'; btn.rel = 'noopener noreferrer';
    btn.append(svg(ICON.tt), 'كل فيديوهات مصطفى على تيك توك');
    box.append(btn);
    // (TikTok's creator embed doesn't load anymore, so just the button.)
  }
  let loadingVideos=false;
  async function loadVideos() {
    if(loadingVideos)return;loadingVideos=true;const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6000);
    try {
      const response=await fetch(API+'site-videos',{cache:'no-store',signal:controller.signal});if(!response.ok)return;const d=await response.json();
      const list = (d && Array.isArray(d.facebook) ? d.facebook : []).filter(v => v && /^https:\/\/(www\.)?facebook\.com\//.test(v.url) && String(v.at) > '2026-12-24'); // older ones went down with the suspended page
      const changed = JSON.stringify(list.map(v => v.id)) !== JSON.stringify(fbList.map(v => v.id));
      fbList = list;
      if (changed) {
        renderVideos();
        if (fbList[0]) fbOnScreen(fbList[0]);
      }
    } catch { /* site works without it */ } finally{clearTimeout(timer);loadingVideos=false}
  }
  if (screen) {
    videosSection(); tiktokBlock(); loadVideos();
    setInterval(() => { if (!document.hidden) loadVideos(); }, 10 * 60 * 1000);
  }

  count(location.pathname.startsWith('/news/') ? 'story' : 'home', location.pathname.startsWith('/news/') ? location.pathname.split('/').pop() + '|' + (document.querySelector('h1')?.textContent || '').slice(0, 90) : '');
})();
