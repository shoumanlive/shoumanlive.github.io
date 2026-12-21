// TV interview presentation only. Existing interviews.json collection and update mechanism unchanged.
(() => {
  'use strict';
  const box = document.getElementById('interviews');
  if (!box) return;
  const list = box.querySelector('.iv-list');
  if (!list) return;
  const day = new Intl.DateTimeFormat('ar-JO', {day:'numeric',month:'long',timeZone:'Asia/Amman'});
  function el(tag, cls, text) { const n=document.createElement(tag); if(cls)n.className=cls; if(text)n.textContent=text; return n; }
  // Standing presentation standard: native playback, original source aspect and quality,
  // no duplicate server polling; a removed/private/non-embeddable source gets a concise fallback.
  const players = [];
  function fallback(stage, it) {
    if (!stage.isConnected) return;
    const panel = el('div','iv-fallback');
    panel.append(el('b','','هذا الفيديو غير متاح داخل الموقع'));
    const link = el('a','iv-external','عرض المنشور الأصلي على تلغرام');
    link.href = 'https://t.me/shoumanm/' + encodeURIComponent(it.msg || '');
    link.target = '_blank'; link.rel = 'noopener noreferrer'; panel.append(link);
    stage.replaceChildren(panel);
  }
  function watchPlayers() {
    if (!window.YT?.Player) return;
    for (const item of players) {
      if (item.bound || !item.frame.isConnected) continue;
      item.bound = true;
      try { new YT.Player(item.frame, {events:{onError:()=>{if(item.frame.isConnected&&item.stage.contains(item.frame))fallback(item.stage,item.it)}}}); }
      catch { item.bound = false; }
    }
  }
  let ytApiRequested=false;
  function setupYT() {
    if (!players.length) return;
    if (window.YT?.Player) { watchPlayers(); return; }
    if(ytApiRequested)return;ytApiRequested=true;
    const old = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof old === 'function') old();
      watchPlayers();
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const script = document.createElement('script'); script.src='https://www.youtube.com/iframe_api'; script.async=true;document.head.append(script);
    }
  }
  fetch('./interviews.json', {cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{
    const items=Array.isArray(d?.items)?d.items.slice(0,8):[];items.forEach(it=>{if(it&&it.title)it.title=String(it.title).replace(/للدكتور\s+(?=مصطفى)/g,'ل').replace(/الدكتور\s+(?=مصطفى)/g,'').replace(/د\.\s*(?=مصطفى)/g,'')});
    if(!items.length)return;
    for(const [index,it] of items.entries()){
      const yt=typeof it.yt==='string'&&/^[\w-]{11}$/.test(it.yt)?it.yt:'';
      const source=yt?'https://www.youtube.com/watch?v='+encodeURIComponent(yt):'https://t.me/shoumanm/'+encodeURIComponent(it.msg);
      const a=el('article','iv iv-player'+(index===0?' iv-featured':''));
      const th=el('div','iv-thumb');
      if(yt){
        const restore=()=>{
          const b=el('button','sl-video-preview');b.type='button';b.setAttribute('aria-label','تشغيل '+(it.title||'لقاء مصطفى شومان'));
          const img=el('img');img.alt='';img.loading='lazy';img.decoding='async';img.src='https://i.ytimg.com/vi/'+yt+'/hqdefault.jpg';img.onerror=()=>img.remove();
          b.append(img,el('span','sl-preview-play','▶'),el('span','sl-preview-text','شاهد اللقاء'));
          b.onclick=()=>{
            const f=el('iframe','iv-native');f.title=it.title||'لقاء مصطفى شومان';f.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
            f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';
            f.src='https://www.youtube.com/embed/'+encodeURIComponent(yt)+'?autoplay=1&playsinline=1&rel=0&enablejsapi=1&origin='+encodeURIComponent(location.origin);
            if(window.shoumanMountRecorded)window.shoumanMountRecorded(th,restore,f);else th.replaceChildren(f);
            for(let i=players.length-1;i>=0;i--)if(!players[i].frame.isConnected)players.splice(i,1);
            players.push({frame:f,stage:th,it,bound:false});setupYT();
          };
          th.replaceChildren(b);
        };
        restore();
      }else{
        const external=el('a','iv-external','شاهد اللقاء على تلغرام');
        external.href=source;external.target='_blank';external.rel='noopener noreferrer';th.append(external);
      }
      const meta=el('div','iv-meta');
      if(it.show)meta.append(el('span','iv-source',it.show));
      const title=el('h3','',it.title||'لقاء مصطفى شومان');
      const date=el('time','');const dt=new Date(it.at);
      if(Number.isFinite(+dt))date.textContent=day.format(dt);
      const link=el('a','iv-original',yt?'المصدر على يوتيوب':'المصدر على تلغرام');
      link.href=source;link.target='_blank';link.rel='noopener noreferrer';
      meta.append(date,link);a.append(th,title,meta);list.append(a);
    }
    box.hidden=false;
  }).catch(()=>{});
})();
