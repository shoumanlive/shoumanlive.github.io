// TV interview presentation only. Existing interviews.json collection and update mechanism unchanged.
(() => {
  'use strict';
  const box = document.getElementById('interviews');
  if (!box) return;
  const list = box.querySelector('.iv-list');
  if (!list) return;
  const day = new Intl.DateTimeFormat('ar-JO', {day:'numeric',month:'long',timeZone:'Asia/Amman'});
  function el(tag, cls, text) { const n=document.createElement(tag); if(cls)n.className=cls; if(text)n.textContent=text; return n; }
  fetch('./interviews.json', {cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{
    const items=Array.isArray(d?.items)?d.items.slice(0,8):[];
    if(!items.length)return;
    for(const [index,it] of items.entries()){
      const yt=typeof it.yt==='string'&&/^[\w-]{11}$/.test(it.yt)?it.yt:'';
      const source=yt?'https://www.youtube.com/watch?v='+encodeURIComponent(yt):'https://t.me/shoumanm/'+encodeURIComponent(it.msg);
      const a=el('article','iv iv-player'+(index===0?' iv-featured':''));
      const th=el('div','iv-thumb');
      if(yt){
        const f=el('iframe','iv-native');
        f.title=it.title||'لقاء الدكتور مصطفى شومان';f.loading='lazy';f.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
        f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';
        f.src='https://www.youtube.com/embed/'+encodeURIComponent(yt)+'?playsinline=1&rel=0';
        th.append(f);
      }else{
        const external=el('a','iv-external','شاهد اللقاء على تلغرام');
        external.href=source;external.target='_blank';external.rel='noopener noreferrer';th.append(external);
      }
      const meta=el('div','iv-meta');
      if(it.show)meta.append(el('span','iv-source',it.show));
      const title=el('h3','',it.title||'لقاء الدكتور مصطفى شومان');
      const date=el('time','');const dt=new Date(it.at);
      if(Number.isFinite(+dt))date.textContent=day.format(dt);
      const link=el('a','iv-original',yt?'المصدر على يوتيوب':'المصدر على تلغرام');
      link.href=source;link.target='_blank';link.rel='noopener noreferrer';
      meta.append(date,link);a.append(th,title,meta);list.append(a);
    }
    box.hidden=false;
  }).catch(()=>{});
})();
