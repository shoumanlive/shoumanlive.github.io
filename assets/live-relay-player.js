/* Optional public HLS relay playback for Shouman Live.
 * This never fetches TikTok directly and never interrupts the existing live button.
 * A validated relay_hls_url in the site-live status must be supplied by our server.
 */
(() => {
  'use strict';
  const CDN = 'https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js';
  let hls = null, scriptPromise = null, timer = null, generation = 0;
  let stage = null, glow = null, undo = null;
  let activeVideo = null, activeResize = null, clearFloating = null;
  let again = null, watch = null, guard = null, audience = 0, chip = null;
  const FEW = 50; // A small number is never shown.
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // The page opens around the live video, then closes back to exactly what it was.
  function slide(el, from, to, done) {
    if (undo) { undo(); undo = null; }
    if (calm() || (Math.abs(from - to) < 2 && !field && !el.closest('.sl-closing'))) { done(); return; }
    el.style.height = from + 'px';
    void el.offsetHeight;
    el.classList.add('sl-fit-move');
    el.style.height = to + 'px';
    const end = () => { clearTimeout(wait); undo = null; el.classList.remove('sl-fit-move'); done(); };
    const wait = setTimeout(end, 700);
    undo = () => { clearTimeout(wait); el.classList.remove('sl-fit-move'); };
  }
  // ---- News cards that gather around the live, then settle back. ----
  let field = null;
  const sides = () => (window.innerWidth >= 1001 ? 2 : window.innerWidth >= 740 ? 1 : 0);

  function stories(limit) {
    const seen = new Set(), list = [];
    for (const card of document.querySelectorAll('.cards article')) {
      const title = card.querySelector('h3'), source = card.querySelector('h3 button, a[data-news-post], a[href]');
      const text = title && title.textContent.trim().replace(/^Breaking:\s*/i, '');
      if (!text || !source || seen.has(text)) continue;
      seen.add(text);
      const img = card.querySelector('.thumb img, img');
      const time = card.querySelector('time');
      const stamp = time && new Date(time.dateTime);
      list.push({ text, source, photo: img && (img.currentSrc || img.src),
        time: stamp && !isNaN(stamp) ? stamp.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman' }) : '' });
      if (list.length >= limit) break;
    }
    return list;
  }
  function tile(story, index, side) {
    const link = story.source.href;
    const el = document.createElement(link ? 'a' : 'button');
    if (link) el.href = link; else el.type = 'button';
    el.className = 'sl-tile' + (story.photo ? ' has-photo' : '');
    el.style.setProperty('--i', index);
    el.style.setProperty('--from', side ? '-1' : '1');
    if (story.photo) {
      const img = document.createElement('img');
      img.alt = ''; img.referrerPolicy = 'no-referrer'; img.src = story.photo;
      img.onerror = () => { img.remove(); el.classList.remove('has-photo'); };
      el.append(img);
    }
    const title = document.createElement('b');
    title.dir = 'auto';
    title.textContent = story.text;
    el.append(title);
    if (story.time) { const t = document.createElement('time'); t.textContent = story.time; el.append(t); }
    // Open the story exactly the way the original card does.
    el.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || (link && !story.source.isConnected)) return;
      event.preventDefault();
      story.source.click();
    });
    return el;
  }
  function geometry(hero, ratio) {
    const total = hero.clientWidth, gap = parseFloat(getComputedStyle(hero).columnGap) || 16;
    const room = Math.max(420, Math.min(820, window.innerHeight - 150));
    const count = sides();
    let height = room, live = Math.round((height - 28) / ratio) + 34;
    const most = Math.round(count === 2 ? total * .46 : total * .58);
    if (live > most) { live = most; height = Math.round((live - 34) * ratio) + 28; }
    const rest = total - live - gap * count;
    return { height, columns: count === 2 ? [Math.floor(rest / 2), live, Math.ceil(rest / 2)] : [live, rest], count, rest: rest / count };
  }
  function gather(hero, count, width) {
    const wide = width >= 390, each = wide ? 6 : 5;
    const list = stories(each * count);
    if (list.length < each * count) return null;
    return Array.from({ length: count }, (_, side) => {
      const box = document.createElement('aside');
      box.className = 'sl-around sl-around-' + (side ? 'b' : 'a') + (wide ? ' is-wide' : '');
      box.setAttribute('aria-label', document.documentElement.lang === 'en' ? 'Latest news' : 'آخر الأخبار');
      for (let i = 0; i < each; i++) box.append(tile(list[i * count + side], i, side));
      return box;
    });
  }
  const px = list => list.map(n => n + 'px').join(' ');

  function openAround(el, video, move) {
    const hero = el.closest('.hero');
    const ratio = video.videoHeight / video.videoWidth;
    if (!hero || !sides() || ratio < 1) return null;
    const plan = geometry(hero, ratio);
    if (!field) {
      const now = getComputedStyle(hero).gridTemplateColumns.split(' ').map(parseFloat);
      const boxes = gather(hero, plan.count, plan.rest);
      if (!boxes) return null;
      const start = plan.count === 2
        ? (now.length === 3 ? now : [0, now[0], now[1] || 0])
        : (now.length === 2 && el.id === 'stage' ? now : [hero.clientWidth - 40, 24]);
      field = { hero, boxes, start, count: plan.count };
      hero.append(...boxes);
      hero.classList.add('sl-open', 'sl-open-' + plan.count);
      if (move && !calm()) {
        hero.style.gridTemplateColumns = px(start);
        void hero.offsetWidth;
        hero.classList.add('sl-open-move');
        const mine = field;
        setTimeout(() => { if (field === mine) hero.classList.remove('sl-open-move'); }, 750);
      }
    } else if (field.count !== plan.count) {
      closeAround(true);
      return openAround(el, video, false);
    }
    hero.style.gridTemplateColumns = px(plan.columns);
    return plan.height;
  }
  function closeAround(now) {
    if (!field) return;
    const { hero, boxes, start } = field;
    field = null;
    const done = () => {
      boxes.forEach(box => box.remove());
      if (field && field.hero === hero) return;
      hero.classList.remove('sl-open', 'sl-open-1', 'sl-open-2', 'sl-open-move', 'sl-closing');
      hero.style.removeProperty('grid-template-columns');
      if (!hero.getAttribute('style')) hero.removeAttribute('style');
    };
    if (now || calm()) { done(); return; }
    hero.classList.add('sl-open-move', 'sl-closing');
    hero.style.gridTemplateColumns = px(start);
    return done;
  }

  function wanted(el, video) {
    const ratio = video.videoHeight / video.videoWidth;
    const room = Math.max(320, window.innerHeight - (window.innerWidth <= 800 ? 120 : 150));
    return Math.round(Math.min(el.clientWidth * ratio, room));
  }
  function fit(el, video, move) {
    if (!video.videoWidth || !video.videoHeight) return;
    const from = el.getBoundingClientRect().height;
    stage = el;
    const around = openAround(el, video, move);
    if (around === null) closeAround(true);
    el.classList.add('sl-fit');
    el.style.setProperty('--sl-ratio', video.videoWidth + ' / ' + video.videoHeight);
    const to = around === null ? wanted(el, video) : around;
    if (move) slide(el, from, to, () => { el.style.height = to + 'px'; });
    else el.style.height = to + 'px';
  }
  function release() {
    if (glow !== null) { clearInterval(glow); glow = null; }
    const el = stage;
    if (!el) return;
    stage = null;
    if (undo) { undo(); undo = null; }
    const from = el.getBoundingClientRect().height;
    const hero = field && field.hero;
    const plain = () => {
      el.classList.remove('sl-fit');
      el.style.removeProperty('height');
      el.style.removeProperty('--sl-ratio');
      if (!el.getAttribute('style')) el.removeAttribute('style');
    };
    // Measure the page as it normally is, then travel back to it.
    const columns = hero && hero.style.gridTemplateColumns, classes = hero && hero.className;
    if (hero) { hero.className = classes.replace(/\bsl-open\S*/g, '').trim(); hero.style.removeProperty('grid-template-columns'); }
    plain();
    const to = el.getBoundingClientRect().height;
    if (hero) {
      const natural = getComputedStyle(hero).gridTemplateColumns.split(' ').map(parseFloat);
      if (field.count === 2) field.start = natural.length === 3 ? natural : [0, natural[0], natural[1] || 0];
      hero.className = classes; hero.style.gridTemplateColumns = columns;
      void hero.offsetWidth;
    }
    el.classList.add('sl-fit');
    const settle = closeAround(false);
    slide(el, from, to, () => { plain(); if (settle) settle(); });
  }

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
    for (const id of [timer, again]) if (id !== null) clearTimeout(id);
    for (const id of [watch, guard]) if (id !== null) clearInterval(id);
    timer = again = watch = guard = null;
    chip = null;
    if (activeResize) {
      window.removeEventListener('resize', activeResize);
      activeResize = null;
    }
    if (clearFloating) { clearFloating(); clearFloating = null; }
    const oldVideo = activeVideo;
    activeVideo = null;
    // Stop both native HLS and hls.js playback before the caller removes
    // the player from the DOM. Detachment alone does not stop native media.
    if (oldVideo) {
      if (oldVideo.webkitPresentationMode === 'picture-in-picture') {
        try { oldVideo.webkitSetPresentationMode('inline'); } catch { /* Already closing. */ }
      }
      if (document.pictureInPictureElement === oldVideo && document.exitPictureInPicture) {
        document.exitPictureInPicture().catch(() => {});
      }
      oldVideo.autoplay = false;
      oldVideo.muted = true;
      oldVideo.pause();
    }
    if (hls) { hls.destroy(); hls = null; }
    if (oldVideo) {
      oldVideo.removeAttribute('src');
      if (oldVideo.srcObject) oldVideo.srcObject = null;
      oldVideo.load();
    }
    release();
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

  // Optional number supplied by our server; ignored when missing or small.
  function viewers(value) {
    const count = Number(value);
    audience = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
    if (!chip) return;
    chip.hidden = audience < FEW;
    const total = audience.toLocaleString('en-US');
    chip.textContent = document.documentElement.lang === 'en' ? total + ' watching' : total + ' يشاهدون الآن';
  }

  function mount(container, rawUrl, onFailure) {
    const url = normalize(rawUrl);
    if (!container || !url) return false;
    clear();
    const own = generation;
    const video = document.createElement('video');
    activeVideo = video;
    video.className = 'sl-relay-video';
    video.controls = false; // Live only: no timeline, so nothing to rewind or replay.
    // Keep native Picture-in-Picture available where the browser supports it.
    video.disablePictureInPicture = false;
    video.disableRemotePlayback = true;
    video.setAttribute('controlslist', 'nodownload noremoteplayback noplaybackrate');
    video.addEventListener('contextmenu', event => event.preventDefault());
    video.autoplay = true;
    video.muted = true; // Browser autoplay policy; viewers can unmute.
    video.playsInline = true;
    video.setAttribute('playsinline', '');
    video.setAttribute('aria-label', 'Mustafa Shouman live video');
    const light = document.createElement('canvas');
    light.className = 'sl-relay-glow';
    light.width = 18; light.height = 32;
    light.setAttribute('aria-hidden', 'true');
    const arabic = document.documentElement.lang !== 'en';
    const sound = document.createElement('button');
    sound.type = 'button';
    sound.className = 'sl-relay-sound';
    sound.textContent = arabic ? 'اضغط لتشغيل الصوت' : 'Tap for sound';
    sound.hidden = true;
    sound.onclick = event => {
      event.stopPropagation();
      video.muted = false;
      if (!video.volume) video.volume = 1;
      tryPlay();
    };
    const ICON = {
      off: 'M4 9v6h4l5 4V5L8 9H4zm12 .5 5 5m0-5-5 5',
      on: 'M4 9v6h4l5 4V5L8 9H4zm12 0a4 4 0 0 1 0 6m2.5-8.5a8 8 0 0 1 0 11',
      full: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
      play: 'M8 5v14l11-7z',
      pip: 'M3 4h18v16H3z M12 11h7v7h-7z',
      back: 'M4 11V4h7 M4 4l9 9m7 0v7h-7',
      close: 'M6 6l12 12M18 6L6 18'
    };
    const control = (name, label, run) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.setAttribute('aria-label', label);
      el.title = label;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      line.setAttribute('d', ICON[name]);
      svg.append(line);
      el.append(svg);
      el.onclick = event => { event.stopPropagation(); run(); };
      el.draw = key => line.setAttribute('d', ICON[key]);
      return el;
    };
    const mute = control('off', arabic ? 'الصوت' : 'Sound', () => { video.muted = !video.muted; tryPlay(); });
    const full = control('full', arabic ? 'ملء الشاشة' : 'Full screen', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (container.requestFullscreen) container.requestFullscreen().catch(() => {});
      else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
    });
    const pip = control('pip', arabic ? 'صورة داخل صورة' : 'Picture in picture', () => {
      try {
        if (document.pictureInPictureElement === video && document.exitPictureInPicture) {
          document.exitPictureInPicture().catch(() => {});
        } else if (document.pictureInPictureEnabled && video.requestPictureInPicture) {
          video.requestPictureInPicture().catch(() => {});
        } else if (video.webkitSupportsPresentationMode?.('picture-in-picture')) {
          video.webkitSetPresentationMode(video.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture');
        }
      } catch { /* Browser does not allow PiP for this stream. */ }
    });
    pip.hidden = true;
    pip.className = full.className = 'sl-inline-only';
    const bar = document.createElement('span');
    bar.className = 'sl-relay-bar';
    const restore = control('back', arabic ? 'العودة لشاشة البث' : 'Return to live screen', () => {
      dismissed = true;
      updateFloating();
      box?.scrollIntoView({ block: 'center', behavior: calm() ? 'instant' : 'smooth' });
    });
    const dismiss = control('close', arabic ? 'إغلاق النافذة العائمة' : 'Close floating player', () => {
      dismissed = true;
      updateFloating();
      video.pause();
    });
    restore.className = dismiss.className = 'sl-float-only';
    bar.append(mute, pip, full, restore, dismiss);
    // Only seen if the phone blocks autoplay or pauses the video itself.
    const start = control('play', arabic ? 'شاهد البث' : 'Watch live', () => { toLive(); tryPlay(); });
    start.className = 'sl-relay-start';
    start.hidden = true;
    // Coming back from a pause always lands on what he is saying now.
    const toLive = () => {
      const end = video.seekable.length ? video.seekable.end(video.seekable.length - 1) : 0;
      const target = hls && hls.liveSyncPosition ? hls.liveSyncPosition : end - 4;
      if (target > video.currentTime + 6) video.currentTime = target;
    };
    video.addEventListener('pause', () => { if (own === generation) start.hidden = false; });
    video.addEventListener('play', () => {
      if (own !== generation) return;
      start.hidden = true; toLive();
    });
    const note = document.createElement('span');
    note.className = 'sl-relay-note';
    note.setAttribute('role', 'status');
    note.textContent = arabic ? 'جارٍ إعادة الاتصال…' : 'Reconnecting…';
    note.hidden = true;
    chip = document.createElement('span');
    chip.className = 'sl-relay-viewers';
    const box = container.parentElement;
    let watchable = false, dismissed = false;
    // Float the existing player; never detach or create a second video.
    // Keeping the media node in place preserves the connection and audio.
    const updateFloating = () => {
      if (own !== generation || !box || !watchable) return;
      const rect = box.getBoundingClientRect();
      if (rect.bottom > 0 && rect.top < window.innerHeight) dismissed = false;
      const nativeMode = !!document.fullscreenElement || !!video.webkitDisplayingFullscreen ||
        document.pictureInPictureElement === video || video.webkitPresentationMode === 'picture-in-picture';
      const floating = rect.bottom <= 0 && !dismissed && !nativeMode;
      if (floating) {
        // Sit above the phone menu and the breaking-news bar, never on top of them.
        let floor = window.innerHeight;
        for (const el of document.querySelectorAll('.sl-bb.on, .app-dock')) {
          const edge = el.getBoundingClientRect();
          if (edge.height && edge.bottom >= floor - 160 && edge.top > window.innerHeight / 2) floor = Math.min(floor, edge.top);
        }
        container.style.setProperty('--sl-floor', Math.max(0, Math.round(window.innerHeight - floor)) + 'px');
        if (video.videoWidth) container.style.setProperty('--sl-ratio', video.videoWidth + ' / ' + video.videoHeight);
        container.classList.add('sl-floating');
      } else container.classList.remove('sl-floating');
    };
    const presentationChanged = () => updateFloating();
    window.addEventListener('scroll', updateFloating, { passive: true });
    video.addEventListener('enterpictureinpicture', presentationChanged);
    video.addEventListener('leavepictureinpicture', presentationChanged);
    video.addEventListener('webkitpresentationmodechanged', presentationChanged);
    document.addEventListener('fullscreenchange', presentationChanged);
    clearFloating = () => {
      window.removeEventListener('scroll', updateFloating);
      document.removeEventListener('fullscreenchange', presentationChanged);
      container.classList.remove('sl-floating');
    };
    container.replaceChildren(light, video, sound, note, chip, bar, start);
    viewers(audience);

    const shape = () => { if (own === generation && box) fit(box, video, true); };
    video.addEventListener('loadedmetadata', shape);
    video.addEventListener('resize', shape); // He turned the phone.
    video.addEventListener('volumechange', () => { sound.hidden = !video.muted; mute.draw(video.muted ? 'off' : 'on'); });
    let width = window.innerWidth;
    const reflow = () => {
      if (own !== generation) { window.removeEventListener('resize', reflow); return; }
      if (window.innerWidth === width && matchMedia('(pointer: coarse)').matches) return;
      width = window.innerWidth;
      if (stage) fit(stage, video, false);
      updateFloating();
    };
    activeResize = reflow;
    window.addEventListener('resize', reflow);

    let lastGood = 0, lastTime = -1, still = 0, attach = () => {};
    const fail = () => {
      if (own !== generation) return;
      clear();
      if (typeof onFailure === 'function') onFailure();
      // He may come back: look quietly, and reopen the player when he does.
      watch = setInterval(async () => {
        if (document.hidden) return;
        const mine = generation;
        try {
          const response = await fetch(url, { cache: 'no-store' });
          if (response.ok && (await response.text()).startsWith('#EXTM3U') && mine === generation) {
            clearInterval(watch); watch = null;
            window.dispatchEvent(new Event('sl-relay-back'));
          }
        } catch { /* Still away. */ }
      }, 15000);
    };
    // A dropped signal: keep the last picture and reconnect before giving up.
    const hiccup = () => {
      if (own !== generation || again !== null) return;
      if (!lastGood) { if (timer === null) fail(); else again = setTimeout(() => { again = null; attach(); }, 3000); return; }
      if (Date.now() - lastGood > 60000) { fail(); return; }
      note.hidden = false;
      again = setTimeout(() => { again = null; if (own === generation) attach(); }, 4000);
    };
    const tryPlay = () => {
      if (own !== generation || activeVideo !== video) return;
      video.play().catch(() => { if (own === generation && video.paused) start.hidden = false; });
    };
    video.addEventListener('error', hiccup);
    video.addEventListener('timeupdate', () => {
      if (own !== generation || video.currentTime === lastTime) return;
      lastTime = video.currentTime; lastGood = Date.now(); still = 0; note.hidden = true;
    });
    guard = setInterval(() => {
      updateFloating();
      if (document.hidden || video.paused || !lastGood) { still = 0; return; }
      still += 1;
      if (still >= 5) { still = 0; hiccup(); }
    }, 2000);
    video.addEventListener('playing', () => {
      if (own === generation && timer !== null) {
        clearTimeout(timer); timer = null;
      }
      if (own !== generation) return;
      container.classList.add('sl-on');
      watchable = true;
      if (!lastGood) lastGood = Date.now();
      pip.hidden = !(document.pictureInPictureEnabled && video.requestPictureInPicture) &&
        !video.webkitSupportsPresentationMode?.('picture-in-picture');
      updateFloating();
      sound.hidden = !video.muted;
      if (glow === null) {
        const pen = light.getContext('2d');
        const paint = () => {
          if (document.hidden) return;
          try { pen.drawImage(video, 0, 0, light.width, light.height); } catch { /* Plain dark stage. */ }
        };
        paint();
        glow = setInterval(paint, 1000);
      }
    });
    timer = setTimeout(() => {
      timer = null;
      if (own !== generation) return;
      // A decoded frame without playback is not an active live stream.
      // Preserve the manual start button if browser autoplay was denied.
      if (!lastGood && (video.readyState < 2 || !video.paused)) fail();
      else if (!lastGood) start.hidden = false;
    }, 15000);

    // Safari plays it natively; elsewhere hls.js stays closer to live.
    const safari = /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent);
    const native = video.canPlayType('application/vnd.apple.mpegurl');
    if (native && (safari || !(window.MediaSource || window.ManagedMediaSource))) {
      attach = () => { video.src = url; video.load(); tryPlay(); };
      attach();
      return true;
    }
    loadHls().then(Hls => {
      if (own !== generation) return;
      if (!Hls.isSupported()) { fail(); return; }
      attach = () => {
        if (hls) hls.destroy();
        hls = new Hls({
          liveSyncDurationCount: 2,
          liveMaxLatencyDurationCount: 6,
          maxLiveSyncPlaybackRate: 1.08
        });
        hls.on(Hls.Events.ERROR, (_event, data) => { if (data && data.fatal) hiccup(); });
        hls.on(Hls.Events.MANIFEST_PARSED, tryPlay);
        hls.loadSource(url);
        hls.attachMedia(video);
      };
      attach();
    }).catch(fail);
    return true;
  }

  window.ShoumanLiveRelay = Object.freeze({ normalize, mount, clear, viewers });
})();
