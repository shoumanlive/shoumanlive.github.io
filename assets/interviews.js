// Dec 21, 2026: «لقاءات مصطفى» — Mustafa's TV interviews (Mekameleen etc.), kept up to date by the server from
// the channel's own posts (interviews.json). Hidden until there is something to show.
(() => {
  'use strict';
  const box = document.getElementById('interviews');
  if (!box) return;
  const list = box.querySelector('.iv-list');
  const day = new Intl.DateTimeFormat('ar-JO', {day: 'numeric', month: 'long', timeZone: 'Asia/Amman'});
  fetch('./interviews.json', {cache: 'no-store'}).then(r => r.ok ? r.json() : null).then(d => {
    const items = Array.isArray(d?.items) ? d.items.slice(0, 8) : [];
    if (!items.length) return;
    for (const it of items) {
      const a = document.createElement('a');
      a.className = 'iv';
      a.href = it.yt ? 'https://www.youtube.com/watch?v=' + encodeURIComponent(it.yt) : 'https://t.me/shoumanm/' + encodeURIComponent(it.msg);
      a.target = '_blank';
      a.rel = 'noopener';
      const th = document.createElement('div');
      th.className = 'iv-thumb';
      if (it.show) { const t = document.createElement('span'); t.className = 'iv-tag'; t.textContent = it.show; th.append(t); }
      if (it.yt) { const img = document.createElement('img'); img.loading = 'lazy'; img.alt = ''; img.referrerPolicy = 'no-referrer'; img.src = 'https://i.ytimg.com/vi/' + encodeURIComponent(it.yt) + '/mqdefault.jpg'; img.onerror = () => img.remove(); img.onload = () => { if (img.naturalWidth <= 120) img.remove(); }; th.append(img); } // YouTube's grey 120px picture = video gone
      const b = document.createElement('b');
      b.textContent = it.title;
      const t = document.createElement('time');
      const dt = new Date(it.at);
      if (Number.isFinite(+dt)) t.textContent = day.format(dt);
      a.append(th, b, t);
      list.append(a);
    }
    box.hidden = false;
  }).catch(() => {});
})();
