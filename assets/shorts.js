// Shorts: a swipe feed on /shorts/ and /en/shorts/, and a small row on the two home pages. Clips are listed in /assets/shorts/list.json.
(()=>{
const en=document.documentElement.lang==='en',feed=document.getElementById('sh-feed');
const name=en?'Shorts':'مشاهد',page=en?'/en/shorts/':'/shorts/';
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e};
const load=()=>fetch('/assets/shorts/list.json',{cache:'no-store'}).then(r=>r.ok?r.json():[]).catch(()=>[]);
const src=(c,x)=>'/assets/shorts/'+encodeURIComponent(c.id)+x;
if(feed){
 let sound=false;const seen=new Set();
 const vids=()=>feed.querySelectorAll('video');
 const io=new IntersectionObserver(es=>es.forEach(e=>{const v=e.target;v.parentNode.classList.toggle('on',e.intersectionRatio>.6);if(e.intersectionRatio>.6){v.muted=!sound;v.play().catch(()=>{v.muted=true;v.play().catch(()=>{})})}else v.pause()}),{root:feed,threshold:[0,.6,1]});
 const btn=document.getElementById('sh-sound');
 // Browsers start clips muted, so the first tap anywhere on a clip turns the sound on.
 const hint=el('button','',en?'🔊 Tap for sound':'🔊 اضغط لتشغيل الصوت');
 hint.style.cssText='position:fixed;z-index:3;top:132px;left:50%;transform:translateX(-50%);width:auto;height:auto;padding:10px 20px;border-radius:999px;font:800 16px Tajawal,system-ui,sans-serif;background:#c8102e;white-space:nowrap';
 document.body.append(hint);
 const setSound=on=>{sound=on;vids().forEach(v=>{v.muted=!on;v.volume=1});btn.textContent=on?'🔊':'🔇';hint.style.display=on?'none':''};
 btn.onclick=()=>setSound(!sound);hint.onclick=()=>{setSound(true);vids().forEach(v=>{if(v.parentNode.classList.contains('on'))v.play().catch(()=>{})})};
 // Headline in short stacked pills that wipe in one by one, the last one white.
 const title=text=>{const h=el('h2','sh-title'),lines=[''],max=en?26:24;
  text.split(' ').forEach(w=>{const i=lines.length-1;if(lines[i]&&(lines[i]+' '+w).length>max)lines.push(w);else lines[i]+=(lines[i]?' ':'')+w});
  lines.forEach((t,i)=>{const p=el('span',i&&i===lines.length-1?'w':'',t);p.style.animationDelay=(.25+i*.35)+'s';h.append(p,' ')});return h};
 const slide=c=>{
  const s=el('section','sh-slide');s.id=c.id;
  const bg=el('div','sh-bg');bg.style.backgroundImage=`url("${src(c,'.jpg')}")`;
  const v=el('video');v.src=src(c,'.mp4')+'?a=2';v.poster=src(c,'.jpg');v.loop=true;v.muted=true;v.playsInline=true;v.preload='metadata';
  v.onclick=()=>{if(!sound){setSound(true);v.play().catch(()=>{});return}v.paused?v.play():v.pause()};
  const share=el('button','sh-share','↗');share.setAttribute('aria-label',en?'Share':'مشاركة');
  share.onclick=()=>{const url=location.origin+page+'#'+c.id;if(navigator.share)navigator.share({title:en?c.en:c.ar,url}).catch(()=>{});else navigator.clipboard?.writeText(url).then(()=>share.textContent='✓')};
  s.append(bg,v,share,title(en?c.en:c.ar));io.observe(v);return s};
 const run=async first=>{const list=await load(),fresh=list.filter(c=>!seen.has(c.id));fresh.forEach(c=>seen.add(c.id));
  if(first){feed.append(...fresh.map(slide));const h=location.hash&&document.getElementById(location.hash.slice(1));if(h)h.scrollIntoView()}else feed.append(...fresh.map(slide))};
 run(true);setInterval(()=>run(false),60000);
 return;
}
const after=document.querySelector(en?'#watch':'main .hero');if(!after)return;
const css=el('style');css.textContent=`#sh-row{margin:18px 0;min-width:0}#sh-row .h{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}#sh-row h2{margin:0;font-size:20px;border-inline-start:4px solid #d9b56b;padding-inline-start:10px}#sh-row .h a{color:#d9b56b;font-size:14px;text-decoration:none}#sh-row .r{display:flex;gap:10px;overflow-x:auto;scrollbar-width:none;scroll-snap-type:x mandatory}#sh-row .c{flex:0 0 150px;aspect-ratio:9/15;border-radius:14px;overflow:hidden;position:relative;background:#000 center/cover;scroll-snap-align:start}@media(min-width:900px){#sh-row .c{flex-basis:calc(20% - 8px)}}#sh-row .c span{position:absolute;inset-inline:6px;bottom:8px;padding:6px 8px;border-radius:12px;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.3);border-inline-start:4px solid #c8102e;color:#fff;font-size:12px;line-height:1.45;font-weight:800;text-shadow:0 1px 4px #000;backdrop-filter:blur(8px)}#sh-row .c::after{content:"▶";position:absolute;top:36%;left:50%;transform:translateX(-50%);width:40px;height:40px;border-radius:50%;background:#0008;border:1px solid #d9b56b;color:#fff;display:grid;place-items:center}`;
load().then(list=>{if(!list.length)return;
 const sec=el('section');sec.id='sh-row';sec.setAttribute('aria-label',name);
 const h=el('div','h'),all=el('a','',en?'See all →':'عرض الكل ←');all.href=page;h.append(el('h2','',name),all);
 const r=el('div','r');list.slice(0,10).forEach(c=>{const a=el('a','c');a.href=page+'#'+c.id;a.style.backgroundImage=`url("${src(c,'.jpg')}")`;a.append(el('span','',en?c.en:c.ar));r.append(a)});
 sec.append(h,r);document.head.append(css);sec.style.order=getComputedStyle(after).order;after.after(sec)});
const nav=document.querySelector(en?'nav[aria-label="Sections"]':'#main-nav');
if(nav){const a=el('a','',name);a.href=page;const ref=nav.querySelector(en?'a[href="#mustafa"]':'a[href="#mustafa"]');ref?ref.after(a):nav.prepend(a)}
})();
