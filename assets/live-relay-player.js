/* Optional public HLS relay playback for Shouman Live.
 * This never fetches TikTok directly and never interrupts the existing live button.
 * A validated relay_hls_url in the site-live status must be supplied by our server.
 */
(() => {
  'use strict';
  const CDN = 'https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js';
  let hls = null, scriptPromise = null, timer = null, generation = 0;

  function normalize(value) {
    if (typeof value !== 'string') return null;
    try {
      const url = new URL(value);
      const host = url.hostname.toLowerCase();
      const allowed = host === 'shoumanlive.com' ||
        host.endsWith('.shoumanlive.com') ||
        host === 'n8n-150-136-33-164.sslip.io';
      if (url.protocol !== 'https:' || !allowed || url.username || url.password ||
          url.port || !/\.m3u8$/i.test(url.pathname)) return null;
      return url.href;
    } catch { return null; }
  }

  function clear() {
    generation += 1;
    if (timer !== null) { clearTimeout(timer); timer = null; }
    if (hls) { hls.destroy(); hls = null; }
  }

  function loadHls() {
    if (window.Hls) return Promise.resolve(window.Hls);
    if (!scriptPromise) scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = CDN;
      script.async = true;
      script.onload = () => window.Hls ? resolve(window.Hls) : reject(new Error('HLS library unavailable'));
      script.onerror = () => reject(new Error('HLS library failed to load'));
      document.head.append(script);
    }).catch(error => { scriptPromise = null; throw error; });
    return scriptPromise;
  }

  function mount(container, rawUrl, onFailure) {
    const url = normalize(rawUrl);
    if (!container || !url) return false;
    clear();
    const own = generation;
    const video = document.createElement('video');
    video.className = 'sl-relay-video';
    video.controls = true;
    video.autoplay = true;
    video.muted = true; // Browser autoplay policy; viewers can unmute.
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('aria-label', 'Mustafa Shouman live video');
    container.replaceChildren(video);

    const fail = () => {
      if (own !== generation) return;
      clear();
      if (typeof onFailure === 'function') onFailure();
    };
    const tryPlay = () => video.play().catch(() => { /* Use visible play controls. */ });
    video.addEventListener('error', fail, { once: true });
    video.addEventListener('playing', () => {
      if (own === generation && timer !== null) {
        clearTimeout(timer); timer = null;
      }
    });
    timer = setTimeout(() => {
      if (own === generation && video.readyState < 2) fail();
    }, 15000);

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = url;
      tryPlay();
      return true;
    }
    loadHls().then(Hls => {
      if (own !== generation) return;
      if (!Hls.isSupported()) { fail(); return; }
      hls = new Hls({ liveSyncDurationCount: 3 });
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data && data.fatal) fail();
      });
      hls.on(Hls.Events.MANIFEST_PARSED, tryPlay);
      hls.loadSource(url);
      hls.attachMedia(video);
    }).catch(fail);
    return true;
  }

  window.ShoumanLiveRelay = Object.freeze({ normalize, mount, clear });
})();
