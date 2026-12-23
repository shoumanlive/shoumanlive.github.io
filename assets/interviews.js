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
  // A real source thumbnail only. When absent, keep a compact watch button.
  function poster(button,url){
    if(!url||button.querySelector('img'))return;
    const img=el('img');img.alt='';img.loading='lazy';img.decoding='async';img.referrerPolicy='no-referrer';
    img.onload=()=>{if(img.naturalWidth<300){img.remove();return;}button.classList.add('has-poster');};
    img.onerror=()=>{img.remove();button.classList.remove('has-poster');};
    button.prepend(img);img.src=url;
  }
  function exactPoster(button,it){const update=()=>{if(button.isConnected)poster(button,window.shoumanSourceMedia?.photo(it)||'');};
    poster(button,window.shoumanSourceMedia?.photo(it)||'');
    window.addEventListener('shouman:source-media',update,{once:true});
  }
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
          b.append(el('span','sl-preview-play'),el('span','sl-preview-text','شاهد اللقاء'));
          if(yt==='zFE5HR_W2-E')exactPoster(b,it);else poster(b,'https://i.ytimg.com/vi/'+yt+'/hqdefault.jpg');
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
        const msg=String(it.msg||'');
        if(!/^\d+$/.test(msg)){fallback(th,it);}
        else{
          let timer;
          const restore=()=>{
            clearTimeout(timer);
            th.style.removeProperty('aspect-ratio');th.style.removeProperty('overflow');th.style.removeProperty('display');
            const b=el('button','sl-video-preview');b.type='button';
            b.setAttribute('aria-label','تشغيل '+(it.title||'لقاء مصطفى شومان'));
            b.append(el('span','sl-preview-play'),el('span','sl-preview-text','شاهد اللقاء'));exactPoster(b,it);
            b.onclick=()=>{
              // Use the official public-channel post widget, loaded only on demand.
              // Its player and content are served by Telegram, not our server.
              const panel=el('div','iv-telegram-widget');
              panel.style.cssText='width:100%;min-width:0;max-width:100%;';
              const status=el('p','','جارٍ تحميل اللقاء…');
              status.style.cssText='padding:12px;text-align:center;';
              panel.append(status);
              if(window.shoumanMountRecorded)window.shoumanMountRecorded(th,restore,panel);else th.replaceChildren(panel);
              th.style.aspectRatio='auto';th.style.overflow='visible';th.style.display='block';
              const script=document.createElement('script');script.async=true;
              script.src='https://telegram.org/js/telegram-widget.js?22';
              script.dataset.telegramPost='shoumanm/'+msg;
              script.dataset.width='100%';script.dataset.userpic='false';
              script.dataset.dark=document.documentElement.classList.contains('x-light')?'0':'1';
              const unavailable=()=>{
                if(!panel.isConnected)return;
                th.style.removeProperty('aspect-ratio');th.style.removeProperty('overflow');th.style.removeProperty('display');
                fallback(th,it);
              };
              script.onerror=unavailable;
              const observer=new MutationObserver(()=>{
                if(panel.querySelector('iframe')){status.remove();observer.disconnect();clearTimeout(timer);}
              });
              observer.observe(panel,{childList:true,subtree:true});
              timer=setTimeout(()=>{observer.disconnect();if(!panel.querySelector('iframe'))unavailable();},12000);
              panel.append(script);
            };
            th.replaceChildren(b);
          };
          restore();
        }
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
