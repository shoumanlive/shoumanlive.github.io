(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const channel = 'https://t.me/shoumanm';
  const reader = $('#reader'), finder = $('#finder'), input = $('#finder input');
  const topics = [
    ['◉', 'الكل', null],
    [['ps'], 'فلسطين', /فلسطين|غزة|غزّة|القدس|الضفة الغربية|رام الله|نابلس|الاحتلال|خانيونس|المستوطن/],
    [['jo'], 'الأردن', /الأردن|الاردن|أردني|عمّان|إربد|الزرقاء|مادبا|الكرك|العقبة/],
    ['🌍', 'الشرق الأوسط', /الشرق الأوسط|المنطقة|سوري[اة]|السوري|لبنان|بيروت|حزب الله|اليمن|العراق|السعودي|إيران|طهران|تركيا|مصر|البحر الأحمر|هرمز|الخليج|الكويت|الإمارات|قطر|مسقط/],
    [['us'], 'أمريكا', /أمريك|أميرك|واشنطن|الولايات المتحدة|ترامب/],
    [['eu'], 'أوروبا', /أوروب|فرنسا|باريس|بريطان|لندن|روسيا|الروسي|أوكران|ألمانيا|إيطاليا/],
    [['ir'], 'إيران', /إيران|ايران|طهران|الحرس الثوري/],
    [['ru','ua'], 'روسيا وأوكرانيا', /روسيا|روسي[اة]|الروسي|موسكو|بوتين|أوكران|كييف|زيلينسكي/],
    [['news'], 'أخبار الكيان', /الكيان|الاحتلال|نتنياهو|تل أبيب|الكنيست/],
    [['economy'], 'اقتصاد', /اقتصاد|دولار|عملة|سوق النفط|النفط|التجارة|البنك|صندوق النقد|موازنة|ميزانية/],
    ['⚽', 'رياضة', /رياض[ةي]|نادي |منتخب |كرة القدم|البطولة|مباراة|كأس العالم/]
  ];
  const clock = new Intl.DateTimeFormat('en-GB', {hour:'2-digit',minute:'2-digit', timeZone:'Asia/Amman'});
  const date = new Intl.DateTimeFormat('ar-JO', {day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Amman'});
  const key = 'shouman:saved:v1';
  let posts = [], saved = [], topic = 0, start = 0, expanded = false, expandedLimit = 20, videoLimit = 10, stamp = '', savedOnly = false;
  try { saved = normalize(JSON.parse(localStorage.getItem(key) || '[]'),false); } catch { /* Private browsing. */ }

  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function normalize(rows,groupStories=true) {
    const ids = new Set(), texts = new Set(), photos = new Set(), list = [];
    for (const p of (groupStories?(window.shoumanQuality?.group(rows) || rows):rows)) {
      if (!p || typeof p.text !== 'string' || !p.text.trim()) continue;
      const msg = /^\d+$/.test(p.msg) ? String(p.msg) : '';
      const id = msg || String(p.id || p.text);
      const text = p.text.replace(/^\s*«?\s*🚨?\s*(?:عاجل\s*[»|:ـ-]?\s*)?/u, '').trim() || p.text;
      const signature = text.replace(/[\p{P}\s]/gu, '');
      if (texts.has(signature) || ids.has(id)) continue;
      texts.add(signature);
      ids.add(id);
      const supplied = window.shoumanStoryTools?.photo(p) || (p.real !== false && typeof p.photo==='string' && /^https:\/\//i.test(p.photo) ? p.photo : '');
      const photo = supplied && !photos.has(supplied) ? supplied : '';
      if (photo) photos.add(photo);
      list.push({id, msg, text, photo, video: !!(p.video && msg), at: p.at, views: Number(p.views) || 0});
    }
    return list;
  }
  function timestamp(p, full = false) {
    const d = new Date(p.at);
    const t = el('time');
    if (Number.isFinite(+d)) {
      t.dateTime = d.toISOString();
      t.title = date.format(d) + ' · ' + clock.format(d) + ' بتوقيت عمّان';
      t.textContent = full ? t.title : clock.format(d);
    }
    return t;
  }
  function image(p, parent) {
    if (!p.photo) return;
    const img = el('img');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.fetchPriority = 'low';
    img.referrerPolicy = 'no-referrer';
    img.onload = () => { parent.classList.add('has-photo'); parent.closest('.cards article')?.classList.remove('np'); parent.closest('a[data-news-post]')?.classList.remove('np'); };
    img.onerror = () => { if(!img.dataset.retry&&!img.src.includes('/webhook/site-photo?')&&/^\d+$/.test(String(p.msg||''))){img.dataset.retry='1';img.src='https://n8n-150-136-33-164.sslip.io/webhook/site-photo?m='+p.msg;return;} img.remove(); if(parent.classList.contains('reader-source-media')||parent.dataset.hideBroken==='1'){parent.closest('.cards article')?.classList.add('np');parent.closest('a[data-news-post]')?.classList.add('np');parent.remove();} };
    img.src = p.photo;
    parent.append(img);
  }
  // Keep display headlines independent of the complete report.
  const edited = new Map(Object.entries({
    w2096:'مجلس ذي قار يعلن استشهاد القيادي أبو صالح الحلفي',
    w2102:'اغتيال مدير استخبارات الحشد الشعبي في البصرة',
    w2082:'ترامب ينتقد مساعي الديمقراطيين لوقف التمويل العسكري',
    '169306':'القوات الحكومية اليمنية تعلن صد ثلاث هجمات حوثية بجبل صبر',
    w2076:'ارتفاع عدد الشهداء في غزة إلى 10 اليوم',
    w2081:'حزب موريتانيا الحاكم يتبنى تعديل الدستور لبقاء الرئيس',
    '169302':'ملادينوف: نزع سلاح غزة والحكم المدني أساسيان للأمن',
    '169283':'مصدر قضائي: صدور القرار الاتهامي بانفجار مرفأ بيروت',
    '169301':'تقارير أولية عن استهداف سيارة تقل قياديين في العراق',
    '169295':'إصابات فلسطينية بغارة للكيان على مخيم النصيرات',
    w1864:'آيزنكوت يستبعد رئيس الموساد من وفد لقاء ترامب',
    '169278':'الكيان يبدأ إنشاء مجمع قضائي في عطروت',
    '169264':'إنقاذ كلب من أنقاض منزل فلسطيني في مسافر يطا',
    '169239':'استشهاد ثلاثة فلسطينيين بقصف منشأة للأونروا في غزة',
    '169236':'مجلس النواب يوافق على المادة السادسة من معدل الضمان',
    '169235':'إي بي سي نيوز: إيران استخدمت الأشعة تحت الحمراء لإسقاط مقاتلة أمريكية',
    w1640:'استمرار توقف الرحلات في مطارات نجران وجازان وشرورة'
  }));
  function title(p) {
    const manual = edited.get(String(p.msg || p.id || ''));
    if (manual) return manual;
    const lines = String(p.text || '').replace(/^[«»\s\u200e\u200f\u061c🚨🔴🔵▪️]+/u,'').replace(/^(?:عاجل|متابعة)\s*[»|:ـ-]*\s*/u,'').split(/\n+/).map(x=>x.replace(/^[\s▪️•]+/u,'').trim()).filter(Boolean);
    const first = lines[0]?.replace(/^[\u200e\u200f\u061c]+/u,'') || 'خبر جديد';
    // A speaker-only first line is not a headline: keep the attributed news.
    let h = /[:：]\s*$/.test(first) && lines[1] ? first + ' ' + lines[1] : first;
    h = h.split(/(?<=[.!؟])\s+/u)[0].replace(/[.…\s]+$/u,'').trim();
    // Prefer a complete source clause over an arbitrary character cut.
    if(h.length>88) {
      const clause=h.split(/،\s*(?:بينما|فيما|وسط|مع أنباء|ما أدى|مما|ليرتفع|حيث|وذلك|وهو ما)/u)[0];
      if(clause.length>=32) h=clause;
    }
    return h || first;
  }
  window.shoumanHeadline = title;
  function tickerTitle(p) {
    return title(p);
  }
  function anchor(p, play = false) {
    const a = el('a');
    const id = String(p.msg || p.id || '');
    a.href = /^(?:w)?\d+$/.test(id) ? '/news/' + id : '/';
    a.dataset.newsPost=id;
    if (play && p.video && p.msg) a.dataset.v = p.msg;
    else a.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      read(p);
    });
    return a;
  }
  // Dec 21, 2026: no photo = no picture box at all (no logo placeholder); the story shows as a clean text tile.
  function thumb(p, holder) {
    const box = el('div', '', 'thumb');
    if(p.video)box.classList.add('video-thumb');
    box.dataset.hideBroken='1';
    const fallback = el('div', '', 'news-media-fallback');
    fallback.append(el('strong', p.video ? 'شاهد الفيديو' : 'شومان لايف'));
    box.append(fallback);
    const media = window.shoumanStoryTools?.matchMedia(p,posts);
    if(media){image({photo:media.url,msg:media.related?'':p.msg},box);if(media.related)box.append(el('span','صورة من تغطية الخبر ذاته','news-media-credit'));}
    else if(p.photo)image(p,box);
    // Dec 21, 2026: a video with no picture used to show an empty dark box; fetch its fresh preview frame from the channel post.
    else if(p.video&&/^\d+$/.test(String(p.msg||'')))image({photo:'https://n8n-150-136-33-164.sslip.io/webhook/site-photo?m='+p.msg,msg:p.msg},box);
    else if(!p.video) return null;
    return box;
  }
  // Refresh only cards whose exact source thumbnail has just arrived; don't reset the ticker or reader.
  window.addEventListener('shouman:source-media',()=>{
    const byId=new Map(posts.map(p=>[String(p.msg||p.id),p]));
    for(const a of document.querySelectorAll('#stories a[data-news-post],.cards a[data-news-post],#lead a[data-news-post],#playlist a[data-news-post],.results a[data-news-post]')){
      const p=byId.get(a.dataset.newsPost);
      const url=p&&window.shoumanSourceMedia?.photo(p);
      if(!url||a.querySelector('.thumb img'))continue;
      const box=a.querySelector('.thumb');
      if(box) image({photo:url,msg:p.msg},box);
      else {const t=thumb(p,a);if(t)a.prepend(t);}
    }
  });
  function row(p, play) {
    const a = anchor(p, false), info = el('div');
    info.append(el('b', title(p)), timestamp(p));
    const t = thumb(p, a);
    if (t) a.append(t); else a.classList.add('np');
    if(p.video) a.classList.add('video-news-row');
    a.append(info);
    return a;
  }
  function headlineTone(p) {
    if (window.shoumanQuality?.breaking?.(p)) return ['breaking','عاجل'];
    const head = title(p);
    for (const text of [head, p.text]) {
      if (topics[1][2].test(text)) return ['ps','فلسطين'];
      if (topics[2][2].test(text)) return ['jo','الأردن'];
      if (topics[3][2].test(text)) return ['region','الشرق الأوسط'];
      if (topics[4][2].test(text) || topics[5][2].test(text)) return ['world','العالم'];
    }
    return ['world','أخبار'];
  }
  function cards(s, entries, append=false) {
    const fragment = document.createDocumentFragment();
    for (const p of entries) {
      const card = el('article', '', p.video ? 'movie' : '');
      const a = anchor(p, false);
      const t = thumb(p, card);
      if (t) a.append(t); else card.classList.add('np');
      const [tone,label] = headlineTone(p);
      card.dataset.tone = tone; // Colours used only while the card has no picture.
      const tag = el('span', label, 'hc-tag');
      a.append(tag, el('h3', title(p)), timestamp(p));
      card.append(a);
      // Dec 21, 2026: one-tap WhatsApp share on every story card.
      const link = /^\d+$/.test(p.msg || '') ? 'https://shoumanlive.com/news/' + p.msg : (/^w\d+$/.test(String(p.id || '')) ? 'https://shoumanlive.com/news/' + p.id : '');
      if (link) {
        const sh = document.createElement('a');
        sh.className = 'qs';
        sh.href = 'https://wa.me/?text=' + encodeURIComponent(title(p) + '\n' + link);
        sh.target = '_blank';
        sh.rel = 'noopener noreferrer';
        sh.title = 'شارك على واتساب';
        sh.setAttribute('aria-label', 'شارك الخبر على واتساب');
        sh.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.8-1.1-4.5-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8 0-1.4.7-2 1-2.3.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.2 1.4 2.5 1.6.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.6-.1l2 1c.3.1.5.2.5.3.1.1.1.6-.1 1.2z"/></svg>';
        card.append(sh);
      }
      fragment.append(card);
    }
    if (!entries.length) fragment.append(el('p', 'لا توجد أخبار في هذا القسم حالياً.'));
    if(append) $(s).append(fragment); else $(s).replaceChildren(fragment);
  }

  function read(p) {
    if(reader.open)window.shoumanHistory?.remember(reader.scrollTop);
    window.shoumanHistory?.record(p);
    const body = $('#reader .body');
    body.replaceChildren(el('h2',title(p)),timestamp(p,true));
    const media = window.shoumanStoryTools?.matchMedia(p,posts);
    if (media || p.photo) {
      const figure = el('figure', '', 'reader-source-media');
      image({photo:media?.url || p.photo},figure);
      if(media?.related)figure.append(el('figcaption','صورة من تغطية الخبر ذاته'));
      body.append(figure);
    }
    const id=String(p.msg||p.id||'');
    if (/^(?:w)?\d+$/.test(id)) {
      const full=el('a','فتح صفحة الخبر','reader-permalink');
      full.href='/news/'+id;
      body.append(full);
    }
    const detail = p.text; // Preserve the entire original report, including attribution.
    if (detail) body.append(el('p', detail));
    const save = el('button', '', 'save');
    const chosen = () => saved.some(item => item.id === p.id);
    function label() {
      save.textContent = chosen() ? 'إزالة من المحفوظات' : 'حفظ الخبر';
      save.setAttribute('aria-pressed', String(chosen()));
    }
    label();
    save.onclick = () => {
      saved = chosen() ? saved.filter(item => item.id !== p.id) : [p, ...saved].slice(0,150);
      try { localStorage.setItem(key, JSON.stringify(saved)); } catch { /* Keep in memory. */ }
      label();
      if (finder.open) results();
    };
    body.append(save);
    if (p.msg) {
      if(!p.video&&!media&&!p.photo&&/^\d+$/.test(String(p.msg))){
        const show=el('button','عرض المنشور الأصلي داخل الموقع','save');
        show.type='button';
        show.onclick=()=>{
          const box=el('div','','reader-original-post');
          const widget=document.createElement('script');widget.async=true;
          widget.src='https://telegram.org/js/telegram-widget.js?22';
          widget.dataset.telegramPost='shoumanm/'+p.msg;
          widget.dataset.width='100%';widget.dataset.userpic='false';
          widget.dataset.dark=document.documentElement.classList.contains('x-light')?'0':'1';
          widget.onerror=()=>{box.textContent='تعذر تحميل المنشور. يمكنك فتح رابط المصدر الأصلي أدناه.'};
          show.replaceWith(box);box.append(widget);
        };
        body.append(show);
      }
      const a = el('a', p.video ? 'شاهد الفيديو' : 'عرض على تلغرام ↖');
      if (p.video) a.dataset.v = p.msg;
      a.href = channel + '/' + p.msg;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      body.append(a);
    }
    try { window.shoumanAfterRead?.(p, body); } catch { /* extras are optional */ }
    if(!reader.open)reader.showModal();
    reader.scrollTop = 0;
  }
  window.shoumanRead = read;
  const fold = s => s.trim().toLowerCase().replace(/[أإآ]/g,'ا').replace(/[\u064b-\u065fـ]/g, '');
  let resultLimit=24, searchTimer;
  function results() {
    const q = fold(input.value);
    const found = (savedOnly ? saved : posts).filter(p => fold(p.text).includes(q));
    const box = $('#finder .results');
    box.replaceChildren(...found.slice(0,resultLimit).map(p => row(p, false)));
    if(found.length>resultLimit){const moreResults=el('button','عرض المزيد من النتائج','more-results');moreResults.type='button';moreResults.onclick=()=>{resultLimit+=24;results()};box.append(moreResults)}
    if (!found.length) box.append(el('p', savedOnly && !saved.length ? 'لا توجد أخبار محفوظة بعد.' : 'لا توجد نتائج.'));
  }
  input.oninput = ()=>{clearTimeout(searchTimer);resultLimit=24;searchTimer=setTimeout(results,120)};
  for (const action of document.querySelectorAll('[data-action]')) action.onclick = () => {
    savedOnly = action.dataset.action === 'saved';
    $('#finder h2').textContent = savedOnly ? 'الأخبار المحفوظة' : 'البحث في الأخبار';
    input.value = '';
    resultLimit=24;clearTimeout(searchTimer);
    results();
    finder.showModal();
    finder.scrollTop = 0;
    input.focus();
  };
  for (const d of [reader, finder]) {
    d.querySelector('.close').onclick = () => d.close();
    d.onclick = e => { if (e.target === d) d.close(); };
  }

  function makeTicker() {
    const windowEl = $('#headlines'), toggle = $('#ticker-toggle');
    const older = $('#older'), newer = $('#newer');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const optInKey = 'shouman:ticker:motion';
    let entries = [], track, strip, animation, offsets = [], pixelsPerMs = 0;
    let index = 0, still = false, paused = false, keyboard = false;
    let manual = typeof windowEl.animate !== 'function', lastX = null;
    try {
      if (still && localStorage.getItem(optInKey) === 'play') still = false;
    } catch { /* Storage is optional. */ }

    // Use frame timestamps if native animation is unavailable or stalls.
    function frameMotion(node, width, speed) {
      let frame = null, previous = null, time = 0;
      function paint() {
        node.style.transform = 'translate3d(' + ((time * speed) % width) + 'px,0,0)';
      }
      function advance(now) {
        if (previous != null) time += Math.min(80,Math.max(0,now - previous));
        previous = now;
        paint();
        frame = requestAnimationFrame(advance);
      }
      function pause() {
        if (frame != null) cancelAnimationFrame(frame);
        previous = frame = null;
      }
      return {
        get currentTime() { return time; },
        set currentTime(value) { time = value; paint(); },
        play() { if (frame == null) frame = requestAnimationFrame(advance); },
        pause,
        cancel() { pause(); node.style.transform = ''; }
      };
    }

    function headline(p) {
      const a = anchor(p);
      a.textContent = tickerTitle(p);
      return a;
    }
    function buttons() {
      const stopped = still || paused || keyboard;
      toggle.hidden = !entries.length;
      toggle.classList.toggle('paused', stopped);
      toggle.title = stopped ? 'تشغيل شريط الأخبار' : 'إيقاف شريط الأخبار مؤقتًا';
      toggle.setAttribute('aria-label',toggle.title);
      older.disabled = newer.disabled = entries.length < 2;
      lastX = null;
      if (animation) {
        if (stopped || document.hidden) animation.pause();
        else animation.play();
      }
    }
    function position() {
      if (!animation) return {index, fraction:0};
      const length = offsets[offsets.length - 1];
      const x = (animation.currentTime * pixelsPerMs) % length;
      const i = Math.max(0, offsets.findIndex(edge => edge > x) - 1);
      return {index:i, fraction:(x - offsets[i]) / (offsets[i+1] - offsets[i])};
    }
    function seek(i, fraction = 0) {
      index = (i + entries.length) % entries.length;
      if (still) {
        const items = [headline(entries[index])];
        if (entries.length > 1) items.push(headline(entries[(index+1) % entries.length]));
        windowEl.replaceChildren(...items);
      } else if (animation) {
        const x = offsets[index] + fraction * (offsets[index+1] - offsets[index]);
        animation.currentTime = x / pixelsPerMs;
      }
    }
    function measure() {
      if (!strip) return;
      const box = strip.getBoundingClientRect();
      if (!box.width) return;
      const here = position();
      // Fractional widths keep the loop seamless at non-integer browser zoom.
      offsets = [...strip.children].map(a => box.right - a.getBoundingClientRect().right);
      offsets.push(box.width);
      animation?.cancel();
      const repeats = Math.ceil(windowEl.clientWidth / box.width) + 1;
      while (track.childElementCount > repeats) track.lastChild.remove();
      while (track.childElementCount < repeats) {
        const copy = el('div', '', 'crawl-strip');
        copy.setAttribute('aria-hidden','true');
        for (const p of entries) {
          const a = headline(p);
          a.tabIndex = -1;
          copy.append(a);
        }
        track.append(copy);
      }
      // Arabic headlines enter from the left, with the first word on the right.
      const font = parseFloat(getComputedStyle(windowEl).fontSize);
      pixelsPerMs = Math.min(96, font * (windowEl.clientWidth < 400 ? 4.15 : 4.6)) / 1000;
      if (!manual) {
        try {
          animation = track.animate([{transform:'translate3d(0,0,0)'},{transform:'translate3d(' + box.width + 'px,0,0)'}],
            {duration:box.width / pixelsPerMs,iterations:Infinity,easing:'linear'});
          if (!animation) manual = true;
        } catch { manual = true; }
      }
      if (manual) animation = frameMotion(track,box.width,pixelsPerMs);
      seek(here.index,here.fraction);
      buttons();
    }
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    if (!resize) window.addEventListener('resize',measure);
    function renderTicker() {
      resize?.disconnect();
      animation?.cancel();
      animation = strip = track = null;
      keyboard = false;
      windowEl.classList.toggle('moving',!still);
      if (!entries.length) return;
      if (still) {
        seek(index);
      } else {
        track = el('div', '', 'crawl-track');
        strip = el('div', '', 'crawl-strip');
        strip.append(...entries.map(headline));
        track.append(strip);
        windowEl.replaceChildren(track);
        measure();
        resize?.observe(windowEl);
        resize?.observe(strip);
      }
      buttons();
    }
    function skip(by) {
      if (entries.length) seek(position().index + by);
    }
    // Sample actual position. A browser can report "running" while nothing moves.
    setInterval(() => {
      if (manual || !animation || document.hidden || paused || keyboard) return;
      const bounds = windowEl.getBoundingClientRect();
      if (!bounds.width || bounds.bottom < 0 || bounds.top > innerHeight) { lastX = null; return; }
      const x = strip.getBoundingClientRect().right - bounds.right;
      if (lastX != null && Math.abs(x - lastX) < 0.5) {
        manual = true;
        animation.cancel();
        animation = frameMotion(track,offsets[offsets.length - 1],pixelsPerMs);
        animation.currentTime = Math.max(0,x) / pixelsPerMs;
        buttons();
      } else lastX = x;
    }, 900);
    older.onclick = () => skip(1);
    newer.onclick = () => skip(-1);
    let resumeOnClick = false;
    toggle.onpointerdown = () => { resumeOnClick = keyboard; };
    toggle.onclick = () => {
      if (reduced.matches) {
        try {
          if (still || paused || resumeOnClick) localStorage.setItem(optInKey,'play');
          else localStorage.removeItem(optInKey);
        } catch { /* Keep the choice for this page only. */ }
      }
      if (still) { still = false; renderTicker(); }
      else { paused = !paused && !resumeOnClick; keyboard = false; buttons(); }
      resumeOnClick = false;
    };
    // Only an explicit Tab holds a headline. Closing a dialog restores focus too.
    let tabbing = false;
    document.addEventListener('keydown',e => {
      tabbing = e.key === 'Tab' && !reader.open;
      if (tabbing) setTimeout(() => { tabbing = false; },0);
    },true);
    windowEl.addEventListener('focusin',e => {
      if (!tabbing || !strip?.contains(e.target)) return;
      tabbing = false;
      keyboard = true;
      buttons();
      seek([...strip.children].indexOf(e.target));
    });
    function releaseHeadline() {
      if (keyboard) { keyboard = false; buttons(); }
    }
    windowEl.addEventListener('focusout',releaseHeadline);
    reader.addEventListener('close',releaseHeadline);
    document.addEventListener('visibilitychange',buttons);
    window.addEventListener('pageshow',buttons);
    reduced.addEventListener?.('change',() => {
      index = position().index;
      still = false;
      try { localStorage.removeItem(optInKey); } catch { /* Storage is optional. */ }
      paused = false;
      renderTicker();
    });
    return () => {
      // The red «عاجل» label is only for stories that really are breaking; otherwise this is the latest-news strip.
      const hot = posts.filter(p => window.shoumanQuality?.breaking?.(p)).slice(0,12);
      const urgent = hot.length > 1, next = urgent ? hot : posts.slice(0,12);
      const label = document.querySelector('.ticker strong')?.lastChild;
      if (label && label.nodeType === 3) label.data = urgent ? 'عاجل' : 'الآن';
      if (entries.length === next.length && next.every((p,i) =>
        p.id === entries[i].id && p.text === entries[i].text && p.photo === entries[i].photo)) return;
      // Keep the current headline in place when newer posts arrive.
      const here = position(), current = entries[here.index];
      const keep = current ? next.findIndex(p => p.id === current.id && title(p) === title(current)) : -1;
      entries = next;
      index = Math.max(0,keep);
      renderTicker();
      if (!still && keep >= 0) seek(index,here.fraction);
    };
  }
  const headlines = makeTicker();

  const filtered = i => i ? posts.filter(p => {
    if(i===1||i===2)return window.shoumanQuality?.mentions(p,i===1?'ps':'jo') ?? topics[i][2].test(p.text);
    return topics[i][2].test(p.text);
  }) : posts;
  const more = el('button', 'عرض المزيد من الأخبار');
  const less = el('button','عرض أقل'); less.hidden=true; less.type='button';
  const videoMore = el('button','عرض المزيد من الفيديوهات'); videoMore.type='button'; videoMore.hidden=true;
  $('#more-videos').append(videoMore);
  function videoCards(append=false){ const videos=posts.filter(p=>p.video); const existing=append?$('#video .cards').querySelectorAll('article').length:0; cards('#video .cards',videos.slice(existing,videoLimit),append); videoMore.hidden=videoLimit>=videos.length; }
  videoMore.onclick=()=>{videoLimit+=10;videoCards(true)};
  $('#more-news').append(more,less);
  function carousel(direction = 0) {
    const list = filtered(topic);
    const pages = Math.max(1,Math.ceil(list.length / 5));
    start = ((start/5 + direction + pages) % pages) * 5;
    cards('#stories', expanded ? list.slice(0,expandedLimit) : list.slice(start,start+5));
    $('#stories').classList.toggle('expanded', expanded);
    $('#stories').scrollLeft = 0;
    more.hidden = expanded ? expandedLimit>=list.length : list.length<=5;
    less.hidden = !expanded;
    for (const b of document.querySelectorAll('.rail button')) b.disabled = list.length <= 5 || expanded;
    document.querySelectorAll('#topics button').forEach((b,i) => {
      b.classList.toggle('active', topic === i);
      b.setAttribute('aria-pressed', String(topic === i));
    });
  }
  $('.next').onclick = () => carousel(1);
  $('.prev').onclick = () => carousel(-1);
  more.onclick = () => {
    if(!expanded){ expanded=true; expandedLimit=20; start=0; carousel(); }
    else { const list=filtered(topic), previous=expandedLimit; expandedLimit+=20; cards('#stories',list.slice(previous,expandedLimit),true); more.hidden=expandedLimit>=list.length; }
  };
  less.onclick=()=>{expanded=false;expandedLimit=20;start=0;carousel();$('#latest').scrollIntoView()};
  topics.forEach(([icon, label],i) => {
    const b = el('button');
    const badge = el('i');
    badge.setAttribute('aria-hidden','true');
    if (Array.isArray(icon)) {
      for (const name of icon) {
        const img = el('img');
        img.alt = '';
        img.width = img.height = 28;
        img.src = './assets/topics/' + name + '.svg';
        if (/^[a-z]{2}$/.test(name)) img.className = 'flag';
        badge.append(img);
      }
    } else badge.textContent = icon;
    b.append(badge,label);
    b.onclick = () => { topic = i; start = 0; expanded = false; expandedLimit=20; carousel(); };
    $('#topics').append(b);
  });
  const menu = $('#sections');
  const nav = $('#main-nav');
  function setMenu(show) {
    nav.classList.toggle('expanded', show);
    menu.setAttribute('aria-expanded', String(show));
    menu.setAttribute('aria-label', show ? 'إغلاق القائمة' : 'كل الأقسام');
  }
  menu.onclick = () => setMenu(!nav.classList.contains('expanded'));
  document.addEventListener('click', e => {
    if (nav.classList.contains('expanded') && !menu.contains(e.target)) setMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('expanded')) {
      setMenu(false);
      menu.focus();
    }
  });
  function activeNav() {
    for (const a of document.querySelectorAll('nav a')) a.classList.toggle('active',a.hash === (location.hash || '#top'));
  }
  window.addEventListener('hashchange',activeNav);
  activeNav();

  function render(data) {
    if (!Array.isArray(data?.posts) || (stamp && data.updatedAt <= stamp)) return;
    const news = normalize(data.posts);
    if (!news.length) return;
    posts = news;
    stamp = data.updatedAt || '';
    window.shoumanPosts = posts;
    const videos = posts.filter(p => p.video);
    window.updateReplay?.(videos[0]);
    const leads = posts.filter(p => !p.video);
    $('#lead').replaceChildren(...leads.slice(0,3).map(p => row(p,false)));
    const playlist = videos.slice(0,5).map(p => row(p,true));
    $('#playlist').replaceChildren(...(playlist.length ? playlist : [el('p','تابع الفيديوهات على قناة شومان لايف')]));
    if (!videos.length) $('.allvideos').href = channel;
    else $('.allvideos').href = '#video';
    headlines();
    carousel();
    videoCards();
    cards('#popular .cards', posts.filter(p => p.views > 0).sort((a,b) => b.views-a.views).slice(0,5));
    ['palestine','jordan','region'].forEach((s,i) => cards('#'+s+' .cards', filtered(i+1).slice(0,5)));
    if (finder.open) results();
    window.dispatchEvent(new Event('shouman:posts'));
  }
  // Dec 21, 2026: live feed. posts.json is rebuilt every 10 minutes; the server's live feed carries the stories the
  // channel posted since, so new stories show on the site within a minute or two of hitting Telegram.
  const LIVE = 'https://n8n-150-136-33-164.sslip.io/webhook/site-news';
  let refreshBusy=false,lastBase=null,pendingData=null;
  async function getJson(url, wait=5500) {
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),wait);
    try { const r=await fetch(url,{cache:'no-store',signal:controller.signal});if(!r.ok)return null;const data=await r.json();if(r.headers.get('X-Shouman-Cached')==='1'&&data&&typeof data==='object')data._cached=true;return data; }
    catch{return null} finally{clearTimeout(timer)}
  }
  function canRender(){return !document.hidden&&(!posts.length||!(scrollY>20||topic||expanded||start||$('dialog[open]')))}
  function flush(){if(pendingData&&canRender()){const d=pendingData;pendingData=null;render(d)}}
  function mergeFeeds(base, live) {
    const a = Array.isArray(base?.posts) ? base.posts : [];
    const b = Array.isArray(live?.posts) ? live.posts : [];
    if (!b.length) return base;
    const have = new Set(a.map(p => String(p.msg || '')).filter(Boolean));
    // Only stories newer than the newest one already on the site: older ones are the 10-minute rebuild's job
    // (it also drops posts deleted from the channel, which the live feed can't know about).
    const newestBase = a.reduce((m, p) => Math.max(m, Date.parse(p.at) || 0), 0);
    const fresh = b.filter(p => p && p.msg && !have.has(String(p.msg)) && (Date.parse(p.at) || 0) > newestBase);
    if (!fresh.length) return base || {posts: a, updatedAt: live.updatedAt};
    const all = fresh.concat(a).sort((x, y) => (Date.parse(y.at) || 0) - (Date.parse(x.at) || 0));
    const newest = fresh.reduce((m, p) => p.at > m ? p.at : m, base?.updatedAt || '');
    return {posts: all.slice(0, 160), updatedAt: newest > (base?.updatedAt || '') ? newest : (base?.updatedAt || newest)};
  }
  function editionStatus(stale){const note=$('#edition-status');if(!note)return;note.hidden=!stale;note.textContent=stale?(posts.length?'تعذر تحديث الأخبار الآن — تُعرض آخر نسخة متاحة.':'الاتصال غير متاح الآن — حاول مجدداً.'):'';}
  async function refresh() {
    if(document.hidden||refreshBusy)return;
    refreshBusy=true;
    try{
      const basePromise=getJson('./posts.json').then(base=>{if(Array.isArray(base?.posts)&&base.posts.length){lastBase=base;if(!posts.length)render(base)}return base});
      const [base,live]=await Promise.all([basePromise,canRender()?getJson(LIVE,4000):Promise.resolve(null)]);
      const data=mergeFeeds(base||lastBase,live);
      editionStatus(!navigator.onLine||((!base||base._cached)&&!live));
      // Never replace a complete working edition with a small partial live feed.
      if(data&&Array.isArray(data.posts)&&data.posts.length&&(!posts.length||data.updatedAt>stamp)){
        pendingData=data;flush();
      }
      if(!posts.length&&!$('#headlines').children.length){
        const a=el('a','تعذر تحديث الأخبار مؤقتًا — تابع تلغرام ↖');a.href=channel;$('#headlines').replaceChildren(a);
      }
    }finally{refreshBusy=false}
  }
  let scrollTimer;
  addEventListener('scroll',()=>{clearTimeout(scrollTimer);scrollTimer=setTimeout(flush,150)},{passive:true});
  for(const dialog of [reader,finder])dialog.addEventListener('close',flush);
  document.addEventListener('visibilitychange',flush);
  try { const seed=JSON.parse($('#seed').content.textContent);if(Array.isArray(seed?.posts)&&seed.posts.length){lastBase=seed;render(seed)} } catch { /* Fetch if this build has no embedded edition. */ }
  refresh();
  setInterval(refresh,90000);
  document.addEventListener('visibilitychange',refresh);
  addEventListener('offline',()=>editionStatus(true));
  addEventListener('online',refresh);
})();
