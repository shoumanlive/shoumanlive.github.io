// Live event map: pins come from our server, placed only where the report names a real place.
(function(){
var en = document.documentElement.lang === 'en';
var API = 'https://n8n-150-136-33-164.sslip.io/webhook/site-map';
var COLORS = {r:'#d7182a', o:'#f28c05', b:'#2f7df6'};
var T = en ? {none:'No events on the map yet.', fail:'The map could not load. Try again shortly.', open:'Open story'}
           : {none:'لا توجد أحداث على الخريطة بعد.', fail:'تعذر تحميل الخريطة. حاول بعد قليل.', open:'افتح الخبر'};
var note = document.getElementById('note');
function say(t){ note.textContent = t || ''; note.hidden = !t; }
if (!window.maplibregl) { say(T.fail); return; }
try { maplibregl.setRTLTextPlugin('https://cdn.jsdelivr.net/npm/@mapbox/mapbox-gl-rtl-text@0.3.0/dist/mapbox-gl-rtl-text.js', false); } catch (e) {}
var map;
try { map = new maplibregl.Map({container:'map', style:'https://tiles.openfreemap.org/styles/liberty', center:[35.3,32.4], zoom:6, attributionControl:{compact:true}}); }
catch (e) { say(T.fail); return; }
map.dragRotate.disable(); map.touchZoomRotate.disableRotation();
// One language on the map (no mixed scripts), and the channel's wording.
var field = en ? ['match',['coalesce',['get','name:en'],['get','name_en'],''], 'Israel','Palestine', ['coalesce',['get','name:en'],['get','name_en'],'']]
               : ['case', ['match', ['coalesce',['get','name:en'],['get','name_en'],''], ['Israel','State of Israel'], true, false], 'فلسطين',
                  ['match',['coalesce',['get','name:ar'],''], ['إسرائيل','اسرائيل','دولة إسرائيل','الكيان'],'فلسطين', ['coalesce',['get','name:ar'],'']]];
map.on('style.load', function(){
  map.getStyle().layers.forEach(function(l){
    if (l.type !== 'symbol' || !l.layout || !l.layout['text-field']) return;
    if (/shield|road_number|ref/.test(l.id)) map.setLayoutProperty(l.id, 'visibility', 'none');
    else map.setLayoutProperty(l.id, 'text-field', field);
  });
});
var markers = [], pins = [], english = {};
function when(at){
  var min = Math.max(1, Math.round((Date.now() - new Date(at).getTime()) / 60000));
  var f = new Intl.RelativeTimeFormat(en ? 'en' : 'ar', {numeric:'auto'});
  return min < 60 ? f.format(-min,'minute') : f.format(-Math.round(min/60),'hour');
}
function el(tag, cls, text){ var n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; }
function card(p){
  var box = el('div','pc');
  box.appendChild(el('b','pl', en ? p.placeEn : p.place));
  p.stories.forEach(function(s){
    var item = el('div','st');
    var text = en ? String(english[s.msg] || '').split('\n')[0] : String(s.text).replace(/^[«»\s🚨|:]*عاجل[«»\s|:]*/u, '');
    if (text) item.appendChild(el('p','', text));
    item.appendChild(el('small','', when(s.at) + ' · '));
    var a = el('a','', T.open); a.href = 'https://t.me/shoumanm/' + encodeURIComponent(s.msg); a.target = '_blank'; a.rel = 'noopener';
    item.lastChild.appendChild(a); box.appendChild(item);
  });
  return box;
}
function draw(){
  if (markers.some(function(m){ return m.getPopup().isOpen(); })) return;
  markers.forEach(function(m){ m.remove(); });
  markers = pins.map(function(p){
    var dot = el('button','dot ' + p.kind); dot.type = 'button'; dot.style.background = COLORS[p.kind] || COLORS.r;
    dot.setAttribute('aria-label', (en ? p.placeEn : p.place) || T.open);
    if (p.stories.length > 1) dot.textContent = en ? p.stories.length : p.stories.length.toLocaleString('ar-EG');
    return new maplibregl.Marker({element:dot}).setLngLat([p.lng,p.lat]).setPopup(new maplibregl.Popup({offset:16, maxWidth:'290px'}).setDOMContent(card(p))).addTo(map);
  });
  say(pins.length ? '' : T.none);
}
function load(){
  var jobs = [fetch(API, {cache:'no-store'}).then(function(r){ if (!r.ok) throw 0; return r.json(); })];
  if (en) jobs.push(fetch('/assets/english-edition.json', {cache:'no-store'}).then(function(r){ return r.json(); }).catch(function(){ return {}; }));
  Promise.all(jobs).then(function(res){
    pins = (res[0].pins || []).filter(function(p){ return isFinite(p.lat) && isFinite(p.lng) && p.stories && p.stories.length; });
    // «مسيرة» is also a march: a march is not a strike.
    pins.forEach(function(p){ if (/(تنظيم|تنطلق|انطلقت) مسيرة|مسيرة (تضامن|حاشدة|احتجاج)/.test(p.stories[0].text)) p.kind = 'o'; });
    ((res[1] || {}).posts || []).forEach(function(x){ english[x.msg] = x.text; });
    draw();
  }).catch(function(){ if (!markers.length) say(T.fail); });
}
load(); setInterval(load, 180000);
document.getElementById('all').onclick = function(){
  if (!pins.length) return;
  var b = new maplibregl.LngLatBounds();
  pins.forEach(function(p){ b.extend([p.lng,p.lat]); });
  map.fitBounds(b, {padding:50, maxZoom:8});
};
})();
