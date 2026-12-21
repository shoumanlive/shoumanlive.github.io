"""Process bounded public news media, cached by exact post and source hash."""
import json, time, re, tempfile, subprocess, os, io, csv
from pathlib import Path
from functools import lru_cache
from urllib.request import build_opener, HTTPRedirectHandler, Request
from rebuild_media import ExactPostMedia, safe_url
from rebuild_english import ROOT, read
from english_languages import english
OUTPUT=ROOT/"assets/english-media.json"
class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self,*args):return None
def download(url,limit,embed=False):
    if embed:
        if not re.fullmatch(r"https://t.me/shoumanm/[0-9]+\?embed=1",url):raise ValueError()
    elif not safe_url(url):raise ValueError()
    with build_opener(NoRedirect()).open(Request(url,headers={"User-Agent":"ShoumanLiveEnglish/1.0"}),timeout=15) as r:
        data=r.read(limit+1)
        if len(data)>limit:raise ValueError("media limit")
        return data
class Post(ExactPostMedia):
    clip=""
    def handle_starttag(self,tag,attrs):
        super().handle_starttag(tag,attrs)
        if tag in ("video","source") and self.stack and self.stack[-1][1]:
            url=safe_url(dict(attrs).get("src"))
            if url and not self.clip:self.clip=url
def video_url(msg):
    p=Post(msg)
    p.feed(download("https://t.me/shoumanm/"+msg+"?embed=1",2000000,True).decode())
    return p.clip
def matches_headline(text, headline):
    def tokens(t):
        return set(re.findall(r"[ء-ي]{3,}",re.sub(r"[\u064b-\u065fـ]","",t)))-{"عاجل","على","إلى","الى","التي","هذا","هذه","عن"}
    a,b=tokens(text),tokens(headline)
    return len(a&b)>=4 and len(a&b)>=.52*len(b)
def ocr(data,source,headline):
    from PIL import Image,ImageOps
    im=Image.open(io.BytesIO(data),formats=("JPEG","PNG","WEBP"))
    if im.width*im.height>16000000:raise ValueError("large image")
    im.thumbnail((1800,1800))
    buf=io.BytesIO()
    ImageOps.autocontrast(im.convert("L")).save(buf,"PNG")
    best=None
    for langs,pattern,src in [("ara",r"[ء-ي]","ar"),("heb",r"[א-ת]","he"),("eng+fra+deu",r"[A-Za-zÀ-ÿ]",None)]:
        result=subprocess.run(["tesseract","stdin","stdout","-l",langs,"--psm","6","tsv"],input=buf.getvalue(),capture_output=True,check=True,timeout=24)
        rows=csv.DictReader(io.StringIO(result.stdout.decode()),delimiter="\t",quoting=csv.QUOTE_NONE)
        words=[w for w in rows if w.get("text") and re.search(pattern+r"|\d",w["text"])]
        if not 3<=len(words)<=220:continue
        score=sum(float(w["conf"]) for w in words)/len(words)
        if score<68 or (best and best[0]>=score):continue
        s=" ".join(w["text"] for w in words if float(w["conf"])>=45 or re.search(r"\d",w["text"]))
        if len(re.findall(pattern,s))<14:continue
        best=score,s,src
    if not best:return ""
    score,s,src=best
    s=s.translate(str.maketrans("٠١٢٣٤٥٦٧٨٩","0123456789"))
    if src=="ar" and source and matches_headline(s,source.splitlines()[0]):
        return {"summary":headline}
    if re.search(r"قناة|شومان|مصطفى|ديسمبر|الاثنين|الإثنين|\d{4}",s):return {}
    if not source or any(n not in re.findall(r"\d+",source) for n in re.findall(r"\d+",s)):return {}
    if score<85:return {}
    if src=="ar":
        from rebuild_english import Translator
        out=arabic_engine()(s)
        if sorted(re.findall(r"\d+",s))!=sorted(re.findall(r"\d+",out)):raise ValueError("OCR numbers")
    else:out=english(s,src)
    if len(out.split())<3 or re.search("[א-תء-ي]",out):return ""
    return {"image":out}
