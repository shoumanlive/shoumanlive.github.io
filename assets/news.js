(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const channel = 'https://t.me/shoumanm';
  const reader = $('#reader'), finder = $('#finder'), input = $('#finder input');
  const topics = [
    ['◉', 'الكل', null],
    ['🇵🇸', 'فلسطين', /فلسطين|غزة|غزّة|القدس|الضفة الغربية|رام الله|نابلس|الاحتلال|خانيونس|المستوطن/],
    ['🇯🇴', 'الأردن', /الأردن|الاردن|أردني|عمّان|إربد|الزرقاء|مادبا|الكرك|العقبة/],
    ['🌍', 'الشرق الأوسط', /الشرق الأوسط|المنطقة|سوري[اة]|السوري|لبنان|بيروت|حزب الله|اليمن|العراق|السعودي|إيران|طهران|تركيا|مصر|البحر الأحمر|هرمز|الخليج|الكويت|الإمارات|قطر|مسقط/],
    ['🇺🇸', 'أمريكا', /أمريك|أميرك|واشنطن|الولايات المتحدة|ترامب/],
    ['🇪🇺', 'أوروبا', /أوروب|فرنسا|باريس|بريطان|لندن|روسيا|الروسي|أوكران|ألمانيا|إيطاليا/],
    ['🇮🇷', 'إيران', /إيران|ايران|طهران|الحرس الثوري/],
    ['🌐', 'روسيا وأوكرانيا', /روسيا|روسي[اة]|الروسي|موسكو|بوتين|أوكران|كييف|زيلينسكي/],
    ['◎', 'أخبار الكيان', /الكيان|الاحتلال|نتنياهو|تل أبيب|الكنيست/],
    ['◫', 'اقتصاد', /اقتصاد|دولار|عملة|سوق النفط|النفط|التجارة|البنك|صندوق النقد|موازنة|ميزانية/],
    ['⚽', 'رياضة', /رياض[ةي]|نادي |منتخب |كرة القدم|البطولة|مباراة|كأس العالم/]
  ];
  const clock = new Intl.DateTimeFormat('en-GB', {hour:'2-digit',minute:'2-digit', timeZone:'Asia/Amman'});
  const date = new Intl.DateTimeFormat('ar-JO', {day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Amman'});
  const key = 'shouman:saved:v1';
  let posts = [], saved = [], tick = 0, topic = 0, start = 0, expanded = false, stamp = '', savedOnly = false;
  try { saved = normalize(JSON.parse(localStorage.getItem(key) || '[]')); } catch { /* Private browsing. */ }

  function el(tag, text, cls) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  }
  function normalize(rows) {
    const ids = new Set(), texts = new Set(), photos = new Set(), list = [];
    for (const p of rows) {
      if (!p || typeof p.text !== 'string' || !p.text.trim()) continue;
      const msg = /^\d+$/.test(p.msg) ? String(p.msg) : '';
      const id = msg || String(p.id || p.text);
      const text = p.text.replace(/^\s*«?\s*🚨?\s*(?:عاجل\s*[»|:ـ-]?\s*)?/u, '').trim() || p.text;
      const signature = text.replace(/[\p{P}\s]/gu, '');
      if (texts.has(signature) || ids.has(id)) continue;
      texts.add(signature);
      ids.add(id);
      const photo = p.real !== false && typeof p.photo === 'string' && /^https:\/\//i.test(p.photo) && !photos.has(p.photo) ? p.photo : '';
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
    img.referrerPolicy = 'no-referrer';
    img.onload = () => parent.classList.add('has-photo');
    img.onerror = () => img.remove();
    img.src = p.photo;
    parent.append(img);
  }
  function title(p) {
    const text = p.text.split(/[\n.]/)[0].trim() || p.text;
    return text.length > 135 ? text.slice(0,135).replace(/\s+\S*$/, '') + '…' : text;
  }
  function anchor(p, play = false) {
    const a = el('a');
    a.href = p.msg ? channel + '/' + p.msg : channel;
    if (play && p.video) a.dataset.v = p.msg;
    else a.addEventListener('click', e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      read(p);
    });
    return a;
  }
  function thumb(p) {
    const box = el('div', '', 'thumb');
    image(p, box);
    return box;
  }
  function row(p, play) {
    const a = anchor(p, play), info = el('div');
    info.append(el('b', title(p)), timestamp(p));
    a.append(thumb(p), info);
    return a;
  }
  function cards(s, entries) {
    const fragment = document.createDocumentFragment();
    for (const p of entries) {
      const card = el('article', '', p.video ? 'movie' : '');
      const a = anchor(p, true);
      a.append(thumb(p), el('h3', title(p)), timestamp(p));
      card.append(a);
      fragment.append(card);
    }
    if (!entries.length) fragment.append(el('p', 'لا توجد أخبار في هذا القسم حالياً.'));
    $(s).replaceChildren(fragment);
  }

  function read(p) {
    const body = $('#reader .body');
    body.replaceChildren(el('h2',title(p)),timestamp(p,true));
    if (p.photo) image(p, body);
    const detail = p.text.startsWith(title(p)) ? p.text.slice(title(p).length).replace(/^[.\s]+/, '') : p.text;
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
      const a = el('a', p.video ? 'شاهد الفيديو' : 'عرض على تلغرام ↖');
      if (p.video) a.dataset.v = p.msg;
      a.href = channel + '/' + p.msg;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      body.append(a);
    }
    reader.showModal();
    reader.scrollTop = 0;
  }
  const fold = s => s.trim().toLowerCase().replace(/[أإآ]/g,'ا').replace(/[\u064b-\u065fـ]/g, '');
  function results() {
    const q = fold(input.value);
    const found = (savedOnly ? saved : posts).filter(p => fold(p.text).includes(q));
    const box = $('#finder .results');
    box.replaceChildren(...found.map(p => row(p, false)));
    if (!found.length) box.append(el('p', savedOnly && !saved.length ? 'لا توجد أخبار محفوظة بعد.' : 'لا توجد نتائج.'));
  }
  input.oninput = results;
  for (const action of document.querySelectorAll('[data-action]')) action.onclick = () => {
    savedOnly = action.dataset.action === 'saved';
    $('#finder h2').textContent = savedOnly ? 'الأخبار المحفوظة' : 'البحث في الأخبار';
    input.value = '';
    results();
    finder.showModal();
    finder.scrollTop = 0;
    input.focus();
  };
  for (const d of [reader, finder]) {
    d.querySelector('.close').onclick = () => d.close();
    d.onclick = e => { if (e.target === d) d.close(); };
  }

  function headlines(step) {
    if (!posts.length) return;
    const limit = Math.min(12,posts.length);
    tick = (tick + step + limit) % limit;
    const items = [];
    for (let i=0; i<Math.min(limit,2); i++) {
      const p = posts[(tick + i) % limit], a = anchor(p);
      a.textContent = title(p);
      items.push(a);
    }
    $('#headlines').replaceChildren(...items);
  }
  $('#older').onclick = () => headlines(1);
  $('#newer').onclick = () => headlines(-1);
  setInterval(() => {
    if (!document.hidden && !$('.ticker').matches(':hover,:focus-within') && !matchMedia('(prefers-reduced-motion: reduce)').matches) headlines(1);
  }, 9000);

  const filtered = i => i ? posts.filter(p => topics[i][2].test(p.text)) : posts;
  const more = el('button', 'عرض المزيد من الأخبار');
  $('#more-news').append(more);
  function carousel(direction = 0) {
    const list = filtered(topic);
    const pages = Math.max(1,Math.ceil(list.length / 5));
    start = ((start/5 + direction + pages) % pages) * 5;
    cards('#stories', expanded ? list : list.slice(start,start+5));
    $('#stories').classList.toggle('expanded', expanded);
    $('#stories').scrollLeft = 0;
    more.hidden = list.length <= 5;
    more.textContent = expanded ? 'عرض أقل' : 'عرض المزيد من الأخبار';
    for (const b of document.querySelectorAll('.rail button')) b.disabled = list.length <= 5 || expanded;
    document.querySelectorAll('#topics button').forEach((b,i) => {
      b.classList.toggle('active', topic === i);
      b.setAttribute('aria-pressed', String(topic === i));
    });
  }
  $('.next').onclick = () => carousel(1);
  $('.prev').onclick = () => carousel(-1);
  more.onclick = () => {
    expanded = !expanded;
    start = 0;
    carousel();
    if (!expanded) $('#latest').scrollIntoView();
  };
  topics.forEach(([icon, label],i) => {
    const b = el('button');
    b.append(el('i',icon),label);
    b.onclick = () => { topic = i; start = 0; expanded = false; carousel(); };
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
    const videos = posts.filter(p => p.video);
    window.updateReplay?.(videos[0]);
    const leads = posts.filter(p => !p.video);
    $('#lead').replaceChildren(...leads.slice(0,3).map(p => row(p,false)));
    const playlist = videos.slice(0,5).map(p => row(p,true));
    $('#playlist').replaceChildren(...(playlist.length ? playlist : [el('p','تابع الفيديوهات على قناة شومان لايف')]));
    if (!videos.length) $('.allvideos').href = channel;
    else $('.allvideos').href = '#video';
    headlines(0);
    carousel();
    cards('#video .cards', videos);
    cards('#popular .cards', posts.filter(p => p.views > 0).sort((a,b) => b.views-a.views).slice(0,5));
    ['palestine','jordan','region'].forEach((s,i) => cards('#'+s+' .cards', filtered(i+1).slice(0,5)));
    if (finder.open) results();
  }
  async function refresh() {
    if (document.hidden || (posts.length && (scrollY > 20 || topic || expanded || start || $('dialog[open]')))) return;
    try {
      const r = await fetch('./posts.json', {cache:'no-store'});
      if (!r.ok) throw new Error('Feed unavailable');
      render(await r.json());
    } catch { /* Keep the last good edition. */ }
    if (!posts.length) {
      const a = el('a', 'تابع آخر الأخبار على تلغرام ↖');
      a.href = channel;
      $('#headlines').replaceChildren(a);
    }
  }
  try { render(JSON.parse($('#seed').content.textContent)); } catch { /* Fetch if this build has no embedded edition. */ }
  refresh();
  setInterval(refresh,180000);
  document.addEventListener('visibilitychange',refresh);
})();
