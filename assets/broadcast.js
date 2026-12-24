(() => {
  'use strict';
  const live = document.getElementById('live');
  const screen = document.getElementById('screen');
  const caption = document.getElementById('onair-caption');
  const dialog = document.getElementById('player');
  const channel = 'https://t.me/shoumanm';
  const endpoint = 'https://n8n-150-136-33-164.sslip.io/webhook/site-live';
  const platforms = {
    facebook: ['فيسبوك', 'facebook.com', 'fb.watch'],
    youtube: ['يوتيوب', 'youtube.com', 'youtu.be'],
    tiktok: ['تيك توك', 'tiktok.com'],
    telegram: ['تلغرام', 't.me', 'telegram.me'],
    x: ['إكس', 'x.com', 'twitter.com']
  };
  const links = [...live.querySelectorAll('a[data-platform]')].map(a => [a, a.href]);
  let latest, current = '', lastOK = 0, pending = false;
  let lastRelay = null, relaySource = '', relaySeen = 0;

  function node(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }
  function link(url, label, cls) {
    const a = node('a', cls, label);
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  }
  function frame(url, title) {
    const el = node('iframe');
    el.title = title;
    el.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
    el.allowFullscreen = true;
    el.src = url;
    return el;
  }
  function https(value) {
    try {
      const u = new URL(value);
      if (u.protocol === 'https:' && !u.username && !u.password && !u.port) return u;
    } catch { /* An empty or malformed URL is unavailable. */ }
  }
  function selectPlatform(name, url) {
    live.classList.toggle('is-live', !!name);
    for (const [a, original] of links) {
      const active = a.dataset.platform === name;
      a.classList.toggle('is-live', active);
      a.href = active ? url : original;
    }
  }
  function headline(text) {
    return String(text || '').trim().split('\n')[0].replace(/^(?:🚨\s*)?(?:عاجل\s*[:|ـ-]?\s*)?/, '').trim().slice(0, 130);
  }

  // Dec 20, 2026: a proper "on air" card for lives that can't play inside the site (TikTok, Telegram, X).
  function liveCard(name, label, href, photoUrl) {
    const a = link(href, '', 'live-card lc-' + name);
    a.setAttribute('aria-label', 'مصطفى شومان مباشر الآن على ' + label + ' — شاهد البث');
    const bg = node('span', 'lc-bg');
    const photo = https(photoUrl);
    if (photo) bg.style.backgroundImage = 'url("' + photo.href + '")';
    const ring = node('span', 'lc-ring');
    const face = node('span', 'lc-face');
    if (photo) { const img = node('img'); img.alt = ''; img.referrerPolicy = 'no-referrer'; img.src = photo.href; img.onerror = () => img.remove(); face.append(img); }
    else face.textContent = 'ش';
    ring.append(node('i'), node('i'), node('i'), face);
    const bars = node('span', 'lc-bars'); for (let i = 0; i < 5; i++) bars.append(node('i'));
    const body = node('span', 'lc-body');
    body.append(node('span', 'lc-kicker', 'بث مباشر الآن'), node('b', 'lc-name', 'مصطفى شومان'), node('span', 'lc-where', 'على ' + label), bars, node('span', 'lc-go', 'شاهد البث الآن ←'), node('small', 'lc-note', 'يفتح في تطبيق ' + label));
    a.append(bg, ring, body);
    return a;
  }

  window.updateReplay = post => {
    latest = post;
    if (current) return;
    const id = /^\d+$/.test(post?.msg) ? String(post.msg) : '';
    const url = id ? channel + '/' + id : channel;
    const title = (id && (window.shoumanHeadline?.(post) || headline(post.text))) || (id ? 'آخر فيديو من شومان لايف' : 'تابع شومان لايف على تلغرام');
    const a = link(url, '', 'replay no-photo');
    const description = link(url, title);
    a.setAttribute('aria-label', title);
    if (id) {
      a.dataset.v = description.dataset.v = id;
      const photo = https(post.photo);
      if (photo) {
        const img = node('img');
        img.alt = '';
        img.referrerPolicy = 'no-referrer';
        img.onload = () => a.classList.remove('no-photo');
        img.onerror = () => img.remove();
        img.src = photo.href;
        a.append(img);
      }
    }
    a.append(node('span', 'play', '▶'), node('span', 'tag', id ? 'آخر فيديو' : 'شومان لايف'));
    screen.replaceChildren(a);
    caption.replaceChildren(description);
  };

  function offline() {
    lastRelay = null; relaySource = ''; relaySeen = 0;
    if (!current) return;
    current = '';
    window.ShoumanLiveRelay?.clear();
    selectPlatform();
    window.updateReplay(latest);
  }
  function show(data) {
    window.ShoumanLiveRelay?.viewers(data?.viewers);
    if (data?.live !== true) return offline();
    let name = String(data.platform || '').trim().toLowerCase();
    if (name === 'twitter') name = 'x';
    const url = https(data.url);
    if (!url || !Object.hasOwn(platforms, name)) return offline();
    const [label, ...hosts] = platforms[name];
    if (!hosts.some(host => url.hostname === host || url.hostname.endsWith('.' + host))) return offline();
    let relay = name === 'tiktok' ? window.ShoumanLiveRelay?.normalize(data.relay_hls_url) : null;
    // During a short interruption the status endpoint may omit the relay URL.
    // Leave the existing player connected long enough for its retry logic.
    if (relay) { lastRelay = relay; relaySource = url.href; relaySeen = Date.now(); }
    else if (name === 'tiktok' && relaySource === url.href && Date.now() - relaySeen < 60000) relay = lastRelay;
    else { lastRelay = null; relaySource = ''; relaySeen = 0; }
    const key = name + '|' + url.href + '|' + (relay || '');
    const title = headline(data.title) || 'شومان لايف مباشر على ' + label;
    caption.replaceChildren(link(url.href, title));
    if (current === key) return; // Keep an active player running across polls.
    current = key;
    window.ShoumanLiveRelay?.clear();
    selectPlatform(name, url.href);
    let embed;
    if (name === 'facebook') {
      embed = 'https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(url.href) + '&show_text=false&autoplay=true&mute=1';
    } else if (name === 'youtube') {
      const id = url.searchParams.get('v') || url.pathname.split('/').filter(Boolean).pop();
      if (/^[\w-]{11}$/.test(id)) embed = 'https://www.youtube.com/embed/' + id + '?autoplay=1&mute=1';
    }
    if (relay) {
      const holder = node('div', 'sl-relay-stage');
      const badge = node('span', 'tag on', 'مباشر الآن');
      screen.replaceChildren(holder, badge);
      window.ShoumanLiveRelay.mount(holder, relay, () => {
        if (current === key) screen.replaceChildren(liveCard(name, label, url.href, data.photo), badge);
      });
      return;
    }
    const player = embed ? frame(embed, title) : liveCard(name, label, url.href, data.photo);
    screen.replaceChildren(player, node('span', 'tag on', 'مباشر الآن'));
  }

  // Delegation also covers replays that return after a stream ends.
  if (dialog && typeof dialog.showModal === 'function') {
    const holder = dialog.querySelector('#frame');
    let timer;
    function reveal() {
      clearTimeout(timer);
      holder.classList.remove('waiting');
      holder.querySelector('iframe')?.removeAttribute('inert');
      holder.querySelector('.poster')?.remove();
    }
    // A failed cross-origin document can also fire load. Only a message
    // from this specific Telegram frame confirms the widget is responding.
    window.addEventListener('message', e => {
      const widget = holder.querySelector('iframe');
      if (!dialog.open || !widget || e.source !== widget.contentWindow || e.origin !== 'https://t.me') return;
      let data = e.data;
      if (typeof data === 'string') {
        try { data = JSON.parse(data); } catch { return; }
      }
      if (data?.event === 'resize' || data?.event === 'ready') reveal();
    });
    document.addEventListener('click', event => {
      const a = event.target.closest('a[data-v]');
      if (!a || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!/^\d+$/.test(a.dataset.v)) return;
      event.preventDefault();
      const url = channel + '/' + a.dataset.v;
      dialog.querySelector('#original').href = url;
      const poster = node('div', 'poster');
      const source = a.querySelector('img') || document.querySelector('a[data-v="' + a.dataset.v + '"] img');
      if (source) {
        const img = source.cloneNode();
        img.loading = 'eager';
        img.onerror = () => img.remove();
        poster.append(img);
      }
      const title = a.getAttribute('aria-label') || a.querySelector('b,h3')?.textContent || a.textContent;
      const note = node('p', 'status', 'جارٍ تحميل الفيديو…');
      note.setAttribute('role', 'status');
      const app = node('a', 'open-app', 'افتح الفيديو في تطبيق تلغرام');
      app.href = 'tg://resolve?domain=shoumanm&post=' + a.dataset.v;
      const button = node('button', '', 'عرض المشغّل داخل الصفحة');
      button.hidden = true;
      button.onclick = reveal;
      poster.append(node('h2', '', title), note, app, button);
      const widget = frame(url + '?embed=1&mode=tme', 'فيديو شومان لايف');
      widget.setAttribute('inert','');
      holder.classList.add('waiting');
      holder.replaceChildren(widget, poster);
      dialog.showModal();
      timer = setTimeout(() => {
        note.textContent = 'إذا لم يظهر الفيديو، يمكنك فتحه مباشرة على تلغرام.';
        button.hidden = false;
      }, 4000);
    });
    dialog.querySelector('.close').onclick = () => dialog.close();
    dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => { clearTimeout(timer); holder.replaceChildren(); });
  }

  async function poll() {
    if (document.hidden || pending) return;
    pending = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch(endpoint, { cache: 'no-store', signal: controller.signal });
      if (!response.ok) throw new Error('Live status unavailable');
      const data = await response.json();
      show(Array.isArray(data) ? data[0] : data);
      lastOK = Date.now();
    } catch {
      if (Date.now() - lastOK >= 90000) offline();
    } finally {
      clearTimeout(timeout);
      pending = false;
    }
  }
  window.updateReplay(null);
  poll();
  setInterval(poll, 30000);
  document.addEventListener('visibilitychange', poll);
  window.addEventListener('sl-relay-back', () => { current = ''; poll(); });
})();
