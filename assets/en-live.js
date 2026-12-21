// English edition live screen (Dec 21, 2026). Asks the same live service as the Arabic homepage every 30 seconds.
// When Mustafa is live (TikTok, Facebook, YouTube, Telegram or X), a live player or "on air" card appears at the top
// of the Watch section; when the live ends, the latest video comes back. Nothing changes when he is not live.
(() => {
  const endpoint = 'https://n8n-150-136-33-164.sslip.io/webhook/site-live';
  const platforms = {
    youtube: ['YouTube', 'youtube.com', 'youtu.be'],
    facebook: ['Facebook', 'facebook.com', 'fb.watch'],
    tiktok: ['TikTok', 'tiktok.com'],
    telegram: ['Telegram', 't.me', 'telegram.me'],
    x: ['X', 'x.com', 'twitter.com']
  };
  let current = '', lastOK = Date.now(), pending = false, box;

  const css = document.createElement('style');
  css.textContent = '#en-live{margin:0 0 14px;border:1px solid #e5203a;border-radius:16px;overflow:hidden;background:#0b0f16}'
    + '#en-live .bar{display:flex;align-items:center;gap:10px;padding:10px 14px;background:#e5203a;color:#fff;font-weight:700}'
    + '#en-live .dot{width:10px;height:10px;border-radius:50%;background:#fff;animation:enlive 1.2s infinite}'
    + '@keyframes enlive{50%{opacity:.25}}'
    + '#en-live .player{position:relative;aspect-ratio:16/9;background:#000}'
    + '#en-live iframe{position:absolute;inset:0;width:100%;height:100%;border:0}'
    + '#en-live .card{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;aspect-ratio:16/9;color:#fff;text-decoration:none;font-size:1.15rem;font-weight:700;background:radial-gradient(circle,#2a0d14,#0b0f16)}'
    + '#en-live .card span{background:#e5203a;border-radius:999px;padding:10px 20px}'
    + '#en-live .ar{padding:10px 14px;color:#cfd6e2;direction:rtl;text-align:right}';
  document.head.append(css);

  function https(value) {
    try { const u = new URL(String(value || '')); return u.protocol === 'https:' ? u : null; } catch { return null; }
  }
  function ensureBox() {
    if (box && box.isConnected) return box;
    const hero = document.querySelector('#watch > div');
    if (!hero) return null;
    box = document.createElement('div');
    box.id = 'en-live';
    box.hidden = true;
    hero.prepend(box);
    return box;
  }
  function offline() {
    if (!current) return;
    current = '';
    const b = ensureBox();
    if (b) { b.hidden = true; b.replaceChildren(); }
    const stage = document.getElementById('stage');
    if (stage) stage.hidden = false;
  }
  function show(data) {
    if (data?.live !== true) return offline();
    let name = String(data.platform || '').trim().toLowerCase();
    if (name === 'twitter') name = 'x';
    const url = https(data.url);
    if (!url || !Object.hasOwn(platforms, name)) return offline();
    const [label, ...hosts] = platforms[name];
    if (!hosts.some(h => url.hostname === h || url.hostname.endsWith('.' + h))) return offline();
    const key = name + '|' + url.href;
    if (current === key) return;
    const b = ensureBox();
    if (!b) return;
    current = key;
    let embed = '';
    if (name === 'youtube') {
      const id = url.searchParams.get('v') || url.pathname.split('/').filter(Boolean).pop();
      if (/^[\w-]{11}$/.test(id)) embed = 'https://www.youtube.com/embed/' + id + '?autoplay=1&mute=1';
    } else if (name === 'facebook') {
      embed = 'https://www.facebook.com/plugins/video.php?href=' + encodeURIComponent(url.href) + '&show_text=false&autoplay=true&mute=1';
    }
    const bar = document.createElement('div');
    bar.className = 'bar';
    const dot = document.createElement('i');
    dot.className = 'dot';
    bar.append(dot, 'LIVE NOW · Dr. Mustafa Shouman on ' + label);
    let player;
    if (embed) {
      player = document.createElement('div');
      player.className = 'player';
      const f = document.createElement('iframe');
      f.src = embed;
      f.title = 'Dr. Mustafa Shouman live on ' + label;
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      player.append(f);
    } else {
      player = document.createElement('a');
      player.className = 'card';
      player.href = url.href;
      player.target = '_blank';
      player.rel = 'noopener';
      const s = document.createElement('span');
      s.textContent = '▶ Watch live on ' + label;
      player.append('He is on air right now', s);
    }
    b.replaceChildren(bar, player);
    const title = String(data.title || '').trim();
    if (title) {
      const p = document.createElement('p');
      p.className = 'ar';
      p.lang = 'ar';
      p.textContent = title.slice(0, 160);
      b.append(p);
    }
    b.hidden = false;
    const stage = document.getElementById('stage');
    if (stage) stage.hidden = true;
  }
  async function poll() {
    if (document.hidden || pending) return;
    pending = true;
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 10000);
    try {
      const r = await fetch(endpoint, { cache: 'no-store', signal: c.signal });
      if (!r.ok) throw new Error('live status unavailable');
      const d = await r.json();
      show(Array.isArray(d) ? d[0] : d);
      lastOK = Date.now();
    } catch {
      if (Date.now() - lastOK >= 90000) offline();
    } finally {
      clearTimeout(t);
      pending = false;
    }
  }
  const start = () => { poll(); setInterval(poll, 30000); document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
