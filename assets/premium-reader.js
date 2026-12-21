(() => {
'use strict';
if(window.shoumanPremiumReady)return;window.shoumanPremiumReady=true;
const $=s=>document.querySelector(s),el=(tag,cls,text)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(text)x.textContent=text;return x};
const get=key=>{try{return localStorage.getItem(key)}catch{return null}},put=(key,value)=>{try{localStorage.setItem(key,String(value))}catch{}};
if(!document.querySelector('link[href*="premium-reader.css"]')){const style=el('link');style.rel='stylesheet';style.href='/assets/premium-reader.css?v=2';document.head.append(style);}

// Device-only Arabic narration. No text leaves the site for a remote synthesis service.
let audioDispose=null;
const speedKey='shouman:listen-rate:v1',rates=[0.75,0.9,1,1.15,1.3];
function splitSpeech(value){
 const clean=String(value||'').replace(/https?:\/\/[^\s]+/gi,'').replace(/[\s\u00a0]+/g,' ').trim();
 const chunks=[];let part='';
 for(const word of clean.split(' ')){
   if(!word)continue;
   if(part&&part.length+word.length>190){chunks.push(part);part=''}
   if(word.length>190){if(part){chunks.push(part);part=''}for(let i=0;i<word.length;i+=190)chunks.push(word.slice(i,i+190));continue}
   part+=(part?' ':'')+word;
   if(part.length>=75&&/[.!؟؛،]$/.test(word)){chunks.push(part);part=''}
 }
 if(part)chunks.push(part);return chunks;
}
function installAudio(bar,source){
 const chunks=splitSpeech(source);if(!chunks.length)return;
 if(audioDispose)audioDispose();
 const area=el('section','listen-panel'),heading=el('h3','listen-title','استمع للخبر'),status=el('p','listen-status','الصوت العربي من جهازك عند توفره.'),buttons=el('div','listen-controls');
 area.setAttribute('aria-label','استمع للخبر');status.setAttribute('role','status');
 const play=el('button','listen-play','▶ استمع'),stop=el('button','listen-stop','إيقاف');
 play.type=stop.type='button';stop.disabled=true;
 const label=el('label','listen-rate-label','السرعة'),rate=el('select','listen-rate');
 const saved=Number(get(speedKey));rate.setAttribute('aria-label','سرعة القراءة');
 for(const n of rates){const opt=el('option','',String(n)+'×');opt.value=String(n);rate.append(opt)}
 rate.value=String(rates.includes(saved)?saved:1);
 label.append(rate);buttons.append(play,stop,label);area.append(heading,buttons,status);bar.after(area);
 const synth=window.speechSynthesis,Utterance=window.SpeechSynthesisUtterance;
 if(!synth||typeof Utterance!=='function'){play.disabled=true;rate.disabled=true;status.textContent='هذا المتصفح لا يدعم القراءة الصوتية.';return;}
 let mode='idle',index=0,run=0,utterance=null,voice=null;
 function arabicVoice(){
   const choices=synth.getVoices().filter(v=>/^ar(?:[-_]|$)/i.test(v.lang||'')&&v.localService===true);
   return choices.find(v=>/^ar[-_]jo$/i.test(v.lang))||choices.find(v=>/^ar[-_]sa$/i.test(v.lang))||choices[0]||null;
 }
 function display(message){
   play.textContent=mode==='playing'?'Ⅱ إيقاف مؤقت':mode==='paused'?'▶ استئناف':'▶ استمع';
   play.setAttribute('aria-label',mode==='playing'?'إيقاف القراءة مؤقتاً':mode==='paused'?'استئناف القراءة الصوتية':'استمع للخبر');
   stop.disabled=mode==='idle';
   if(message)status.textContent=message;
 }
 function cancel(){run++;utterance=null;try{synth.cancel()}catch{}}
 function reset(message){const active=mode!=='idle';mode='idle';if(active)cancel();index=0;display(message||'الصوت العربي من جهازك عند توفره.');}
 function speak(){
   if(mode!=='playing')return;
   if(index>=chunks.length){mode='idle';index=0;utterance=null;display('انتهت قراءة الخبر.');return}
   const id=++run;let u;
   try {u=new Utterance(chunks[index]);u.lang=voice.lang;u.voice=voice;u.rate=Number(rate.value)||1;}catch{reset('تعذر بدء القراءة الصوتية.');return}
   utterance=u;
   u.onstart=()=>{if(id===run&&mode==='playing')display('جارٍ قراءة المقطع '+(index+1)+' من '+chunks.length);};
   u.onend=()=>{if(id!==run||mode!=='playing')return;utterance=null;index++;speak();};
   u.onerror=()=>{if(id===run&&mode==='playing')reset('تعذرت القراءة. جرّب مرة أخرى أو تحقق من إعدادات الصوت العربي.');};
   display('جارٍ بدء القراءة…');
   try{synth.speak(u)}catch{reset('تعذر بدء القراءة الصوتية.');}
 }
 play.onclick=()=>{
   if(mode==='playing'){mode='paused';cancel();display('توقفت مؤقتاً. الاستئناف من بداية المقطع الحالي.');return}
   try{voice=arabicVoice()}catch{voice=null}
   if(!voice){display('لا يتوفر صوت عربي محلي. فعّل صوتاً عربياً في إعدادات الجهاز ثم جرّب مجدداً.');return}
   mode='playing';speak();
 };
 stop.onclick=()=>reset('توقفت القراءة.');
 rate.onchange=()=>{put(speedKey,rate.value);if(mode==='playing'){cancel();speak()}};
 audioDispose=()=>{reset();audioDispose=null};
}

const sizeKey='shouman:reader-size:v1',focusKey='shouman:reader-focus:v1',sizes=[18,20,22,25,28];let level=sizes.includes(Number(get(sizeKey)))?sizes.indexOf(Number(get(sizeKey))):1;let focus=get(focusKey)==='1';
function controls(root,insertBefore,spokenText){
 if(!root||!insertBefore)return;
 const bar=el('div','premium-controls');bar.setAttribute('role','group');bar.setAttribute('aria-label','خيارات القراءة');
 const smaller=el('button','','أ−'),larger=el('button','','أ+'),label=el('span','size-label','حجم الخط'),output=el('output','',''),toggle=el('button','focus-toggle','وضع التركيز');
 for(const btn of [smaller,larger,toggle])btn.type='button';
 smaller.setAttribute('aria-label','تصغير خط المقال');larger.setAttribute('aria-label','تكبير خط المقال');output.setAttribute('aria-live','polite');
 const apply=()=>{root.style.setProperty('--pr-size',sizes[level]+'px');root.classList.toggle('pr-focus',focus);toggle.setAttribute('aria-pressed',String(focus));toggle.textContent=focus?'إنهاء التركيز':'وضع التركيز';output.textContent=new Intl.NumberFormat('ar').format(sizes[level]);smaller.disabled=level===0;larger.disabled=level===sizes.length-1;};
 smaller.onclick=()=>{level=Math.max(0,level-1);put(sizeKey,sizes[level]);apply()};larger.onclick=()=>{level=Math.min(sizes.length-1,level+1);put(sizeKey,sizes[level]);apply()};toggle.onclick=()=>{focus=!focus;put(focusKey,focus?'1':'0');apply()};
 bar.append(label,smaller,output,larger,toggle);insertBefore.before(bar);apply();installAudio(bar,spokenText);
}
const reader=$('#reader'),prior=window.shoumanAfterRead;
window.addEventListener('pagehide',()=>{if(audioDispose)audioDispose()});
if(reader)reader.addEventListener('close',()=>{if(audioDispose)audioDispose()});
if(reader){window.shoumanAfterRead=(p,body)=>{if(typeof prior==='function')try{prior(p,body)}catch{};const anchor=body.querySelector('img,p,.save');if(anchor)controls(reader,anchor,p?.text||body.querySelector('h2')?.textContent);};}
const article=$('main.st');if(article){article.classList.add('pr-article');const anchor=article.querySelector('article figure, article .tgpost, article .txt, article .x-share, article .follow');if(anchor)controls(article,anchor,[article.querySelector('article h1')?.textContent, ...Array.from(article.querySelectorAll('article .txt p')).map(p=>p.textContent)].filter(Boolean).join('. '));}
const panel=$('#smart-brief');if(!panel)return;
const list=$('#brief-list'),state=$('#brief-status'),done=$('#brief-done'),more=$('#brief-more'),key='shouman:brief-edition:v1';
let baseline=Number(get(key))||0,latest=0,limit=3,signature='';
const fmt=new Intl.DateTimeFormat('ar-JO',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Amman'});
const nf=new Intl.NumberFormat('ar-JO');
const fold=s=>String(s||'').normalize('NFKC').replace(/[أإآ]/g,'ا').replace(/[\u064b-\u065fـ]/g,'');
const headline=p=>window.shoumanHeadline?.(p)||String(p.text||'').split(/\n|\.\s/)[0].trim();
const topics=[['الأردن',/الاردن|اردني|عمان|اربد|الزرقاء|العقبة|مجلس النواب الاردني/],['فلسطين',/فلسطين|غزة|القدس|الضفة الغربية|نابلس|خان يونس/],['المنطقة',/لبنان|بيروت|سوريا|سوري|اليمن|العراق|السعودي|ايران|طهران|تركيا|مصر|هرمز/],['العالم',/امريك|اميرك|ترامب|اوروب|روسيا|اوكران|الصين|فرنسا|بريطان|المانيا/]];
const topic=p=>topics.find(t=>t[0]==='الأردن'||t[0]==='فلسطين'?(window.shoumanQuality?.mentions({text:headline(p)},t[0]==='الأردن'?'jo':'ps')??t[1].test(fold(headline(p)))):t[1].test(fold(headline(p))))?.[0]||'أخبار';
const significant=/قرار|اعلن|اتفاق|محاكم|توقيف|حكم|تحذير|اضراب|استقال|انتخاب|مفاوض|فتح|اغلاق|انفجار|قصف|هجوم/i;
const tokens=s=>new Set(fold(s).match(/[\p{L}\p{N}]{4,}/gu)||[]);
function similar(a,b){return window.shoumanQuality?.duplicate(a,b)??(fold(a.text)===fold(b.text));}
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
/* English edition: enhance the production language label without changing other homepage controls. */
(() => {
'use strict';
if(location.pathname!=='/' && location.pathname!=='/index.html')return;
function link(cls){
  const a=document.createElement('a');
  a.className=cls;a.href='/en/';a.lang='en';a.dir='ltr';a.hreflang='en';
  a.setAttribute('aria-label','Switch to English');a.textContent='English ↔';
  return a;
}
function install(){
  const nav=document.getElementById('main-nav'), original=nav?.querySelector('span.language');
  if(!original||document.getElementById('sl-english-mobile'))return;
  const style=document.createElement('style');
  style.textContent=`.sl-english-desktop{white-space:nowrap;direction:ltr;color:inherit;font:700 13px system-ui,sans-serif;text-decoration:none}.sl-english-desktop:hover{border-color:#fff}.sl-english-link:focus-visible,.sl-english-desktop:focus-visible{outline:2px solid #fff;outline-offset:3px}.sl-english-mobile{display:none}@media(max-width:1000px){#main-nav .sl-english-desktop{display:none!important}.sl-english-mobile{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:4px 12px;min-height:48px;background:#101621;border-top:1px solid #ffffff18;color:#bec1c9}.sl-english-link{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 16px;border:1px solid #ffffff55;border-radius:8px;color:#fff;background:#ffffff0c;text-decoration:none;font:700 14px system-ui,sans-serif;white-space:nowrap}}`;
  document.head.append(style);
  original.replaceWith(link('language sl-english-desktop'));
  const row=document.createElement('div');
  row.className='sl-english-mobile';row.id='sl-english-mobile';row.setAttribute('aria-label','لغة الموقع');
  const current=document.createElement('span');current.lang='ar';current.textContent='العربية';
  row.append(current,link('sl-english-link'));nav.after(row);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();
