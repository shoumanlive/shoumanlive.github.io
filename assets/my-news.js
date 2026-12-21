(() => {
 'use strict';
 const panel=document.querySelector('#my-news');
 if(!panel)return;
 const prefsKey='shouman:my-news:v1';
 const topics=[["jo","الأردن","الأردن|الاردن|أردني|اردني|عمّان|عمان|إربد|اربد|الزرقاء|مادبا|الكرك|العقبة"],["ps","فلسطين","فلسطين|غزة|غزّة|القدس|الضفة الغربية|رام الله|نابلس|الاحتلال|خانيونس|المستوطن"],["region","الشرق الأوسط","الشرق الأوسط|المنطقة|سوري[اة]|السوري|لبنان|بيروت|حزب الله|اليمن|العراق|السعودي|إيران|ايران|طهران|تركيا|مصر|البحر الأحمر|هرمز|الخليج|الكويت|الإمارات|قطر|مسقط"],["global","العالم","أمريك|أميرك|واشنطن|الولايات المتحدة|ترامب|أوروب|فرنسا|باريس|بريطان|لندن|روسيا|الروسي|أوكران|ألمانيا|إيطاليا|الصين|اليابان|الهند|كندا|الأمم المتحدة"],["economy","الاقتصاد","اقتصاد|دولار|عملة|سوق النفط|النفط|التجارة|البنك|صندوق النقد|موازنة|ميزانية|أسهم|الأسواق"],["sport","الرياضة","رياض[ةي]|نادي |منتخب |كرة القدم|البطولة|مباراة|كأس العالم"],["video","فيديوهات الأخبار",null]].map(([id,label,pattern])=>({id,label,pattern:pattern?new RegExp(pattern):null}));
 const byId=new Map(topics.map(t=>[t.id,t]));
 let picked=new Set(), limit=6, signature='';
 try{const raw=JSON.parse(localStorage.getItem(prefsKey)||'[]'); if(Array.isArray(raw))picked=new Set(raw.filter(x=>byId.has(x)));}catch{}
 const buttons=[...panel.querySelectorAll('[data-my-topic]')];
 const results=panel.querySelector('#my-news-results');
 const state=panel.querySelector('#my-news-state'),summary=panel.querySelector('#my-news-summary');
 const reset=panel.querySelector('#my-news-reset'),more=panel.querySelector('#my-news-more');
 const fmt=new Intl.DateTimeFormat('ar-JO',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Amman'});
 const fold=s=>String(s||'').replace(/[\u064b-\u065f\u0670ـ]/g,'');
 const matching=p=>topics.filter(t=>picked.has(t.id)&&(t.id==='video'?p.video:(t.id==='ps'||t.id==='jo')?(window.shoumanQuality?.mentions(p,t.id)??t.pattern.test(fold(p.text))):t.pattern.test(fold(p.text))));
 const render=()=>{
   for(const b of buttons)b.setAttribute('aria-pressed',String(picked.has(b.dataset.myTopic)));
   summary.textContent=picked.size?'مواضيعك: '+topics.filter(t=>picked.has(t.id)).map(t=>t.label).join('، '):'اختر المواضيع التي تهمك';
   reset.hidden=!picked.size;
   const posts=Array.isArray(window.shoumanPosts)?window.shoumanPosts:[];
   const found=picked.size?posts.map(p=>({p,labels:matching(p)})).filter(x=>x.labels.length).sort((a,b)=>(Date.parse(b.p.at)||0)-(Date.parse(a.p.at)||0)):[];
   state.textContent=!picked.size?'اختر موضوعًا واحدًا أو أكثر':found.length?'عدد الأخبار المطابقة: '+found.length:'لا توجد أخبار مطابقة حاليًا';
   more.hidden=found.length<=limit;
   const visible=found.slice(0,limit);
   const next=JSON.stringify([Array.from(picked),visible.map(x=>[x.p.id,x.p.text,x.p.at])]);
   if(next===signature)return;signature=next;
   const fragment=document.createDocumentFragment();
   for(const {p,labels} of visible){
     const a=document.createElement('a');
     const id=String(p.msg||p.id||'');a.href=/^(?:w)?\d+$/.test(id)?'/news/'+id:'/';
     const tag=document.createElement('small');
     const time=new Date(p.at);tag.textContent=labels.map(t=>t.label).join(' · ')+(Number.isFinite(+time)?' · '+fmt.format(time):'');
     const title=document.createElement('b');title.textContent=window.shoumanHeadline?.(p)||String(p.text||'').split(/[\n.]/)[0];
     a.append(tag,title);a.addEventListener('click',e=>{
       if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||typeof window.shoumanRead!=='function')return;
       e.preventDefault();window.shoumanRead(p);
     });
     fragment.append(a);
   }
   results.replaceChildren(fragment);
 };
 const save=()=>{try{localStorage.setItem(prefsKey,JSON.stringify(Array.from(picked)));}catch{}limit=6;render();};
 buttons.forEach(b=>b.addEventListener('click',()=>{const id=b.dataset.myTopic;if(picked.has(id))picked.delete(id);else picked.add(id);save();}));
 reset.addEventListener('click',()=>{picked.clear();save();buttons[0]?.focus();});
 more.addEventListener('click',()=>{limit+=6;render();});
 if(picked.size)panel.open=true;
 render();window.addEventListener('shouman:posts',render);
})();
