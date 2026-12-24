#!/usr/bin/env python3
"""Build a separate, explicitly machine-translated English edition from public Arabic feeds."""
import hashlib
import html
import json
import re
import sys
from pathlib import Path
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "assets/english-edition.json"
MODEL = "Helsinki-NLP/opus-mt-tc-big-ar-en"
QUALITY_VERSION = 2
GUARD_REVISION = 1
REVIEWED = ROOT / ".github/english-reviewed.json"
MAX_NEW = 30
ARABIC = re.compile(r"[\u0621-\u063a\u0641-\u064a\u066e-\u06d3\u06fa-\u06fc]")
# Conservative checks: they catch obvious unsupported quantities, not every semantic error.
# Do not release the edition merely because structural checks pass.
AR_QUANTITY = re.compile(r"\d|واحد|واحدة|أحد|إحدى|اثن|اثت|إثن|ثلاث|أربع|خمس|ستة|سبع|ثمان|تسع|عشر|مئة|مائة|ألف|آلاف|مليون|مليار|مئات|عشرات|شخصين|شهيدين|قتيلين|جريحين|طفلين|يومين|ساعتين|عامين|شهرين")
# Arabic expresses some quantities with grammatical duals instead of number words.
AR_DUAL = re.compile(r'\b(?:إصابتان|إصابتين|حالتان|حالتين|سيارتان|سيارتين|حادثتان|حادثتين)\b')
EN_QUANTITY = re.compile(r"\d+|\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|dozen)\b",re.I)
BREAKING = re.compile(r"^[\s🚨🔴«»]*(?:عاجل|عــــــــاجل)\s*[\s:|ـ–—-]*")
GLOSSARY = [  # Dec 21, 2026 (owner): names and places must come out right every time
    (r"^(Breaking:)\s*[»«][»«\s]*", r"\1 "), (r"^[»«\s]+", ""),
    (r"\bDr\.?\s+(?=Mustafa)", ""), (r"\bDoctor\s+(?=Mustafa)", ""),
    (r"\b(?:Kamalin|Kamelin|Makamleen|Mekamleen|Mukamilin|Mukammilin)\b", "Mekameleen"),
    (r"«\s*Last words?\s*»|\bLast words\b", "«Akher Kalam»"),
    (r"\bOsama (?:Jawish|Jaweesh|Gawish)\b", "Osama Gaweesh"),
    (r"\bthe media(?:man)? (Osama|Mohamed|Muhammad|Mohammed)\b", r"presenter \1"),
    (r"\bgovernment fence\b", "Grand Serail"), (r"\bIsrael Air\b", "Israeli warplanes"),
]
# Same rule as assets/news-quality.js and the site mirror ("Breaking tag only when real"). Change all three together.
URGENT=re.compile(r"صافرات|صفارات|صاروخ|صواريخ|غار[ةه]|غارات|قصف|انفجار|اغتيال|استشهاد|شهيد|شهداء|هجوم|هجمات|بمسير|اعتراض|اطلاق نار|اشتباك|زلزال|تحطم|اسقاط (?:طائر|مسير|مقاتل)|استهداف|تستهدف|يستهدف|مقتل|قتلي|طعن|دهس|انهيار|وقف اطلاق النار|اعلان الحرب|اغلاق المجال الجوي|استقال")
CALM=re.compile(r"يندد|تندد|يستنكر|تستنكر|يدين|تدين|تحذير|تحذر|يحذر|احتمال|ذكري|تشييع|تقرير:|يبحث|تبحث|قبل لقاء|ينفي|تنفي|مناورات|محاكم|محكم[ةه]|تحقيق|دعوات|يدعو|تدعو|يطالب|تطالب|مطالب|يهاجم|انتقاد|معاناه|معاناة|(?:^|\s)بيان|اتفاقي[ةه]|مشروع|لمنع|خشي[ةه]|تظهر|يظهر|بسبب تصريحات|عام علي|منذ تولي|استقطاب|بقايا|تعثر|القرار|القضا|يؤكد|تؤكد|عقب|تسوي|بسبب البرد|حصيل[ةه]|عبر موقع|الريال|الاقتصاد|القدر[ةه] الشرائي|انتهاكات روسي|منظوم|سيبراني|تفاصيل جديد|ادان|اساء|يمثل|البرد|مهاجم[ةه]|ترحب|اتهم|تتهم")
def urgent(source):
    text=re.sub(r"[\u064b-\u065f\u0670\u200e\u200f\u061c\u0640]","",source).strip()
    marked=bool(re.search(r"عاجل|🚨",text.split("\n")[0]))
    text=re.sub(r"[أإآ]","ا",text).replace("ى","ي")
    lines=[x.strip() for x in re.sub(r"^[^\w]*(?:عاجل)?[^\w]*","",text).split("\n") if x.strip()]
    if len(lines)>1 and lines[0].endswith(":"): lines[0]+=" "+lines[1]
    head=re.split(r"[.!؟]\s",lines[0])[0] if lines else ""
    return marked and bool(URGENT.search(head)) and not CALM.search(head)
