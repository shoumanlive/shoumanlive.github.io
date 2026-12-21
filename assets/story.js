// Dec 20, 2026: "latest news" list on story pages, read from the same feed as the front page.
(async () => {
  // Shared reader controls: generated article HTML remains untouched.
  const premium = document.createElement('script');
  premium.src = '/assets/premium-reader.js?v=1';
  document.head.append(premium);
  const box = document.getElementById('more');
  if (!box) return;
  const here = location.pathname.split('/').pop().replace(/\.html$/, '');
  try {
    const d = await (await fetch('/posts.json', { cache: 'no-store' })).json();
    const candidates = (d.posts || []).map(p => Object.assign({}, p, { key: /^\d+$/.test(p.msg || '') ? p.msg : (/^w\d+$/.test(String(p.id || '')) ? String(p.id) : '') })).filter(p => p.key && p.key !== here);
    const tokens=s=>new Set(String(s||'').normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/[\u064b-\u065fـ]/g,'').match(/[\p{L}\p{N}]{4,}/gu)||[]);
    const own=tokens(document.querySelector('article h1')?.textContent);
    const related=candidates.map(p=>({p,score:[...tokens(String(p.text||'').split('\n')[0])].filter(t=>own.has(t)).length})).filter(x=>x.score>=3).sort((a,b)=>b.score-a.score).map(x=>x.p);
    const list=(related.length>=2?related:candidates).slice(0,8);
    if(related.length>=2){const label=document.querySelector('aside h2');if(label)label.textContent='أخبار ذات صلة';}
    const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Amman' });
    for (const p of list) {
      const a = document.createElement('a');
      a.href = '/news/' + p.key;
      if (p.real !== false && /^https:\/\//.test(p.photo || '')) {
        const img = document.createElement('img');
        img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer'; img.src = p.photo;
        img.onerror = () => img.remove();
        a.append(img);
      }
      const t = document.createElement('div');
      const b = document.createElement('b');
      b.textContent = String(p.text || '').split('\n')[0].replace(/^[«\s]*(🚨|⚡)?\s*(عاجل\s*)?[»|:ـ-]*\s*/u, '').slice(0, 120);
      const s = document.createElement('small');
      const d0 = new Date(p.at);
      s.textContent = Number.isFinite(+d0) ? clock.format(d0) + ' بتوقيت عمّان' : '';
      t.append(b, s);
      a.append(t);
      box.append(a);
    }
  } catch { /* the page works without it */ }
})();
