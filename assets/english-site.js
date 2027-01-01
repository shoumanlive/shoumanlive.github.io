(()=>{"use strict";
const $=id=>document.getElementById(id), make=(tag,text,cls)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(cls)el.className=cls;return el};
const groups={all:"All news",jo:"Jordan",ps:"Palestine",region:"Middle East",world:"World"};
let englishMedia={},edition=null,media={},transcripts={},photoOwners=new Map(),topic="all",visible=9,savedOnly=false,openId="";
let bookmarks=new Set();try{bookmarks=new Set(JSON.parse(localStorage.getItem("sl:en:saved")||"[]"))}catch{}
function slFix(t){return t.replace(/^(Breaking:)\s*[»«][»«\s]*/,"$1 ").replace(/^[»«\s]+/,"").replace(/\b(?:Kamalin|Kamelin|Makamleen|Mekamleen|Mukamilin|Mukammilin)\b/gi,"Mekameleen").replace(/«\s*Last words?\s*»|\bLast words\b/gi,"«Akher Kalam»").replace(/\bOsama (?:Jawish|Jaweesh|Gawish)\b/gi,"Osama Gaweesh").replace(/\bthe media(?:man)? (Osama|Mohamed|Muhammad|Mohammed)\b/gi,"presenter $1").replace(/\bgovernment fence\b/gi,"Grand Serail").replace(/\bIsrael Air\b/g,"Israeli warplanes").replace(/\bMustafa (?:Shuman|Schuman|Shoman)\b/gi,"Mustafa Shouman").replace(/\bDr\.?\s+(?=Mustafa)/g,"").replace(/\bDoctor\s+(?=Mustafa)/g,"")}
const clean=s=>slFix(String(s||"").replace(/&apos;|&#39;/g,"'").replace(/&quot;/g,'"').replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/^\s*[:\s🚨🔴]+/u,"").trim());
// "Breaking" is decided by the builder from the Arabic story; it fades after 6 hours.
const urgent=p=>/^Breaking:/i.test(clean(p.text||""))&&Date.now()-Date.parse(p.at)<6*3600000;
const title=p=>{const t=clean(p.text||p.title).split(/\n+/)[0].replace(/\.$/,"");return urgent(p)?t:t.replace(/^Breaking:\s*/i,"")};
const plain=p=>title(p).replace(/^Breaking:\s*/i,"");
const id=p=>String(p.msg||p.id||p.key||"");
const original=p=>p.key&&/^\d+$/.test(String(p.msg))?"https://t.me/shoumanm/"+p.msg:/^(?:w)?\d+$/.test(id(p))?"/news/"+id(p):"https://t.me/shoumanm";
function exactSource(p){try{const u=new URL(String(p.id||""));if(u.protocol!=="https:"||u.hostname!=="t.me"||u.username||u.password||u.port||!/^\/[A-Za-z0-9_]{3,64}\/\d+\/?$/.test(u.pathname))return"";u.search="";u.hash="";return u.href}catch{return""}}
function safePhoto(url){try{const u=new URL(url);if(u.protocol!=="https:"||u.username||u.password||u.port&&u.port!=="443")return"";u.hash="";return u.href}catch{return""}}
function suppliedPhoto(p){return p.real!==false?safePhoto(p.photo||p.thumbnail||p.poster):""}
function recoveredPhoto(p){const r=media[p.msg];if(!r||Date.now()/1000-Number(r.checkedAt)>18*3600||Date.now()/1000<Number(r.checkedAt))return"";return safePhoto(r.url)}
function ownPhotos(){photoOwners=new Map();for(const p of edition.posts){const url=suppliedPhoto(p);if(url&&!photoOwners.has(url))photoOwners.set(url,id(p))}for(const p of edition.posts){const url=recoveredPhoto(p);if(url&&!photoOwners.has(url))photoOwners.set(url,id(p))}}
const photo=p=>{const url=suppliedPhoto(p)||recoveredPhoto(p);return url&&photoOwners.get(url)===id(p)?url:""};
function category(p){return topicOf(clean(p.text).split(/\n+/)[0])||topicOf(clean(p.text))||"world"}
function topicOf(text){const t=text.toLowerCase();if(/\b(jordan|amman|jordanian)\b/.test(t))return"jo";if(/\b(palestine|gaza|west bank|jerusalem|palestinian)\b/.test(t))return"ps";if(/\b(iran|iraq|syria|lebanon|lebanese|yemen|yemeni|iranian|iranians|iraqi|syrian|egyptian|hormuz|oman|sudan|saudi|egypt|middle east)\b/.test(t))return"region";return""}
function link(label,url){const a=make("a",label);a.href=url;if(url.startsWith("https:")){a.target="_blank";a.rel="noopener noreferrer"}return a}
function date(p){if(!p.at)return"";const d=new Date(p.at);return Number.isNaN(+d)?"":new Intl.DateTimeFormat("en-US",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Amman"}).format(d)+" (Amman)"}
function img(p){const url=photo(p);if(!url)return null;const i=make("img");i.src=url;i.alt="";i.loading="lazy";i.onerror=()=>i.remove();i.onload=()=>{if(i.naturalWidth>i.naturalHeight*2.6)i.remove()};return i}
// Match a recording by its exact ID or a reviewed archive key. Never infer from a title.
function recordings(){
 const matches=new Map(), seen=new Set(), clips=[];
 for(const [yt,t] of Object.entries(transcripts)){
  if(!/^[a-zA-Z0-9_-]{11}$/.test(yt)||!t?.segments?.length)continue;
  for(const k of [yt,...(t.sourceKeys||[])])matches.set(k,{yt,t});
 }
 for(const p of edition.interviews){
  const match=matches.get(p.yt||p.key);
  if(!match){
   // These old streams were removed or point to another program.
   const unavailable=["zFE5HR_W2-E","8lAy0463Iyg","Ki0nS5Flo7M","XvHblGGF4-Q","FYfCkPBhzTA","sfsfuk0ynBg"].includes(p.yt);
   clips.push(unavailable?{...p,yt:""}:p);
   continue;
  }
  const {yt,t}=match;
  if(seen.has(yt))continue;
  seen.add(yt);
  clips.push({...p,yt,title:t.title||p.title,hasText:true});
 }
 return clips;
}
function transcriptPanel(box,p,yt){
 const panel=make("section",undefined,"transcript");
 panel.append(make("h3","English transcript"));
 const t=transcripts[yt||p.key];
 if(!yt||!t?.segments?.length){
  panel.append(make("p","No English transcript is available for this recording yet.","muted"));
  box.append(panel);return;
 }
 const source=t.sourceLanguage==="ar"?"AI translation of automatic Arabic captions":"Automatic English captions";
 panel.append(make("p",source+" · "+(t.provider||"YouTube")+". Names and wording may be inaccurate. Statements reflect the speakers’ views.","muted"));
 const rows=make("div",undefined,"cues");
 for(const seg of t.segments){
  if(typeof seg.text!=="string")continue;
  const row=make("p");
  if(Number.isSafeInteger(seg.start)&&seg.start>=0&&seg.time){
   const seek=make("button",seg.time);
   seek.type="button";
   seek.setAttribute("aria-label","Play from "+seg.time);
   seek.onclick=()=>{
    const frame=box.querySelector("iframe");
    if(!frame)return;
    const u=new URL(frame.src);
    u.searchParams.set("start",String(seg.start));u.searchParams.set("autoplay","1");
    frame.src=u.href;
    frame.scrollIntoView({block:"center"});
   };
   row.append(seek);
  }
  row.append(document.createTextNode(seg.text));rows.append(row);
 }
 panel.append(rows);box.append(panel);
}
function translatedMedia(p,box){
 const entry=englishMedia[p.msg];
 if(!entry||!entry.hash||entry.hash!==p.sourceHash||p.key)return;
 if(entry.summary){
  const image=box.querySelector("details img");
  if(image){image.alt=entry.summary;image.parentElement.append(make("p","English headline: "+entry.summary))}
 }
 if(entry.image)box.append(make("h3","Image text · Automatic translation"),make("p",entry.image));
 if(!p.video||!Array.isArray(entry.cues)||!entry.cues.length)return;
 const url=safePhoto(entry.video);
 const valid=url&&/(^|\.)(telesco\.pe|cdn-telegram\.org|telegram-cdn\.org)$/.test(new URL(url).hostname);
 const panel=make("details"),content=make("div",undefined,"cues");
 panel.append(make("summary","English transcript · Automatic"),content);
 let player=null,track;
 if(valid){
  player=make("video");player.controls=true;player.playsInline=true;player.preload="metadata";player.src=url;
  player.style.width="100%";player.style.maxHeight="55vh";
  box.append(player);
  if(typeof VTTCue==="function"){track=player.addTextTrack("subtitles","English","en");track.mode="showing"}
  player.onerror=()=>{player.hidden=true;panel.open=true;for(const b of content.querySelectorAll("button"))b.disabled=true};
 }
 for(const cue of entry.cues){
  const [start,end,line]=cue;
  if(!Number.isFinite(start)||start<0||!Number.isFinite(end)||end<=start||typeof line!=="string")continue;
  if(track)track.addCue(new VTTCue(start,end,line.replace(/&/g,"&amp;").replace(/</g,"&lt;")));
  const row=make("p"),time=Math.floor(start/60)+":"+String(Math.floor(start%60)).padStart(2,"0");
  if(player){
   const seek=make("button",time);seek.type="button";
   seek.onclick=()=>{player.currentTime=start;player.play().catch(()=>{});player.scrollIntoView({block:"center"})};row.append(seek);
  }
  row.append(document.createTextNode(line));content.append(row);
 }
 box.append(panel);
}
function open(p,video=false){const box=$("reader-content");box.replaceChildren();openId=id(p);const h=make("h2",title(p));h.id="reader-title";box.append(h);if(date(p))box.append(make("p",date(p),"muted"));
const yt=/^[A-Za-z0-9_-]{11}$/.test(p.yt||"")?p.yt:"";
if(video&&yt){const f=make("iframe");f.title="Mustafa Shouman interview";f.src="https://www.youtube-nocookie.com/embed/"+encodeURIComponent(yt)+"?playsinline=1&cc_load_policy=1&cc_lang_pref=en";f.allow="autoplay; encrypted-media; picture-in-picture; fullscreen";f.allowFullscreen=true;box.append(f)}
else {const i=img(p);if(i){const d=make("details");d.append(make("summary","View original image"),i);box.append(d)}}
if(p.text&&clean(p.text).includes("\n"))box.append(make("p",clean(p.text).split(/\n+/).slice(1).join("\n")));translatedMedia(p,box);
const a=make("div",undefined,"reader-actions");if(!p.key)a.append(link("Read Arabic original",original(p)));if(p.msg&&/^\d+$/.test(p.msg))a.append(link(p.video?"Watch original video on Telegram":"Original Telegram post","https://t.me/shoumanm/"+p.msg));
const upstream=exactSource(p);if(upstream&&upstream!=="https://t.me/shoumanm/"+p.msg)a.append(link("Original upstream post",upstream));
if(video&&yt)a.append(link("Watch on YouTube","https://www.youtube.com/watch?v="+yt));
if(!video){const b=make("button",bookmarks.has(openId)?"Remove from saved":"Save article");b.type="button";b.onclick=()=>{if(bookmarks.has(openId))bookmarks.delete(openId);else bookmarks.add(openId);try{localStorage.setItem("sl:en:saved",JSON.stringify([...bookmarks]))}catch{}b.textContent=bookmarks.has(openId)?"Remove from saved":"Save article";if(savedOnly)renderNews()};a.append(b)}
box.append(a);if(video&&p.key)transcriptPanel(box,p,yt);else box.append(make("p",p.translationStatus==="edited"?"AI-edited English translation; not human-verified. Refer to the Arabic original.":"Machine-translated edition. Refer to the original for accuracy.","muted"));$("reader").showModal();$("reader").scrollTop=0}
function fileImg(p){if(!/^\d+$/.test(String(p.msg||"")))return null;const i=make("img");i.src="https://n8n-150-136-33-164.sslip.io/webhook/site-photo?m="+p.msg;i.alt="";i.loading="lazy";i.onerror=()=>i.remove();return i}
function card(p,video=false){const c=make("article",undefined,"card"),i=p.key?img(p)||fileImg(p):(photo(p)?null:fileImg(p));if(i)c.append(i);else if(!p.key){const hot=urgent(p);if(photo(p))c.classList.add("dispatch");c.dataset.tone=hot?"breaking":category(p);c.append(make("span",(hot?"Breaking":groups[category(p)])+(p.video?"  •  Video":""),"desk"))}const h=make("h3"),b=make("button",plain(p));b.type="button";b.onclick=()=>open(p,video);h.append(b);c.append(h);if(p.hasText)c.append(make("span","Watch with English transcript","has-transcript"));if(p.text){const excerpt=clean(p.text).split(/\n+/).slice(1).join(" ").trim();if(excerpt)c.append(make("p",excerpt.length>160?excerpt.slice(0,157)+"…":excerpt))}if(date(p)){const time=make("time",date(p));time.dateTime=p.at;c.append(time)}return c}
function renderNews(){if(!edition)return;const q=$("search").value.trim().toLowerCase();const list=q||savedOnly||topic!=="all"?edition.posts:edition.posts.slice(1).filter(x=>id(x)!==id(edition.posts[0])&&title(x).toLowerCase()!==title(edition.posts[0]).toLowerCase());const p=list.filter(x=>(topic==="all"||category(x)===topic)&&(!q||clean(x.text).toLowerCase().includes(q))&&(!savedOnly||bookmarks.has(id(x))));
$("news").replaceChildren(...p.slice(0,visible).map(x=>card(x)));if(!p.length&&(q||savedOnly||topic!=="all"||!edition.posts.length))$("news").append(make("p","No matching translated stories.","muted"));$("more").hidden=visible>=p.length}

function showLineup(){
 const list=$("lineup");if(!list)return;
 list.replaceChildren(...edition.posts.filter(p=>p.video).slice(0,5).map(p=>{
 const b=make("button",title(p).replace(/^Breaking:\s*/i,""));b.type="button";b.onclick=()=>open(p,true);return b;
 }));
}
function setupBroadcast(){
 const stage=$("stage");if(!stage)return;
 const api="https://n8n-150-136-33-164.sslip.io/webhook/site-";
 const hosts={facebook:["facebook.com","fb.watch"],youtube:["youtube.com","youtu.be"],telegram:["t.me","telegram.me"],tiktok:["tiktok.com"],x:["x.com","twitter.com"]};
 let replay={url:"https://www.tiktok.com/@mustafa.shouman8",platform:"tiktok",title:""},live=null,current="",playing=false,stamp=0,pendingLive=false,lastRelay=null,relaySource="",relaySeen=0;
 function valid(v){try{const u=new URL(safePhoto(v.url));return hosts[v.platform]?.some(h=>u.hostname===h||u.hostname.endsWith("."+h))}catch{return false}}
 function draw(){
  const v=live||replay;
  let relay=live&&live.platform==="tiktok"?window.ShoumanLiveRelay?.normalize(live.relay_hls_url):null;
  if(relay){lastRelay=relay;relaySource=v.url;relaySeen=stamp}
  else if(live&&live.platform==="tiktok"&&relaySource===v.url&&Date.now()-relaySeen<60000)relay=lastRelay;
  else{lastRelay=null;relaySource="";relaySeen=0}
  const key=String(!!live)+v.url+"|"+(!live&&v.photo?1:0)+"|"+(relay||"");
  if(key===current||playing&&!live&&current.startsWith("false"))return;
  current=key;playing=false;
  window.ShoumanLiveRelay?.clear();
  const label=live?"Live now":"Latest video",headline=live?"Mustafa Shouman live":"Mustafa Shouman";
  const name=v.url.includes("/4566931676888116/")?"Social Security":/^[\x20-\x7e]{2,95}$/.test(v.title||"")?v.title:"";
  $("feature-title").textContent=headline+(name?" · "+name:"");
  if(replay.platform==="facebook")$("fb-source").href=replay.url;
  const b=make("button"),img=make("img"),src=safePhoto(v.photo);
  b.type="button";b.setAttribute("aria-label","Watch "+headline);
  if(src){img.alt="";img.referrerPolicy="no-referrer";img.onerror=()=>img.remove();img.src=src;b.append(img)}
  b.append(make("b","▶"),make("span",live?"Watch live":"Watch video"));
  stage.replaceChildren(b,make("em",label));
  if(relay){
   const holder=make("div");holder.className="sl-relay-stage";
   stage.replaceChildren(holder,make("em","Live now"));
   window.ShoumanLiveRelay.mount(holder,relay,()=>{
    if(current===key)stage.replaceChildren(b,make("em",label));
   });
  }
  b.onclick=()=>{
   const u=new URL(v.url),yt=u.searchParams.get("v")||u.pathname.split("/").filter(Boolean).pop();
   const tall=img.naturalWidth?img.naturalHeight>img.naturalWidth:u.pathname.includes("/reel/");
   const ratio=tall?9/16:16/9,w=Math.floor(Math.min(stage.clientWidth,stage.clientHeight*ratio)),h=Math.floor(w/ratio);
   const f=make("iframe");f.title=headline;f.allow="autoplay; encrypted-media; fullscreen; picture-in-picture";f.allowFullscreen=true;f.width=w;f.height=h;
   if(v.platform==="facebook")f.src="https://www.facebook.com/plugins/video.php?href="+encodeURIComponent(v.url)+"&show_text=false&autoplay=true&width="+w+"&height="+h;
   else if(v.platform==="youtube"&&/^[\w-]{11}$/.test(yt))f.src="https://www.youtube-nocookie.com/embed/"+yt+"?autoplay=1&playsinline=1&cc_load_policy=1&cc_lang_pref=en";
   else {window.open(v.url,"_blank","noopener,noreferrer");return}
   playing=true;stage.replaceChildren(f,...(live?[make("em","Live now")]:[]));
  };
 }
 async function update(recorded){
  if(document.hidden||(!recorded&&pendingLive))return;
  let timeout=null;
  try{
   let d;
   if(recorded)d=await get(api+"videos");
   else{
    pendingLive=true;
    const controller=new AbortController();
    timeout=setTimeout(()=>controller.abort(),10000);
    const response=await fetch(api+"live",{cache:"no-store",signal:controller.signal});
    if(!response.ok)throw Error("Live status unavailable");
    const data=await response.json();
    d=Array.isArray(data)?data[0]:data;
   }
   if(recorded){const v=d.facebook?.find(x=>String(x.at)>"2026-12-24"&&valid({...x,platform:"facebook"}));if(v)replay={...v,platform:"facebook"}}
   else{stamp=Date.now();window.ShoumanLiveRelay?.viewers(d?.viewers);live=d?.live===true&&valid(d)?d:null}
  }catch{if(!recorded&&Date.now()-stamp>120000)live=null}
  finally{if(!recorded){clearTimeout(timeout);pendingLive=false}}
  draw();
 }
 draw();update(true);update(false);setInterval(()=>update(true),600000);setInterval(()=>update(false),30000);document.addEventListener('visibilitychange',()=>update(false));window.addEventListener('sl-relay-back',()=>{current='';update(false)});
}
setupBroadcast();

// Top bar: same rule as the Arabic page. "Breaking" only with real breaking stories, otherwise the latest.
let flash=null;
function headlineBar(){
 if(!$("flashbar")||!window.shoumanFlash)return;
 const hot=edition.posts.filter(urgent).slice(0,12),next=hot.length>1?hot:edition.posts.slice(0,12);
 if(!next.length)return;
 $("flashbar").hidden=false;$("flashbar").querySelector("strong").textContent=hot.length>1?"Breaking":"Latest";
 flash||=window.shoumanFlash($("headlines"),p=>{const a=make("a",plain(p));a.href=original(p);a.onclick=e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();open(p)};return a});
 flash(next,p=>id(p)+"|"+plain(p));
}
function render(){if(!edition)return;headlineBar();showLineup();$("status").hidden=true;$("status").textContent="";
$("lead").replaceChildren();if(edition.posts[0])$("lead").append(card(edition.posts[0]));renderNews();$("news-videos").replaceChildren(...edition.posts.filter(x=>x.video).slice(0,12).map(x=>card(x,true)));$("interviews").replaceChildren(...recordings().map(x=>card(x,true)))}
async function get(path,cache="no-store"){const r=await fetch(path,{cache});if(!r.ok)throw Error("Unable to load "+path);return r.json()}
async function refresh(){try{const data=await get("/assets/english-edition.json");if(data.language!=="en"||!Array.isArray(data.posts)||!Array.isArray(data.interviews))throw Error("Invalid edition");edition=data;const mediaReady=get("/assets/english-media.json","no-cache").then(x=>x.entries||{}).catch(()=>englishMedia);try{const e=await get("/assets/source-media-index.json");media=e.entries||{}}catch{}try{const t=await get("/assets/english-transcripts.json","no-cache");transcripts=t.entries||{}}catch{}ownPhotos();englishMedia=await Promise.race([mediaReady,new Promise(resolve=>setTimeout(()=>resolve(englishMedia),4000))]);mediaReady.then(entries=>{if(edition===data)englishMedia=entries});if(!$("reader").open)render(); }catch{$("status").hidden=false;$("status").textContent=edition?"English edition refresh unavailable; showing last loaded news.":"English translation data is temporarily unavailable. Arabic edition remains available."}}
const menu=$("sections-toggle");
if(menu){
 const nav=menu.parentElement;
 const expand=on=>{nav.classList.toggle("expanded",on);menu.setAttribute("aria-expanded",String(on));menu.textContent=on?"Close ×":"More ▾"};
 nav.classList.add("compact");
 menu.onclick=()=>expand(!nav.classList.contains("expanded"));
 nav.addEventListener("click",e=>{if(e.target!==menu&&e.target.closest("a,button"))expand(false)});
 nav.addEventListener("keydown",e=>{if(e.key==="Escape"){expand(false);menu.focus()}});
}
for(const [k,v] of Object.entries(groups)){const b=make("button",v);b.type="button";b.dataset.topic=k;b.setAttribute("aria-pressed",String(k===topic));b.onclick=()=>{topic=k;visible=9;for(const a of $("filters").children)a.setAttribute("aria-pressed",String(a===b));renderNews()};$("filters").append(b)}
$("search").addEventListener("input",()=>{visible=9;renderNews()});$("more").onclick=()=>{visible+=9;renderNews()};$("saved").setAttribute("aria-pressed","false");$("saved").onclick=()=>{savedOnly=!savedOnly;$("saved").setAttribute("aria-pressed",String(savedOnly));visible=9;renderNews();$("latest").scrollIntoView()};$("close").onclick=()=>$("reader").close();$("reader").addEventListener("close",()=>{$("reader-content").replaceChildren();openId="";render()});refresh();setInterval(()=>{if(!document.hidden)refresh()},60000)
})();