def label_breaking(source, english):
    plain=re.sub(r"^\s*(?:breaking|urgent)\s*:\s*","",english,flags=re.I)
    return "Breaking: "+plain if urgent(source) else plain
def glossary(english):
    for a, b in GLOSSARY: english = re.sub(a, b, english, flags=re.I if a[0] != "^" else 0)
    return english
def clean_translation(source, english):
    english=html.unescape(english).strip()
    english=re.sub(r"(?<=\w)\s*'\s+([a-z])\b",r"'\1",english)
    english=re.sub(r"^\s*[:\s🚨🔴]+","",english).strip()
    if "الجزيرة" in source:
        english=re.sub(r"\b(?:the )?island\b","Al Jazeera",english,flags=re.I)
    if "مصطفى شومان" in source:
        english=re.sub(r"\bMustafa (?:Shuman|Schuman|Shoman)\b","Mustafa Shouman",english,flags=re.I)
    if "يسرائيل كاتس" in source:
        english=re.sub(r"\b(?:Sirael|Yisrael|Israel) Katz\b|\bSirael Kats\b","Israel Katz",english,flags=re.I)
    return glossary(english)
def check_translation(source, english):
    if not english.strip() or ARABIC.search(english):
        raise ValueError("Incomplete English translation")
    quantities = EN_QUANTITY.findall(english)
    if quantities and not AR_QUANTITY.search(source):
        if not AR_DUAL.search(source) or any(q.lower() not in ("two", "2") for q in quantities):
            raise ValueError("Possible unsupported quantity")
    if len(source)>120 and len(english)<len(source)*0.34:
        raise ValueError("Possible incomplete report")
    return english

