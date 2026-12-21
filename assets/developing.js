(() => {
'use strict';
const slug=document.body.dataset.story;
const rules={
'beirut-port-investigation':{ids:['169283','169270','169241','169273','169290','169203','169196'],match:s=>/مرف[اأ] بيروت/.test(s)&&/قضائ|تحقيق|اتهام|توقيف|محاكم|البيطار/.test(s)},
'gaza-kidney-care':{ids:['169303','169131'],match:s=>/غز[ةه]/.test(s)&&/غسيل الكل[ىي]|زراع[ةه] الكل[ىي]|الفشل الكلوي|مرض[ىي] الكل[ىي]/.test(s)}
};
const config=rules[slug];if(!config)return;
const list=document.querySelector('#story-updates'),state=document.querySelector('#story-state');
const seen=new Set(config.ids);
const normalize=s=>String(s||'').normalize('NFKC').replace(/[\u064b-\u065fـ]/g,'').replace(/[أإآ]/g,'ا');
const format=new Intl.DateTimeFormat('ar-JO',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Amman'});
const create=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e};
let running=false,lastSuccess=false,signature='';
async function refresh(){
if(running||document.hidden)return;running=true;
try{
const response=await fetch('/posts.json',{cache:'no-cache'});if(!response.ok)throw Error('feed');
const data=await response.json();if(!Array.isArray(data.posts))throw Error('feed format');
const unique=new Set();
const rows=data.posts.filter(p=>p&&/^\d+$/.test(String(p.msg))&&!seen.has(String(p.msg))&&typeof p.text==='string'&&Number.isFinite(Date.parse(p.at))&&config.match(normalize(p.text))).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)).filter(p=>{const id=String(p.msg),key=normalize(p.text).replace(/[\p{P}\s]/gu,'');if(unique.has(id)||unique.has(key))return false;unique.add(id);unique.add(key);return true;}).slice(0,12);
const next=JSON.stringify(rows.map(p=>[p.msg,p.text,p.at]));if(next!==signature){
const fragment=document.createDocumentFragment();
for(const p of rows){const li=create('li'),t=create('time',format.format(new Date(p.at))),a=create('a','المنشور الأصلي على تلغرام');t.dateTime=new Date(p.at).toISOString();a.href='https://t.me/shoumanm/'+p.msg;a.target='_blank';a.rel='noopener noreferrer';const lines=p.text.split(/\n+/),heading=lines.shift();li.append(t,create('h3',heading));if(lines.length)li.append(create('p',lines.join('\n')));li.append(a);fragment.append(li);}
list.replaceChildren(fragment);signature=next;}
list.hidden=!rows.length;
state.textContent=rows.length?'من الموجز الحالي · تطابق موضوعي آلي، وليس تأكيدًا مستقلًا أو دمجًا تحريريًا.':'لا توجد تقارير مرتبطة إضافية في الموجز الحالي. المحطات المختارة محفوظة أعلاه.';
lastSuccess=true;
}catch{state.textContent=lastSuccess?'تعذر تحديث الموجز الآن. نعرض آخر نتائج التحميل.':'تعذر تحميل الموجز الآن. المحطات المختارة محفوظة أعلاه.';}finally{running=false;}
}
document.querySelector('#story-copy').addEventListener('click',async()=>{const status=document.querySelector('#story-share-status');try{await navigator.clipboard.writeText(location.origin+location.pathname);status.textContent='تم نسخ الرابط';}catch{status.textContent='انسخ الرابط من شريط العنوان';}});
refresh();setInterval(refresh,120000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
})();