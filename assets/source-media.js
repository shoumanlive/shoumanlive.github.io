/* One small static lookup; never scrape Telegram from a visitor's browser. */
(() => {
'use strict';
if(window.shoumanSourceMedia)return;
let entries={},requested=null;
const permitted=url=>{
 try{
  const u=new URL(url),h=u.hostname.toLowerCase();
  return u.protocol==='https:'&&!u.username&&!u.password&&(!u.port||u.port==='443')&&
    ['telesco.pe','cdn-telegram.org','telegram-cdn.org'].some(d=>h===d||h.endsWith('.'+d))&&!u.pathname.includes('userpic');
 }catch{return false}
};
const photo=p=>{
 const k=String(p?.msg||p?.id||'');
 if(!/^\d+$/.test(k))return '';
 const row=entries[k];
 return row&&Date.now()/1000-Number(row.checkedAt)<18*3600&&permitted(row.url)?row.url:'';
};
function load(){
 if(requested)return requested;
 requested=(async()=>{
  const c=new AbortController(),t=setTimeout(()=>c.abort(),3500);
  try{const r=await fetch('/assets/source-media-index.json',{signal:c.signal});if(r.ok){const data=await r.json();entries=data?.entries&&typeof data.entries==='object'?data.entries:{};window.dispatchEvent(new Event('shouman:source-media'));}}catch{}finally{clearTimeout(t)}
 })();
 return requested;
}
window.shoumanSourceMedia={photo,load};
load();
})();