def read(path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (ValueError, OSError):
        return default

def digest(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()

def source_id(row, kind):
    return str((row.get("id") if kind=="news" else row.get("key") or row.get("msg")) or "")

def chunks(text, tokenizer, limit=240):
    result = []
    for paragraph in text.split("\n"):
        if not paragraph.strip():
            result.append("")
            continue
        words = paragraph.split()
        current = []
        for word in words:
            trial = " ".join(current + [word])
            if len(tokenizer.encode(trial, add_special_tokens=False)) > limit:
                if current: result.append(" ".join(current))
                current = [word]
                if len(tokenizer.encode(word, add_special_tokens=False)) > limit:
                    raise ValueError("Single source token exceeds safe length")
            else:
                current.append(word)
        if current: result.append(" ".join(current))
    return result

class Translator:
    def __init__(self):
        import torch
        from transformers import MarianMTModel, MarianTokenizer
        self.torch=torch
        torch.set_num_threads(4)
        self.tokenizer=MarianTokenizer.from_pretrained(MODEL)
        self.model=MarianMTModel.from_pretrained(MODEL)
        self.model.eval()
    def __call__(self, text):
        breaking=bool(BREAKING.match(text))
        body=BREAKING.sub('',text,count=1) if breaking else text
        parts=chunks(body,self.tokenizer)
        output=[]
        for part in parts:
            if not part or not ARABIC.search(part):
                output.append(part)
                continue
            inputs=self.tokenizer(part,return_tensors="pt",truncation=False)
            with self.torch.inference_mode():
                ids=self.model.generate(**inputs,max_new_tokens=384,num_beams=3)
            if len(ids[0])>=384: raise ValueError("Possible generation truncation")
            translated=clean_translation(part,self.tokenizer.decode(ids[0],skip_special_tokens=True))
            check_translation(part,translated)
            output.append(translated)
        translated=clean_translation(text,"\n".join(output))
        if breaking: translated="Breaking: "+re.sub(r"^(?:breaking|urgent(?:ly)?)\s*[:,-]?\s*","",translated,flags=re.I)
        return check_translation(text,translated)

def build(feed, interviews, previous, translator_factory, limit=MAX_NEW, reviewed=None):
    reviewed=reviewed or {}
    prior_failures=previous.get('failures',{}) if previous.get('qualityVersion')==QUALITY_VERSION and previous.get('guardRevision')==GUARD_REVISION else {}
    failures={}
    now=int(datetime.now(timezone.utc).timestamp())
    previous_rows={}
    for kind,field in (("news","posts"),("video","interviews")):
        for row in previous.get(field,[]) if previous.get("model")==MODEL and previous.get("qualityVersion")==QUALITY_VERSION else []:
            if row.get("sourceHash") and row.get("translationStatus") in ("machine","edited"):
                previous_rows[(kind,source_id(row,kind),row["sourceHash"])]=row
    output={"schemaVersion":1,"language":"en","translationMethod":"machine","model":MODEL,
            "qualityVersion":QUALITY_VERSION,"guardRevision":GUARD_REVISION,"modelAttribution":"Helsinki-NLP OPUS-MT, CC BY 4.0","sourceUpdatedAt":feed.get("updatedAt"),"interviewsSourceUpdatedAt":interviews.get("updatedAt"),
            "posts":[],"interviews":[],"pending":{"posts":0,"interviews":0}}
    translate=None
    attempted=0
    # Interview titles are short and translated first, then current news in source order.
    for kind, incoming, out_field, text_field in (
        ("video",interviews.get("items",[]),"interviews","title"),
        ("news",feed.get("posts",[]),"posts","text")):
        for row in incoming:
            original=str(row.get(text_field) or "").strip()
            sid=source_id(row,kind)
            if not sid or not original:
                output["pending"][out_field]+=1
                continue
            h=digest(original)
            old=previous_rows.get((kind,sid,h))
            foreign=False
            if not ARABIC.search(original) or re.search(r"[א-ת]",original):
                from english_languages import language
                try:
                    foreign=language(original)!="en"
                except Exception:
                    output["pending"][out_field]+=1
                    continue
                if foreign and old and old.get("translationEngine")!="m2m100":old=None
            override=reviewed.get(sid,{})
            status="machine"
            if override.get("sourceHash")==h and override.get("english"):
                translated=override["english"]
                status="edited"
            elif old and old.get(text_field) and not ARABIC.search(old[text_field]):
                translated=old[text_field]
                status=old["translationStatus"]
            elif prior_failures.get(h,0)>now-2*3600:
                failures[h]=prior_failures[h]
                output["pending"][out_field]+=1
                continue
            elif attempted>=limit:
                output["pending"][out_field]+=1
                continue
            else:
                if foreign:
                    attempted+=1
                    try:
                        from english_languages import english
                        translated=english(original)
                    except Exception as exc:
                        failures[h]=now
                        print("Non-English source held:",sid,type(exc).__name__)
                        output["pending"][out_field]+=1
                        continue
                elif not ARABIC.search(original):
                    translated=original
                else:
                    attempted+=1
                    if translate is None: translate=translator_factory()
                    try:
                        translated=check_translation(original,clean_translation(original,translate(original)))
                    except Exception as exc:
                        failures[h]=now
                        print(f"Translation pending for {kind} {sid}: {type(exc).__name__}: {exc}")
                        output["pending"][out_field]+=1
                        continue
            # Preserve original identifiers, images, links and times. Never rewrite the Arabic feed.
            item=dict(row)
            if foreign and status=="machine":item["translationEngine"]="m2m100"
            item[text_field]=label_breaking(original,translated) if kind=="news" else translated
            item["sourceHash"]=h
            item["translationStatus"]=status
            output[out_field].append(item)
    output["failures"]=failures
    output["sourceCounts"]={"posts":len(feed.get("posts",[])),"interviews":len(interviews.get("items",[]))}
    print(f"English edition: {len(output['posts'])}/{output['sourceCounts']['posts']} news, "
          f"{len(output['interviews'])}/{output['sourceCounts']['interviews']} interview titles, {attempted} new attempts")
    return output

def self_test():
    source={"updatedAt":"now","posts":[{"id":"1","text":"خبر أول","photo":"https://example.com/a.jpg","msg":"123"},{"id":"2","text":"خبر ثان"}]}
    interviews={"items":[{"key":"v1","title":"مقابلة","yt":"abc"}]}
    def fake_factory(): return lambda s: {"خبر أول":"First report","خبر ثان":"Second report","مقابلة":"Interview"}[s]
    first=build(source,interviews,{},fake_factory,2)
    assert len(first["posts"])==1 and first["pending"]["posts"]==1
    second=build(source,interviews,first,fake_factory,2)
    assert len(second["posts"])==2 and second["posts"][0]["photo"]==source["posts"][0]["photo"]
    assert second["posts"][0]["text"]=="First report" and source["posts"][0]["text"]=="خبر أول"
    source["posts"][0]["text"]="خبر ثان"
    third=build(source,interviews,second,fake_factory,1)
    assert third["posts"][0]["text"]=="Second report"
    bad=build(source,interviews,{},lambda:lambda s:"عربي",3)
    assert not bad["posts"] and bad["pending"]["posts"]==2
    try:
        check_translation("وصلت الجثامين","Two bodies arrived")
        raise AssertionError("Unsupported count accepted")
    except ValueError: pass
    assert check_translation("وصل ثلاثة أشخاص","Three people arrived")
    assert check_translation("وردت أنباء عن إصابتان","Reports of two injuries")
    assert check_translation("وردت أنباء عن إصابتين","Reports of 2 injuries")
    for invalid in ("Reports of three injuries", "Reports of 20 injuries", "Reports of 22 injuries"):
        try:
            check_translation("وردت أنباء عن إصابتين",invalid)
            raise AssertionError("Unsupported dual count accepted")
        except ValueError: pass
    manual=build(source,interviews,{},fake_factory,0,reviewed={"v1":{"sourceHash":digest("مقابلة"),"english":"Interview"}})
    assert manual["interviews"][0]["translationStatus"]=="edited"
    assert label_breaking("🚨 عاجل | غارة جوية تستهدف غزة","A strike hits Gaza")=="Breaking: A strike hits Gaza"
    assert label_breaking("🚨 عاجل: تراجع أسعار النفط","Breaking: Oil prices fall")=="Oil prices fall"
    assert label_breaking("🚨 عاجل | تحذير من هجوم","Breaking: Warning of an attack")=="Warning of an attack"
    print("English feed caching, input isolation, updates and incomplete-translation checks passed.")

def main():
    feed=read(ROOT/"posts.json",{})
    interviews=read(ROOT/"interviews.json",{})
    if not isinstance(feed.get("posts"),list) or not feed["posts"]:
        raise RuntimeError("Arabic feed unavailable; preserve previous English edition")
    previous=read(OUTPUT,{})
    result=build(feed,interviews,previous,Translator,reviewed=read(REVIEWED,{}))
    if not result["posts"] and previous.get("posts"):
        raise RuntimeError("No translated stories; preserve previous English edition")
    # Skip identical output so the workflow does not generate unnecessary commits.
    result["generatedAt"]=previous.get("generatedAt")
    if result==previous: return
    result["generatedAt"]=datetime.now(timezone.utc).isoformat()
    OUTPUT.write_text(json.dumps(result,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf-8")

if __name__=="__main__":
    if "--self-test" in sys.argv:self_test()
    else:main()
