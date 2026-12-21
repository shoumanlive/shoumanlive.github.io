// Reader features are local only: reuse the existing news array, never issue an API request.
(() => {
 'use strict';
 const stop=new Set('على في من عن إلى الى ان أن إن مع بعد قبل خلال حيث هذا هذه ذلك التي الذي قال قالت أعلنت أعلن بشأن حول كما بين لدى اليوم أمس عاجل المزيد عدد بشكل وفق بحسب مصادر مصدر تقرير جديد آخر عليه عليها لها له كان كانت تكون حتى ضد تم وقد قد ما لا لم لن'.split(' '));
 const words=text=>new Set(String(text||'').normalize('NFKC').replace(/[\u064b-\u065fـ]/g,'').replace(/[أإآ]/g,'ا').toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)?.filter(w=>!stop.has(w))||[]);
 const title=p=>String(p.text||'').split(/[\n.]/)[0].trim().slice(0,135);
 const key=p=>String(p.msg||p.id||'');
 const path=p=>/^\d+$/.test(p.msg||'')?'/news/'+p.msg:/^w\d+$/.test(String(p.id||''))?'/news/'+p.id:'https://t.me/shoumanm';
 const node=(tag,cl,text)=>{const n=document.createElement(tag);if(cl)n.className=cl;if(text)n.textContent=text;return n;};
 const previous=window.shoumanAfterRead;
 window.shoumanAfterRead=(p,body)=>{
  if(typeof previous==='function'){try{previous(p,body)}catch{}}
  if(!body||!p)return;
  const tokens=words(title(p)+' '+String(p.text||'').slice(0,500));
  const candidates=(window.shoumanPosts||[]).filter(q=>key(q)!==key(p)).map((q,i)=>{
   const match=[...words(title(q))].filter(w=>tokens.has(w));
   return {q,i,score:match.length};
  });
  const related=candidates.filter(x=>x.score>=2).sort((a,b)=>b.score-a.score||a.i-b.i).slice(0,4);
  const selected=related.length>=2?related:candidates.slice(0,4);
  if(!selected.length)return;
  const section=node('section','ed-related');section.append(node('h3','',related.length>=2?'أخبار ذات صلة':'آخر الأخبار'));
  const list=node('div','ed-related-list');
  for(const {q} of selected){
   const a=node('a','ed-related-link');a.href=path(q);
   a.append(node('span','',title(q)));
   if(q.video)a.append(node('small','','فيديو'));
   a.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||typeof window.shoumanRead!=='function')return;e.preventDefault();window.shoumanRead(q);});
   list.append(a);
  }
  section.append(list);body.append(section);
 };
 const banner=document.getElementById('reader-update'),count=document.getElementById('reader-update-count'),dismiss=document.getElementById('reader-update-dismiss');
 if(!banner||!count||!dismiss)return;
 const storage='shouman:reader-last-edition';
 let baseline=0,latest=0;
 try{baseline=Number(localStorage.getItem(storage)||0)||0}catch{}
 const update=()=>{
  const posts=(window.shoumanPosts||[]);if(!posts.length)return;
  const times=posts.map(p=>Date.parse(p.at)||0).filter(x=>x>0);
  if(!times.length)return;
  latest=Math.max(latest,...times);
  if(!baseline){baseline=latest;banner.hidden=true;return;}
  const n=posts.filter(p=>(Date.parse(p.at)||0)>baseline).length;
  count.textContent=n===1?'خبر جديد':new Intl.NumberFormat('ar').format(n)+' أخبار جديدة';
  banner.hidden=!n;
 };
 const remember=()=>{if(latest)try{localStorage.setItem(storage,String(latest))}catch{}};
 dismiss.addEventListener('click',()=>{baseline=latest;remember();banner.hidden=true;});
 window.addEventListener('shouman:posts',update);window.addEventListener('pagehide',remember);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)remember()});
 update();
})();
