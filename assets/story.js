// Shared articles: use the same story tools and media rules as the home reader.
(async()=>{
 // Generated pages may have an attribution-only first line. Make the headline a complete source statement.
 const h1=document.querySelector('article h1'), first=document.querySelector('article .txt p');
 if(h1&&first&&/[:：]\s*$/.test(h1.textContent.trim())&&first.textContent.trim()){
   const headline=h1.textContent.trim()+' '+first.textContent.trim();
   h1.textContent=headline;document.title=headline+' | شومان لايف';
   for(const name of ['og:title','twitter:title']){
     const meta=document.querySelector('meta[property="'+name+'"],meta[name="'+name+'"]');
     if(meta)meta.content=headline;
   }
   const schema=document.querySelector('script[type="application/ld+json"]');
   try{if(schema){const data=JSON.parse(schema.textContent);if(data['@type']==='NewsArticle'){data.headline=headline;schema.textContent=JSON.stringify(data)}}}catch{}
 }
 const desk=document.createElement('script');desk.src='/assets/news-desk.js?v=1';document.head.append(desk);
 const premium=document.createElement('script');premium.src='/assets/premium-reader.js?v=3';document.head.append(premium);
 const css=document.createElement('link');css.rel='stylesheet';css.href='/assets/story-tools.css?v=1';document.head.append(css);
 if(!window.shoumanStoryTools)await new Promise(resolve=>{const script=document.createElement('script');script.src='/assets/story-tools.js?v=4';script.onload=script.onerror=resolve;document.head.append(script)});
 const tool=window.shoumanStoryTools,box=document.getElementById('more'),article=document.querySelector('article');if(!box||!article)return;
 const here=location.pathname.split('/').filter(Boolean).pop()?.replace(/\.html$/,'')||'';
 // A source image is displayed only if it belongs to this exact post. Existing real media takes precedence.
 if(/^\d+$/.test(here)&&!article.querySelector('figure,.tgpost')){
   const showOriginal=async()=>{
     await window.shoumanSourceMedia?.load();
     const url=window.shoumanSourceMedia?.photo({msg:here});
     if(!url||article.querySelector('figure,.tgpost'))return;
     const figure=document.createElement('figure'),img=document.createElement('img'),cap=document.createElement('figcaption');
     img.alt='';img.decoding='async';img.referrerPolicy='no-referrer';img.onerror=()=>figure.remove();img.src=url;
     cap.textContent='صورة من المنشور الأصلي';figure.append(img,cap);
     article.querySelector('h1')?.after(figure);
   };
   if(window.shoumanSourceMedia)showOriginal();
   else{const script=document.createElement('script');script.src='/assets/source-media.js?v=1';script.onload=showOriginal;document.head.append(script);}
 }
 let rows=[];
 const controller=new AbortController(),deadline=setTimeout(()=>controller.abort(),4500);
 try{const res=await fetch('/posts.json',{cache:'default',signal:controller.signal});if(res.ok){const data=await res.json();rows=Array.isArray(data.posts)?data.posts:[]}}catch{}finally{clearTimeout(deadline)}
 const p=rows.find(p=>String(p.msg||p.id)===here)||{id:here,msg:/^\d+$/.test(here)?here:'',text:[article.querySelector('h1')?.textContent,...Array.from(article.querySelectorAll('.txt p')).map(x=>x.textContent)].filter(Boolean).join('\n'),at:document.querySelector('meta[property="article:published_time"]')?.content};
 if(!tool)return;
 const follow=tool.followButton(p,()=>rows);article.append(follow);
 const section=tool.relatedCards(p,rows);
 if(section){article.append(section);const label=document.querySelector('aside h2');if(label)label.textContent='أخبار ذات صلة';}
 const selected=section?tool.related(p,rows,5):rows.filter(q=>String(q.msg||q.id)!==here).slice(0,5);
 for(const q of selected){const id=String(q.msg||q.id);if(!/^(?:w)?\d+$/.test(id))continue;const a=document.createElement('a');a.href='/news/'+id;const media=tool.matchMedia(q,rows);if(media){const img=document.createElement('img');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.src=media.url;img.onerror=()=>img.remove();a.append(img)}const t=document.createElement('div'),b=document.createElement('b');b.textContent=tool.headline(q);b.style.display='block';b.style.overflow='visible';t.append(b);if(media?.related){const s=document.createElement('small');s.textContent='صورة من تغطية الخبر';t.append(s)}a.append(t);box.append(a)}
})();

;(function(){try{if(document.getElementById('sl-onair-js'))return;var s=document.createElement('script');s.id='sl-onair-js';s.defer=true;s.src='/assets/onair.js?v=2';document.head.appendChild(s)}catch(e){}})();

// Dec 25, 2026: older story pages link the old Facebook page in the footer; send those to the current one.
document.querySelectorAll('a[href*="facebook.com/678153468725816"]').forEach(a => { a.href = 'https://www.facebook.com/profile.php?id=61576618283696'; });
