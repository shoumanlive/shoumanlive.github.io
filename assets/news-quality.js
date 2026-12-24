/* Shared display-only news classification and conservative duplicate grouping. */
(() => {
'use strict';
const fold=s=>String(s||'').normalize('NFKC').replace(/[\u064b-\u065f\u0670\u200e\u200f\u061cـ]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/[٠-٩]/g,x=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(x))).replace(/[۰-۹]/g,x=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(x))).toLowerCase();
const contextual=s=>fold(s)
 .replace(/(?:شارع|طريق|جسر|دوار|ساحة|ميدان|حي)\s+فلسطين(?=$|[\s\p{P}])/gu,' ')
 .replace(/(?:سلطن[ةه]|دول[ةه])\s+عمان|(?:العماني|العمانية|العمانيون)/gu,' ')
 .replace(/شارع\s+القدس(?=$|[\s\p{P}])/gu,' ');
const ps=/فلسطين|غز[ةه]|القدس|الضف[ةه] الغربي[ةه]|رام الله|نابلس|خان ?يونس|النصيرات|رفح|الاقصي|الخليل|جنين|طولكرم|المستوطن(?:ات|ين|ون)|الاحتلال\s+(?:الاسرائيلي|الصهيوني)/u;
const jo=/الاردن|اردني|اربد|الزرقاء|مادبا|الكرك|العقب[ةه]|(?:العاصم[ةه]|مدين[ةه]|محافظ[ةه])\s+عمان|عمان\s+الاردن/u;
const mentions=(p,which)=>{
 const t=contextual(p?.text||p);
 if(which==='ps')return ps.test(t);
 if(which==='jo')return jo.test(t)||/عمّان/u.test(String(p?.text||p));
 return false;
};
const clean=s=>fold(s).replace(/^[«»\s🚨🔴🔵▪️]+/u,'').replace(/^(?:عاجل|متابع[ةه])\s*[»|:ـ-]*\s*/u,'').replace(/[\p{P}\p{S}\s]+/gu,' ').trim();
function parts(p){
 const lines=String(p?.text||'').replace(/^[\s\u200e\u200f\u061c]+/u,'').split(/\n+/u).map(x=>x.trim()).filter(Boolean);
 if(lines.length>1&&/[:：]\s*$/.test(lines[0]))lines.splice(0,2,lines[0]+' '+lines[1]);
 const head=clean(lines[0]||''),body=clean(lines.slice(1).join(' '));
 return {head,body,full:clean(lines.join(' ')),at:Date.parse(p?.at)};
}
const id=p=>String(p?.msg||p?.id||'');
const photo=p=>p?.real!==false&&[p?.photo,p?.thumbnail,p?.poster].some(x=>typeof x==='string'&&/^https:\/\//i.test(x));
const video=p=>!!p?.video&&/^\d+$/.test(String(p?.msg||''));
function duplicate(a,b,pa=parts(a),pb=parts(b)){
 if(id(a)&&id(a)===id(b))return true;
 if(!pa.full||!pb.full)return false;
 if(!Number.isFinite(pa.at)||!Number.isFinite(pb.at)||Math.abs(pa.at-pb.at)>3*3600000)return false;
 if(pa.full===pb.full)return true;
 if(!pa.head||pa.head!==pb.head||pa.head.length<24)return false;
 // Keep differing bodies, numbers, denials, and a separately supplied video update.
 if(pa.body&&pb.body)return false;
 if(video(a)!==video(b))return false;
 return true;
}
function prefer(a,b,pa,pb){
 if(pa.body&&!pb.body)return a;
 if(pb.body&&!pa.body)return b;
 const rating=p=>(video(p)?8:0)+(photo(p)?4:0)+(/^\d+$/.test(String(p?.msg||''))?2:0);
 return rating(b)>rating(a)?b:a;
}
function group(rows){
 const out=[],signatures=[];
 for(const p of Array.isArray(rows)?rows:[]){
   if(!p||typeof p.text!=='string'||!p.text.trim())continue;
   const q=parts(p);
   const i=out.findIndex((x,j)=>duplicate(x,p,signatures[j],q));
   if(i<0){out.push(p);signatures.push(q);continue;}
   const best=prefer(out[i],p,signatures[i],q);
   if(best===p){out[i]=p;signatures[i]=q;}
 }
 return out;
}
// Nearly every channel post says «عاجل». The site shows it only for things happening now. Same rule as the site
// mirror ("Breaking tag only when real") and .github/rebuild_english.py. Change all three together.
const hit=/صافرات|صفارات|صاروخ|صواريخ|غار[ةه]|غارات|قصف|انفجار|اغتيال|استشهاد|شهيد|شهداء|هجوم|هجمات|بمسير|اعتراض|اطلاق نار|اشتباك|زلزال|تحطم|اسقاط (?:طائر|مسير|مقاتل)|استهداف|تستهدف|يستهدف|مقتل|قتلي|طعن|دهس|انهيار|وقف اطلاق النار|اعلان الحرب|اغلاق المجال الجوي|استقال/u;
const calm=/يندد|تندد|يستنكر|تستنكر|يدين|تدين|تحذير|تحذر|يحذر|احتمال|ذكري|تشييع|تقرير:|يبحث|تبحث|قبل لقاء|ينفي|تنفي|مناورات|محاكم|محكم[ةه]|تحقيق|دعوات|يدعو|تدعو|يطالب|تطالب|مطالب|يهاجم|انتقاد|معاناه|معاناة|(?:^|\s)بيان|اتفاقي[ةه]|مشروع|لمنع|خشي[ةه]|تظهر|يظهر|بسبب تصريحات|عام علي|منذ تولي|استقطاب|بقايا|تعثر|القرار|القضا|يؤكد|تؤكد|عقب|تسوي|بسبب البرد|حصيل[ةه]|عبر موقع|الريال|الاقتصاد|القدر[ةه] الشرائي|انتهاكات روسي|منظوم|سيبراني|تفاصيل جديد|ادان|اساء|يمثل|البرد|مهاجم[ةه]|ترحب|اتهم|تتهم/u;
function breaking(p,hours=6){
 const at=Date.parse(p?.at),age=Date.now()-at;
 if(Number.isFinite(at)&&(age>hours*3600000||age<-600000))return false;
 const head=parts(p).head.split(/[.!؟]\s/u)[0];
 return hit.test(head)&&!calm.test(head);
}
window.shoumanQuality={breaking,fold,contextual,mentions,duplicate,group};
})();