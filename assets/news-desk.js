(() => {
'use strict';
const $=s=>document.querySelector(s), node=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e};
const tidy=s=>String(s||'').normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/[\u064b-\u065fـ]/g,'').replace(/ى/g,'ي').toLowerCase();
const key=p=>String(p?.msg||p?.id||'');
const title=p=>window.shoumanHeadline?.(p)||String(p?.text||'').replace(/^[«»\s🚨🔴🔵]+/u,'').replace(/^عاجل\s*[»|:ـ-]*\s*/u,'').split(/\n+/).filter(Boolean).slice(0,/[:：]\s*$/.test(String(p?.text||'').split('\n')[0])?2:1).join(' ').replace(/[.…\s]+$/u,'');
const path=p=>/^(?:w)?\d+$/.test(key(p))?'/news/'+key(p):'/';
const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Amman',year:'numeric',month:'2-digit',day:'2-digit'});
const fmt=new Intl.DateTimeFormat('ar-JO',{timeZone:'Asia/Amman',dateStyle:'medium',timeStyle:'short'});
const dateKey=t=>{const d=new Date(t);if(!Number.isFinite(+d))return '';const p=day.formatToParts(d),m=Object.fromEntries(p.map(x=>[x.type,x.value]));return m.year+'-'+m.month+'-'+m.day};
const places=[
 ['gaza','غزة / فلسطين',31.5,34.47,'غزة|غزه|فلسطين|القدس|الضفة الغربية|رام الله|نابلس|خانيونس|النصيرات|رفح'],
 ['jo','الأردن',31.2,36.4,'الاردن|اردني|عمان|اربد|الزرقاء|الكرك|العقبة|مادبا'],
 ['iq','العراق',33.2,43.7,'العراق|عراقي|بغداد|البصرة|ذي قار|الحشد الشعبي'],
 ['lb','لبنان',33.9,35.8,'لبنان|لبناني|بيروت|مدينة صور|قضاء صور|بعلبك'],
 ['sy','سوريا',35,38,'سوريا|سورية|السوري|دمشق|حلب|ادلب'],
 ['ir','إيران',32,53,'ايران|ايراني|طهران|هرمزغان'],
 ['ye','اليمن',15.6,47.9,'اليمن|يمني|تعز|الحوثي|صنعاء|عدن'],
 ['sa','السعودية',24,45,'السعودية|السعودي|الرياض|جدة|جازان|نجران'],
 ['eg','مصر',26.8,30.8,'مصر|مصري|القاهرة|الاسكندرية'],
 ['tr','تركيا',39,35,'تركيا|تركي|انقرة|اسطنبول'],
 ['qa','قطر',25.3,51.2,'قطر|قطري|الدوحة'],
 ['ae','الإمارات',24,54,'الامارات|اماراتي|ابوظبي|دبي'],
 ['kw','الكويت',29.3,47.5,'الكويت|كويتي'],
 ['om','عُمان',21,57,'سلطنة عمان|مسقط|عماني'],
 ['us','الولايات المتحدة',39,-98,'الولايات المتحدة|امريك|اميرك|واشنطن|ترامب'],
 ['gb','بريطانيا',54,-2,'بريطان|انجلترا|لندن'],
 ['fr','فرنسا',46.5,2.5,'فرنسا|فرنسي|باريس'],
 ['de','ألمانيا',51,10,'المانيا|الماني|برلين'],
 ['it','إيطاليا',42.5,12.5,'ايطاليا|ايطالي|روما'],
 ['ru','روسيا',61,90,'روسيا|روسي|موسكو|بوتين'],
 ['ua','أوكرانيا',49,32,'اوكرانيا|اوكراني|كييف'],
 ['cn','الصين',35,104,'الصين|صيني|بكين'],
 ['sd','السودان',15,30,'السودان|سوداني|الخرطوم'],
 ['ma','المغرب',31.8,-6,'المغرب|مغربي|الرباط'],
 ['mr','موريتانيا',20,-10,'موريتانيا|موريتاني'],
 ['cd','الكونغو',-2.8,23.7,'الكونغو|كونغولي'],
 ['il','أخبار الكيان',31.4,35,'الكيان|تل ابيب|نتنياهو|الكنيست']
].map(([id,label,lat,lon,rx])=>({id,label,lat,lon,test:new RegExp(tidy(rx),'u')}));
const locationCache=new WeakMap();
const locate=p=>{if(!p||typeof p!=='object')return [];if(locationCache.has(p))return locationCache.get(p);const headline=title(p),h=tidy(headline),out=places.filter(x=>{
 if(x.id==='gaza'||x.id==='jo')return window.shoumanQuality?.mentions({text:headline},x.id==='gaza'?'ps':'jo') ?? x.test.test(h);
 if(x.id==='sa')return x.test.test(h.replace(/الرياض[ةه]/gu,''));
 return x.test.test(h);
});locationCache.set(p,out);return out};
const uniq=rows=>{const m=new Map();for(const p of rows||[])if(p&&typeof p.text==='string'&&/^(?:w)?\d+$/.test(key(p))&&!m.has(key(p)))m.set(key(p),p);return [...m.values()].sort((a,b)=>(Date.parse(b.at)||0)-(Date.parse(a.at)||0))};
const filter=(rows,{query='',place='',from='',to=''}={})=>uniq(rows).filter(p=>{let dt=dateKey(p.at);return (!query||tidy(p.text).includes(tidy(query.trim())))&&(!place||locate(p).some(x=>x.id===place))&&(!from||dt>=from)&&(!to||dt<=to)});
let history=[];
const hkey='shouman:history:v1';
try{const x=JSON.parse(localStorage.getItem(hkey)||'[]');if(Array.isArray(x))history=x.filter(p=>p&&/^(?:w)?\d+$/.test(key(p))).slice(0,70)}catch{}
const save=()=>{try{localStorage.setItem(hkey,JSON.stringify(history))}catch{}window.dispatchEvent(new Event('shouman:history'))};
let active='',pending=null;
function record(p,mode='article'){
 if(!p||!/^(?:w)?\d+$/.test(key(p)))return;
 const id=key(p),before=history.find(q=>key(q)===id)||{};
 active=mode==='article'?id:active;
 const row={id,text:String(p.text||before.text||title(p)).slice(0,2000),at:p.at||before.at,photo:p.photo||before.photo||'',video:!!(p.video||before.video),visited:new Date().toISOString(),position:before.position||0,lastMode:mode};
 history=[row,...history.filter(q=>key(q)!==id)].slice(0,70);save();
}
function remember(position){const p=history.find(q=>key(q)===active);if(p&&Number.isFinite(position)){p.position=Math.max(0,position);try{localStorage.setItem(hkey,JSON.stringify(history))}catch{}}}
window.shoumanHistory={record,remember,resume(p,cb){const old=history.find(q=>key(q)===key(p));cb();if(old?.position)requestAnimationFrame(()=>{const r=$('#reader');if(r?.open)r.scrollTop=old.position})}};
function link(p,label,canResume=false){
 const a=node('a','desk-entry');a.href=path(p)+(canResume?'?resume=1':'');const b=node('b','',title(p)),d=Number.isFinite(Date.parse(p.at))?fmt.format(new Date(p.at)):'';
 a.append(b,node('small','',label||d));
 a.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;const current=(window.shoumanPosts||[]).find(q=>key(q)===key(p));if(current&&typeof window.shoumanRead==='function'){e.preventDefault();if(canResume)window.shoumanHistory.resume(current,()=>window.shoumanRead(current));else window.shoumanRead(current)}});
 return a;
}
function renderHistory(){
 const list=$('#desk-history-list'),count=$('#desk-history-count');if(!list)return;
 count.textContent=history.length+' أخبار';list.replaceChildren(...history.slice(0,15).map(p=>link(p,p.lastMode==='video'?'فيديو تم فتحه':'متابعة القراءة',true)));
 if(!history.length)list.append(node('p','desk-note','لا يوجد سجل قراءة بعد.'));
}
document.addEventListener('click',e=>{const a=e.target.closest?.('a[data-v]');if(!a)return;const p=(window.shoumanPosts||[]).find(p=>key(p)===a.dataset.v)||history.find(p=>key(p)===a.dataset.v);if(p)record(p,'video')},true);
window.addEventListener('shouman:history',renderHistory);
let archiveRows=[],rangeRows=[],manifest=null,loaded=false,loading=false,limit=20,rangeNotice='',archiveNotice='',rangeKey='',rangeRun=0;
async function archiveJson(url){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6500);
 try{const r=await fetch(url,{signal:controller.signal});if(!r.ok)throw Error('archive');return await r.json()}finally{clearTimeout(timer)}
}
async function archiveWithRetry(url,valid){
 let last;
 for(let attempt=0;attempt<2;attempt++){
  try{const value=await archiveJson(url);if(!valid(value))throw Error('invalid archive');return value}
  catch(error){last=error;if(!navigator.onLine)break;}
 }
 throw last;
}
async function loadArchive(){
 if(loading)return;
 if(!loaded||!manifest){
  loading=true;
  const retry=$('#desk-archive-retry');if(retry)retry.hidden=true;
  $('#desk-archive-state').textContent='تحميل فهرس الأرشيف…';
  try{
    const result=await Promise.allSettled([
      loaded?Promise.resolve({posts:archiveRows}):archiveWithRetry('/archive-index.json',x=>Array.isArray(x?.posts)),
      manifest?Promise.resolve(manifest):archiveWithRetry('/archive-days/manifest.json',x=>Array.isArray(x?.days)&&Number.isFinite(Number(x?.total)))
    ]);
    if(result[0].status==='fulfilled'){archiveRows=result[0].value.posts;loaded=true}
    if(result[1].status==='fulfilled'){manifest=result[1].value;rangeKey=''}
    archiveNotice=!loaded?'تعذر تحميل الأرشيف، ستظهر الأخبار الحالية فقط.':!manifest?'تعذر تحميل فهرس التواريخ؛ يمكنك البحث في الأخبار المتاحة وإعادة المحاولة.':'';
  }finally{loading=false;if(retry)retry.hidden=!!(loaded&&manifest)}
 }
 if(loaded)await loadArchiveRange();
 renderArchive();
}
async function loadArchiveRange(){
 const from=$('#desk-from').value,to=$('#desk-to').value;
 const sig=from+'|'+to;
 if(sig===rangeKey)return;
 rangeKey=sig;const run=++rangeRun;rangeRows=[];rangeNotice='';
 if(!from&&!to){renderArchive();return}
 const available=Array.isArray(manifest?.days)?manifest.days.filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.date||'')):[];
 if(!available.length)return;
 const requested=available.filter(x=>(!from||x.date>=from)&&(!to||x.date<=to));
 if(requested.length>31)rangeNotice='يظهر أحدث ٣١ يومًا من الفترة المحددة. ضيّق نطاق التاريخ للبحث في الأيام الأقدم.';
 const baseDates=new Set(archiveRows.map(p=>dateKey(p.at)));
 const need=requested.slice(0,31).filter(x=>!baseDates.has(x.date));
 if(!need.length){renderArchive();return}
 loading=true;$('#desk-archive-state').textContent='تحميل الأيام المحددة…';
 let failures=0;
 try{
  for(let i=0;i<need.length;i+=4){
   const batch=await Promise.allSettled(need.slice(i,i+4).map(x=>archiveJson('/archive-days/'+x.date+'.json')));
   if(run!==rangeRun)return;
   for(const v of batch){if(v.status==='fulfilled'&&Array.isArray(v.value.posts))rangeRows.push(...v.value.posts);else failures++;}
  }
  if(failures){rangeKey='';rangeNotice+=(rangeNotice?' · ':'')+'تعذر تحميل بعض الأيام؛ جرّب اختيار الفترة مجددًا.';}
 }finally{if(run===rangeRun){loading=false;renderArchive();}}
}
const current=()=>Array.isArray(window.shoumanPosts)?window.shoumanPosts:[];
function renderArchive(){
 const list=$('#desk-archive-list');if(!list)return;
 const q=$('#desk-q').value,place=$('#desk-country').value,from=$('#desk-from').value,to=$('#desk-to').value,rows=filter([...current(),...archiveRows,...rangeRows],{query:q,place,from,to});
 const status=$('#desk-archive-state');
 if(!loading){
  const scope=loaded?(!from&&!to?' · أحدث ٧ أيام مفهرسة؛ اختر التاريخ للأقدم':' · الفترة المحددة'):' · من الموجز الحالي';
  status.textContent=rows.length+' خبر مطابق'+scope+(manifest?.total?' · إجمالي الأرشيف: '+manifest.total:'')+(archiveNotice?' · '+archiveNotice:'')+(rangeNotice?' · '+rangeNotice:'');
 }
 list.replaceChildren(...rows.slice(0,limit).map(p=>link(p)));
 if(!rows.length)list.append(node('p','desk-note','لا توجد أخبار مطابقة لهذه الخيارات.'));
 $('#desk-archive-more').hidden=rows.length<=limit;
}
let map=null,group=null,mapLoading=false,mapId='',mapSig='';
let bucketFeed=null,bucketCache=[];
function mapBuckets(){
 const rows=current();if(rows===bucketFeed)return bucketCache;bucketFeed=rows;const latest=rows.reduce((m,p)=>Math.max(m,Date.parse(p.at)||0),0);
 const live=rows.filter(p=>(Date.parse(p.at)||0)>=latest-24*3600000);
 bucketCache=places.map(place=>({place,rows:live.filter(p=>locate(p).some(x=>x.id===place.id))})).filter(x=>x.rows.length).sort((a,b)=>b.rows.length-a.rows.length);return bucketCache;
}
function selectMap(id){mapId=id;renderMapResults();const b=mapBuckets().find(x=>x.place.id===id);if(b&&map)map.setView([b.place.lat,b.place.lon],5,{animate:false})}
function renderMapResults(){
 const buckets=mapBuckets(),bucket=buckets.find(x=>x.place.id===mapId),list=$('#desk-map-list'),select=$('#desk-map-place');
 select.replaceChildren(node('option','','كل المناطق'));select.firstChild.value='';
 for(const b of buckets){const o=node('option','',b.place.label+' · '+b.rows.length);o.value=b.place.id;select.append(o)}
 select.value=bucket?bucket.place.id:'';
 const rows=bucket?bucket.rows:uniq(buckets.flatMap(b=>b.rows));
 list.replaceChildren(...rows.slice(0,12).map(p=>link(p)));
 if(!rows.length)list.append(node('p','desk-note','لا توجد أخبار جغرافية في الموجز الحالي.'));
}
function drawMap(){
 renderMapResults();if(!map||!group)return;const buckets=mapBuckets(),sig=JSON.stringify(buckets.map(b=>[b.place.id,b.rows.length]));if(sig===mapSig)return;mapSig=sig;group.clearLayers();
 for(const b of buckets){
   const marker=window.L.circleMarker([b.place.lat,b.place.lon],{radius:Math.min(22,8+Math.sqrt(b.rows.length)*2),color:'#f0cf8c',fillColor:'#b13749',fillOpacity:.8,weight:2});
   const popup=node('div','desk-map-popup');popup.append(node('b','',b.place.label),node('p','',b.rows.length+' خبر يذكر المنطقة'));const button=node('button','desk-map-action','عرض الأخبار');button.type='button';button.onclick=()=>selectMap(b.place.id);popup.append(button);
   marker.bindPopup(popup);marker.on('click',()=>{mapId=b.place.id;renderMapResults()});marker.addTo(group);
 }
}
function asset(tag,attrs){return new Promise((resolve,reject)=>{const el=document.createElement(tag);Object.assign(el,attrs);const t=setTimeout(()=>{el.remove();reject(Error('Map resource timeout'))},6500);el.onload=()=>{clearTimeout(t);resolve()};el.onerror=()=>{clearTimeout(t);el.remove();reject(Error('Map resource unavailable'))};document.head.append(el)})}
async function initMap(){
 renderMapResults();if(map){setTimeout(()=>map.invalidateSize(),60);return}if(mapLoading)return;mapLoading=true;
 const status=$('#desk-map-status');
 try{
 if(!window.L){await Promise.all([asset('link',{rel:'stylesheet',href:'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',integrity:'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=',crossOrigin:'anonymous'}),asset('script',{src:'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',integrity:'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=',crossOrigin:'anonymous'})])}
 $('#desk-map').hidden=false;map=window.L.map('desk-map',{scrollWheelZoom:false,dragging:!matchMedia('(pointer: coarse)').matches,minZoom:2,maxZoom:8}).setView([29,38],3);
 window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:8,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
 group=window.L.layerGroup().addTo(map);drawMap();status.textContent='دوائر تقريبية للمناطق المذكورة في العناوين، لا تمثّل مواقع الحوادث الدقيقة.';
 }catch{status.textContent='تعذر تحميل الخريطة؛ اختر المنطقة من القائمة لعرض أخبارها.';$('#desk-map').hidden=true}finally{mapLoading=false}
}
function initHome(){
 if(!$('#desk-archive'))return;
 const select=$('#desk-country');for(const p of places){const o=node('option','',p.label);o.value=p.id;select.append(o)}
 let filterTimer;for(const id of ['desk-q','desk-country','desk-from','desk-to'])$('#'+id).addEventListener('input',()=>{clearTimeout(filterTimer);filterTimer=setTimeout(()=>{limit=20;if(id==='desk-from'||id==='desk-to'){if(loaded){loading=false;loadArchiveRange()}else loadArchive()}else renderArchive()},180)});
 $('#desk-archive-more').onclick=()=>{limit+=20;renderArchive()};
 const retry=$('#desk-archive-retry');if(retry)retry.onclick=loadArchive;
 $('#desk-archive').addEventListener('toggle',e=>{if(e.target.open)loadArchive()});
 $('#desk-map-panel').addEventListener('toggle',e=>{if(e.target.open)initMap()});
 $('#desk-map-place').onchange=e=>{mapId=e.target.value;renderMapResults();if(map&&mapId){const p=places.find(x=>x.id===mapId);map.setView([p.lat,p.lon],5,{animate:false})}else if(map)map.setView([29,38],3)};
 $('#desk-history-clear').onclick=()=>{history=[];save()};
 const reader=$('#reader');if(reader)reader.addEventListener('scroll',()=>remember(reader.scrollTop),{passive:true});
 window.addEventListener('shouman:posts',()=>{if($('#desk-archive').open)renderArchive();if($('#desk-map-panel').open)drawMap()});
 if($('#desk-archive').open)loadArchive();if($('#desk-map-panel').open)initMap();renderHistory();
 window.addEventListener('online',()=>{if($('#desk-archive').open&&(!loaded||!manifest))loadArchive()});
}
function initShared(){
 const article=$('main.st article');if(!article)return;const id=location.pathname.split('/').filter(Boolean).pop()?.replace(/\.html$/,'');
 if(!/^(?:w)?\d+$/.test(id||''))return;
 const text=[article.querySelector('h1')?.textContent,...Array.from(article.querySelectorAll('.txt p')).map(x=>x.textContent)].filter(Boolean).join('\n');
 const old=history.find(q=>key(q)===id);
 record({id,text,at:$('meta[property="article:published_time"]')?.content,video:!!article.querySelector('.tgpost')});
 if(new URLSearchParams(location.search).get('resume')==='1'&&old?.position)requestAnimationFrame(()=>scrollTo(0,old.position));
 window.addEventListener('pagehide',()=>remember(scrollY));
}
window.shoumanDesk={filter,locate,dateKey,uniq};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{initHome();initShared()});else{initHome();initShared()}
})();
