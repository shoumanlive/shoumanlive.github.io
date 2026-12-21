/* Shouman Live: no paid calls. Same-feed story matching, local follows and related reports. */
(() => {
'use strict';
const $=s=>document.querySelector(s);
const clean=s=>String(s||'').normalize('NFKC').replace(/[\u064b-\u065f\u0670ـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').toLowerCase();
const stop=new Set(clean('عاجل متابعة خبر أخبار تقرير تقارير افادت أفادت أعلن أعلنَ أعلنت قال قالت اكد أكدت أكد مصادر مصدر بحسب وفق بشأن بعد خلال إثر جراء بسبب على الى في من عن مع قبل لدى وسط فيما بينما نتيجة اليوم امس أمس الآن هذا هذه ذلك الذي التي هناك كان كانت تم يتم عدد عدة أولية جديد جديدة قوات جيش الكيان الاحتلال فلسطين غزة العراق إيران ايران لبنان امريكا الولايات المتحدة مدينة محافظة منطقة رئيس وزير الحكومة يؤكد يعلن يعلنون يطالب استشهاد مقتل اصابة إصابة فلسطينيين شخصين اشخاص أشخاص').split(/\s+/));
const key=p=>String(p?.msg||p?.id||'');
const headline=p=>window.shoumanHeadline?.(p)||String(p?.text||'').replace(/^[«»\s🚨🔴🔵]+/u,'').replace(/^عاجل\s*[»|:ـ-]*\s*/u,'').split(/\n+/).filter(Boolean).slice(0,/[:：]\s*$/.test(String(p?.text||'').split('\n')[0])?2:1).join(' ').replace(/[.…\s]+$/u,'');
const lead=p=>{const h=String(p?.text||'').trim().split(/\n+/);return /[:：]\s*$/.test(h[0])?h.slice(0,2).join(' '):h[0]||''};
const terms=s=>clean(s).match(/[\p{L}\p{N}]{3,}/gu)||[];
const significant=s=>terms(s).filter(x=>!stop.has(x));
const full=p=>clean(String(p?.text||''));
const toSet=a=>new Set(a);
const intersect=(a,b)=>[...a].filter(x=>b.has(x));
const eventRules=[
 {id:'beirut-port-investigation',title:'قضية مرفأ بيروت',test:s=>/مرف[اأ] بيروت/.test(s)&&/قضائ|تحقيق|اتهام|توقيف|محاكم|البيطار/.test(s)},
 {id:'gaza-kidney-care',title:'رعاية مرضى الكلى في غزة',test:s=>/غز[ةه]/.test(s)&&/غسيل الكلي|غسل الكلي|زراع[ةه] الكلي|الفشل الكلوي|مرضي الكلي/.test(s)},
 {id:'iraq-halfi',title:'تقارير عن أبو صالح الحلفي',test:s=>/ابو صالح الحلفي/.test(s)&&/استشهاد|اغتيال|مقتل|استهداف|قتل/.test(s)}
];
const event=p=>eventRules.find(r=>r.test(full(p)))?.id||'';
const official=id=>eventRules.find(r=>r.id===id);
const pairs=w=>new Set(w.slice(0,-1).map((a,i)=>a+' '+w[i+1]));
function score(a,b,mode='related'){
 if(!a||!b||key(a)&&key(a)===key(b))return 0;
 const da=Date.parse(a.at),db=Date.parse(b.at),gap=Math.abs(da-db);
 const ea=event(a),eb=event(b);
 if(mode==='media'&&(!Number.isFinite(gap)||gap>6*3600000))return 0;
 if(ea&&ea===eb){
   // Broad, long-running topics are not sufficient to reuse an image.
   if(mode!=='media')return 100;
 }
 const x=toSet(significant(lead(a))),y=toSet(significant(lead(b)));
 const same=intersect(x,y),den=Math.max(x.size,y.size,1);
 const ratio=same.length/den;
 const phrases=intersect(pairs(terms(lead(a))),pairs(terms(lead(b)))).filter(s=>s.split(' ').every(w=>!stop.has(w)));
 if(mode==='media'){
   // Near-duplicate wording with distinctive phrases, not merely topic/place.
   if(same.length<5||ratio<.72||phrases.length<2)return 0;
 }else if(mode==='follow'){
   if(same.length<3||ratio<.40||phrases.length<1)return 0;
 }else if(same.length<3||ratio<.32)return 0;
 return same.length*4+ratio*20+phrases.length*3;
}
const photo=p=>(p?.real!==false&&[p?.photo,p?.thumbnail,p?.poster].find(u=>typeof u==='string'&&/^https:\/\//i.test(u)))||window.shoumanSourceMedia?.photo(p)||'';
function related(p,rows,limit=4,mode='related'){
 const seen=new Set();
 return (Array.isArray(rows)?rows:[]).filter(q=>q&&key(q)&&key(q)!==key(p)).map(q=>({q,score:score(p,q,mode)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||(Date.parse(b.q.at)||0)-(Date.parse(a.q.at)||0)).filter(({q})=>{const k=clean(lead(q)).replace(/[\p{P}\s]/gu,'');if(seen.has(k))return false;seen.add(k);return true}).slice(0,limit).map(x=>x.q);
}
const mediaCache=new WeakMap();
function matchMedia(p,rows){
 if(photo(p))return {post:p,url:photo(p),related:false};
 let cache=Array.isArray(rows)?mediaCache.get(rows):null;
 if(!cache&&Array.isArray(rows)){cache=new Map();mediaCache.set(rows,cache)}
 const id=key(p);if(cache?.has(id))return cache.get(id);
 const q=related(p,(rows||[]).filter(q=>photo(q)),1,'media')[0];
 const out=q?{post:q,url:photo(q),related:true}:null;
 if(id)cache?.set(id,out);return out;
}
const path=p=>/^\d+$/.test(p?.msg||'')?'/news/'+p.msg:/^w\d+$/.test(key(p))?'/news/'+key(p):'/';
const storage='shouman:story-follows:v1';
let follows=[];
try{const v=JSON.parse(localStorage.getItem(storage)||'[]');if(Array.isArray(v))follows=v.filter(x=>x&&typeof x.id==='string'&&typeof x.text==='string').slice(0,25)}catch{}
const recordId=p=>event(p)&&['beirut-port-investigation','gaza-kidney-care','iraq-halfi'].includes(event(p))?'event:'+event(p):'article:'+key(p);
function makeRecord(p,rows=[]){
 const e=event(p),r=official(e),id=recordId(p);
 return {id,event:e,title:r?.title||headline(p),text:String(p.text||''),at:p.at,msg:p.msg||'',key:key(p),since:Date.now(),seen:related(p,rows,150,'follow').map(key)};
}
function matches(rec,rows){
 const anchor={id:rec.key,msg:rec.msg,text:rec.text,at:rec.at};
 if(rec.event){const rule=official(rec.event);return (rows||[]).filter(p=>key(p)!==rec.key&&rule?.test(full(p))).sort((a,b)=>(Date.parse(b.at)||0)-(Date.parse(a.at)||0))}
 return related(anchor,rows,150,'follow');
}
const persist=()=>{try{localStorage.setItem(storage,JSON.stringify(follows))}catch{};window.dispatchEvent(new Event('shouman:follows'))};
function toggle(p,rows){const id=recordId(p);if(follows.some(f=>f.id===id))follows=follows.filter(f=>f.id!==id);else follows=[makeRecord(p,rows),...follows].slice(0,25);persist()}
const isFollowing=p=>follows.some(f=>f.id===recordId(p));
const node=(tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(txt)x.textContent=txt;return x};
function followButton(p,rows=()=>window.shoumanPosts||[]){
 const b=node('button','sl-follow-btn');b.type='button';
 const update=()=>{const on=isFollowing(p);b.textContent=on?'✓ تتم متابعة الخبر':'＋ تابع تطورات الخبر';b.setAttribute('aria-pressed',String(on))};
 b.onclick=()=>{toggle(p,rows());update()};update();return b;
}
function relatedCards(p,rows){
 const list=related(p,rows,4);
 if(!list.length)return null;
 const s=node('section','sl-related');s.append(node('h3','','أخبار وفيديوهات ذات صلة'),node('small','sl-related-note','مطابقة آلية للتغطية'));
 const grid=node('div','sl-related-grid');
 for(const q of list){
   const a=node('a','sl-related-card');a.href=path(q);
   const media=matchMedia(q,rows),box=node('span','sl-related-thumb');
   if(media){const im=node('img');im.alt='';im.loading='lazy';im.referrerPolicy='no-referrer';im.src=media.url;im.onerror=()=>im.remove();box.append(im);if(media.related)box.append(node('small','sl-media-label','من تغطية الخبر'))}
   if(q.video)box.append(node('span','sl-play','▶'));
   if(media||q.video)a.append(box);
   a.append(node('b','',headline(q)),node('small','',q.video?'فيديو · اقرأ وشاهد':'اقرأ الخبر'));
   a.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||typeof window.shoumanRead!=='function')return;e.preventDefault();window.shoumanRead(q)});
   grid.append(a);
 }
 s.append(grid);return s;
}
function mountPanel(){
 const panel=$('#sl-follow-panel');if(!panel)return;
 const list=panel.querySelector('#sl-follow-list'),count=panel.querySelector('#sl-follow-count');
 const rows=Array.isArray(window.shoumanPosts)?window.shoumanPosts:[];
 let total=0;const frag=document.createDocumentFragment();
 if(!follows.length)frag.append(node('p','sl-follow-empty','افتح أي خبر واضغط «تابع تطورات الخبر» ليظهر هنا.'));
 for(const rec of follows){
   const updates=matches(rec,rows).filter(p=>Date.parse(p.at)>rec.since&&!rec.seen?.includes(key(p)));
   total+=updates.length;
   const item=node('article','sl-follow-item');const head=node('div','sl-follow-head');
   head.append(node('b','',rec.title),node('span','sl-count',updates.length?updates.length+' جديد':'لا تحديثات جديدة'));
   const remove=node('button','sl-follow-remove','إلغاء المتابعة');remove.type='button';remove.onclick=()=>{follows=follows.filter(f=>f.id!==rec.id);persist()};
   head.append(remove);item.append(head);
   if(updates.length){
    for(const p of updates.slice(0,5)){const a=node('a','sl-update-link',headline(p));a.href=path(p);a.onclick=e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;if(typeof window.shoumanRead==='function'){e.preventDefault();window.shoumanRead(p)}rec.seen=[...new Set([...(rec.seen||[]),key(p)])].slice(-300);persist()};item.append(a)}
    const done=node('button','sl-follow-btn','تمت قراءة التحديثات');done.type='button';done.onclick=()=>{rec.seen=[...new Set([...(rec.seen||[]),...updates.map(key)])].slice(-300);persist()};item.append(done)
   }
   if(['beirut-port-investigation','gaza-kidney-care'].includes(rec.event)){const a=node('a','sl-update-link','التسلسل الزمني ←');a.href='/developing/'+rec.event+'/';item.append(a)}
   frag.append(item)
 }
 list.replaceChildren(frag);count.textContent=total?total+' تحديثات جديدة':follows.length+' ملفات تتابعها';panel.open=panel.open||total>0;
}
window.shoumanStoryTools={score,related,matchMedia,photo,headline,followButton,relatedCards,makeRecord,matches,event};
window.addEventListener('shouman:posts',mountPanel);
window.addEventListener('shouman:follows',mountPanel);
document.addEventListener('DOMContentLoaded',()=>{
 mountPanel();
 const slug=document.body.dataset.story,r=official(slug);
 if(r&&$('.story-actions')){
  const sample={id:'timeline:'+slug,text:slug==='beirut-port-investigation'?'تحقيق قضائي في مرفأ بيروت':'غزة مرضى الكلى وزراعة الكلى',at:new Date().toISOString()};
  $('.story-actions').prepend(followButton(sample));
 }
});
})();
