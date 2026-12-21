(() => {
'use strict';
if(window.shoumanPremiumReady)return;window.shoumanPremiumReady=true;
const $=s=>document.querySelector(s),el=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text)x.textContent=text;return x};
const get=key=>{try{return localStorage.getItem(key)}catch{return null}},put=(key,value)=>{try{localStorage.setItem(key,String(value))}catch{}};
if(!document.querySelector('link[href*="premium-reader.css"]')){const style=el('link');style.rel='stylesheet';style.href='/assets/premium-reader.css?v=1';document.head.append(style);}
const sizeKey='shouman:reader-size:v1',focusKey='shouman:reader-focus:v1',sizes=[18,20,22,25,28];let level=sizes.includes(Number(get(sizeKey)))?sizes.indexOf(Number(get(sizeKey))):1;let focus=get(focusKey)==='1';
function controls(root,insertBefore){
 if(!root||!insertBefore)return;
 const bar=el('div','premium-controls');bar.setAttribute('role','group');bar.setAttribute('aria-label','خيارات القراءة');
 const smaller=el('button','','أ−'),larger=el('button','','أ+'),label=el('span','size-label','حجم الخط'),output=el('output','',''),toggle=el('button','focus-toggle','وضع التركيز');
 for(const btn of [smaller,larger,toggle])btn.type='button';
 smaller.setAttribute('aria-label','تصغير خط المقال');larger.setAttribute('aria-label','تكبير خط المقال');output.setAttribute('aria-live','polite');
 const apply=()=>{root.style.setProperty('--pr-size',sizes[level]+'px');root.classList.toggle('pr-focus',focus);toggle.setAttribute('aria-pressed',String(focus));toggle.textContent=focus?'إنهاء التركيز':'وضع التركيز';output.textContent=new Intl.NumberFormat('ar').format(sizes[level]);smaller.disabled=level===0;larger.disabled=level===sizes.length-1;};
 smaller.onclick=()=>{level=Math.max(0,level-1);put(sizeKey,sizes[level]);apply()};larger.onclick=()=>{level=Math.min(sizes.length-1,level+1);put(sizeKey,sizes[level]);apply()};toggle.onclick=()=>{focus=!focus;put(focusKey,focus?'1':'0');apply()};
 bar.append(label,smaller,output,larger,toggle);insertBefore.before(bar);apply();
}
const reader=$('#reader'),prior=window.shoumanAfterRead;
if(reader){window.shoumanAfterRead=(p,body)=>{if(typeof prior==='function')try{prior(p,body)}catch{};const anchor=body.querySelector('img,p,.save');if(anchor)controls(reader,anchor);};}
const article=$('main.st');if(article){article.classList.add('pr-article');const anchor=article.querySelector('article figure, article .tgpost, article .txt, article .x-share, article .follow');if(anchor)controls(article,anchor);}
const panel=$('#smart-brief');if(!panel)return;
const list=$('#brief-list'),state=$('#brief-status'),done=$('#brief-done'),more=$('#brief-more'),key='shouman:brief-edition:v1';
let baseline=Number(get(key))||0,latest=0,limit=3,signature='';
const fmt=new Intl.DateTimeFormat('ar-JO',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Amman'});
const nf=new Intl.NumberFormat('ar-JO');
const fold=s=>String(s||'').normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/[\u064b-\u065fـ]/g,'');
const headline=p=>String(p.text||'').split(/\n|\.\s/)[0].trim().slice(0,180);
const topics=[['الأردن',/الاردن|اردني|عمان|اربد|الزرقاء|العقبة|مجلس النواب الاردني/],['فلسطين',/فلسطين|غزة|القدس|الضفة الغربية|نابلس|خان يونس/],['المنطقة',/لبنان|بيروت|سوريا|سوري|اليمن|العراق|السعودي|ايران|طهران|تركيا|مصر|هرمز/],['العالم',/امريك|اميرك|ترامب|اوروب|روسيا|اوكران|الصين|فرنسا|بريطان|المانيا/]];
const topic=p=>topics.find(t=>t[1].test(fold(headline(p))))?.[0]||'أخبار';
const significant=/قرار|اعلن|اتفاق|محاكم|توقيف|حكم|تحذير|اضراب|استقال|انتخاب|مفاوض|فتح|اغلاق|انفجار|قصف|هجوم/i;
const tokens=s=>new Set(fold(s).match(/[\p{L}\p{N}]{4,}/gu)||[]);
function similar(a,b){const x=tokens(headline(a)),y=tokens(headline(b));const hit=[...x].filter(w=>y.has(w)).length;return Math.min(x.size,y.size)>=4&&hit/Math.min(x.size,y.size)>=.75}
function choose(rows){const ranked=rows.map((p,i)=>({p,score:Math.max(0,24-i)+Math.min(8,Math.log1p(Math.max(0,p.views||0))*2)+(significant.test(fold(headline(p)))?5:0)})).sort((a,b)=>b.score-a.score);const out=[],deferred=[],used=new Set();for(const {p} of ranked){if(out.some(q=>similar(p,q)))continue;const t=topic(p);if(used.has(t))deferred.push(p);else{out.push(p);used.add(t)}}for(const p of deferred){if(!out.some(q=>similar(p,q)))out.push(p)}return out}
function remember(){if(latest)put(key,Math.max(latest,Number(get(key))||0));}
function render(){
 const raw=Array.isArray(window.shoumanPosts)?window.shoumanPosts:[];
 const rows=raw.filter(p=>p&&headline(p)&&Number.isFinite(Date.parse(p.at))).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));if(!rows.length){state.textContent='بانتظار تحميل الموجز';return}
 latest=Math.max(latest,Date.parse(rows[0].at));const unseen=baseline?rows.filter(p=>Date.parse(p.at)>baseline):[];const catchup=!!(baseline&&unseen.length);const source=catchup?unseen:rows.slice(0,25);const selected=choose(source);const count=unseen.length;
 state.textContent=catchup?'منذ زيارتك السابقة: '+nf.format(count)+' خبر في الموجز الحالي':baseline?'أنت على اطلاع على الموجز · أحدث المختارات':'أحدث المختارات لك من موجز اليوم';
 done.hidden=!catchup;more.hidden=selected.length<=limit;more.textContent='عرض المزيد من المختارات';
 const visible=selected.slice(0,limit),next=JSON.stringify(visible.map(p=>[p.id,p.text,p.at]));if(next===signature)return;signature=next;
 const frag=document.createDocumentFragment();for(const p of visible){const item=el('li'),a=el('a');a.href=/^\d+$/.test(p.msg||'')?'/news/'+p.msg:/^w\d+$/.test(p.id||'')?'/news/'+p.id:'https://t.me/shoumanm';a.append(el('small','',topic(p)+' · '+fmt.format(new Date(p.at))),el('b','',headline(p)));a.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||typeof window.shoumanRead!=='function')return;e.preventDefault();window.shoumanRead(p)});item.append(a);frag.append(item)}list.replaceChildren(frag);
}
done.onclick=()=>{baseline=latest;limit=3;remember();render();$('#brief-h').setAttribute('tabindex','-1');$('#brief-h').focus({preventScroll:true});};
more.onclick=()=>{limit+=3;render()};
window.addEventListener('shouman:posts',render);window.addEventListener('pagehide',remember);document.addEventListener('visibilitychange',()=>{if(document.hidden)remember()});render();
})();