@lru_cache(maxsize=1)
def arabic_engine():
    from rebuild_english import Translator
    return Translator()
@lru_cache(maxsize=1)
def speech():
    from faster_whisper import WhisperModel
    return WhisperModel("small",device="cpu",compute_type="int8",cpu_threads=3)
def subtitles(data):
    import av
    with av.open(io.BytesIO(data),format="mp4",options={"protocol_whitelist":"file_disabled"}) as f:
        if not f.streams.audio or not f.duration or f.duration>300000000:return []
    segs,info=speech().transcribe(io.BytesIO(data),task="translate",vad_filter=True,beam_size=3,condition_on_previous_text=False)
    if info.language_probability<.55:return []
    cues=[]
    for seg in segs:
        t=seg.text.strip()
        if seg.no_speech_prob>.65 or seg.avg_logprob< -1 or seg.compression_ratio>2.4:continue
        if t and 0<=seg.start<seg.end<=301 and not re.search("[א-תء-ي]",t):
            cues.append([round(seg.start,2),round(seg.end,2),t])
    return cues

def main():
    posts=read(ROOT/"assets/english-edition.json",{})["posts"]
    recovered=read(ROOT/"assets/source-media-index.json",{}).get("entries",{})
    originals={str(p.get("msg")):p.get("text","").strip() for p in read(ROOT/"posts.json",{}).get("posts",[])}
    from rebuild_english import digest
    old=read(OUTPUT,{}).get("entries",{})
    entries={}
    now=int(time.time())
    images=clips=0
    for p in posts:
        k=str(p.get("msg",""))
        if not re.fullmatch("[0-9]+",k) or not p.get("sourceHash"):continue
        row=old.get(k,{})
        if k=="169362" and row.get("hash")==p["sourceHash"] and not row.get("withheld"):
            row["withheld"]=True
            row.pop("cues",None)
            row.pop("video",None)
            row["lookup"]=now
        if row.get("hash")!=p["sourceHash"]:row={"hash":p["sourceHash"]}
        if row.get("revision")!=3:
            row.pop("image",None)
            row["revision"]=3
        entries[k]=row
        photo=safe_url(p.get("photo") or p.get("thumbnail") or recovered.get(k,{}).get("url"))
        if photo and images<14 and not row.get("image") and not row.get("summary") and now-row.get("scan3",0)>86400:
            images+=1
            row["scan3"]=now
            try:
                source=originals.get(k,"")
                if source and digest(source)==p["sourceHash"]:
                    s=ocr(download(photo,8000000),source,p["text"].splitlines()[0])
                    if s:row.update(s)
            except Exception as e:print("image",k,type(e).__name__,str(e)[:90] if isinstance(e,ValueError) else "",flush=True)
        if p.get("video") and not row.get("withheld") and clips<4 and now-row.get("lookup",0)>21600:
            clips+=1
            row["lookup"]=now
            try:
                url=video_url(k)
                if not url:continue
                if not row.get("cues"):
                    cues=subtitles(download(url,48000000))
                    if cues:row["cues"]=cues
                if row.get("cues"):row["video"]=url
            except Exception as e:print("clip",k,type(e).__name__,flush=True)
            finally:time.sleep(1)
    OUTPUT.write_text(json.dumps({"entries":entries},ensure_ascii=False,separators=(",",":"))+"\n")
    print("Images checked",images,"videos checked",clips,"Matched headlines",sum(bool(x.get("summary")) for x in entries.values()),"English image texts",sum(bool(x.get("image")) for x in entries.values()),"subtitled clips",sum(bool(x.get("cues")) for x in entries.values()))
if __name__=="__main__":main()
