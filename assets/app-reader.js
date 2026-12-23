(() => {
 'use strict';
 const dock=document.querySelector('.app-dock');
 const updateDock=()=>{
   if(!dock)return;
   const hash=location.hash||'#top';
   const active=['#interviews','#analysis'].includes(hash)?'#mustafa':hash;
   dock.querySelectorAll('a').forEach(a=>{
     if(a.getAttribute('href')===active)a.setAttribute('aria-current','location');
     else a.removeAttribute('aria-current');
   });
 };
 window.addEventListener('hashchange',updateDock);
 updateDock();
 const prevHook=window.shoumanAfterRead;
 window.shoumanAfterRead=(p,body)=>{
   if(typeof prevHook==='function')prevHook(p,body);
   // Give initial focus to the headline, not the close button. The close button
   // remains in normal tab order for keyboard users.
   const headline=body.querySelector('h2');
   if(headline){
     headline.tabIndex=-1;
     headline.setAttribute('autofocus','');
     queueMicrotask(()=>{
       if(headline.isConnected&&document.querySelector('#reader')?.open)
         headline.focus({preventScroll:true});
     });
   }
   const all=Array.isArray(window.shoumanPosts)?window.shoumanPosts:[];
   const index=all.findIndex(item=>String(item.id)===String(p.id));
   if(index<0||all.length<2)return;
   const panel=document.createElement('div');
   panel.className='app-story-nav';
   panel.setAttribute('role','navigation');
   panel.setAttribute('aria-label','تصفح الأخبار');
   const create=(item,label)=>{
     const b=document.createElement('button');b.type='button';
     const caption=document.createElement('span');caption.textContent=label;
     b.append(caption);
     if(!item){b.disabled=true;return b;}
     const title=document.createElement('b');
     title.textContent=window.shoumanHeadline?.(item)||String(item.text||'').split(/\n+/)[0].trim();
     b.append(title);
     b.addEventListener('click',()=>{
       if(typeof window.shoumanRead==='function'){
         window.shoumanRead(item);

       }
     });
     return b;
   };
   panel.append(create(all[index-1],'الأحدث →'),create(all[index+1],'← التالي'));
   const related=body.querySelector('.ed-related');
   if(related)related.before(panel);else body.append(panel);
 };
})();
