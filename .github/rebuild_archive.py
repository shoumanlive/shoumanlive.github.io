#!/usr/bin/env python3
"""Rebuild archive indexes only from article pages still present in Git."""
import json, re
from pathlib import Path
from html.parser import HTMLParser
from datetime import datetime, timezone, timedelta
from xml.etree import ElementTree as ET
from zoneinfo import ZoneInfo

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/"archive-days"
ZONE=ZoneInfo("Asia/Amman")
VALID=re.compile(r"(?:w)?\d+\Z")
def read_json(path, fallback):
    try: return json.loads(path.read_text(encoding="utf-8"))
    except (OSError,ValueError): return fallback
def write_json(path, value):
    text=json.dumps(value,ensure_ascii=False,separators=(",",":"))
    if not path.exists() or path.read_text(encoding="utf-8")!=text:
        path.write_text(text,encoding="utf-8")
class Article(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.title=[]; self.paragraphs=[]; self.h1=False; self.body=False; self.p=False
        self.at=""; self.video=False
    def handle_starttag(self,tag,attrs):
        a=dict(attrs); classes=(a.get("class") or "").split()
        if tag=="meta" and a.get("property")=="article:published_time": self.at=a.get("content","")
        if tag=="h1": self.h1=True
        if tag=="div" and "txt" in classes: self.body=True
        if tag=="div" and "tgpost" in classes: self.video=True
        if tag=="p" and self.body: self.p=True; self.paragraphs.append([])
    def handle_endtag(self,tag):
        if tag=="h1": self.h1=False
        if tag=="p": self.p=False
        if tag=="div" and self.body: self.body=False
    def handle_data(self,data):
        if self.h1: self.title.append(data)
        if self.body and self.p and self.paragraphs: self.paragraphs[-1].append(data)
    @property
    def text(self):
        return "\n\n".join(x for x in ["".join(self.title).strip(),*["".join(p).strip() for p in self.paragraphs]] if x)
def parse_time(t):
    try:
        d=datetime.fromisoformat(str(t).replace("Z","+00:00"))
        return d if d.tzinfo else d.replace(tzinfo=ZONE)
    except (ValueError,TypeError): return None
def write_news_sitemap(root, result, headlines, now=None):
    """Expose only canonical Arabic news published during the last 48 hours."""
    now=now or datetime.now(timezone.utc)
    ns="http://www.sitemaps.org/schemas/sitemap/0.9"
    news="http://www.google.com/schemas/sitemap-news/0.9"
    ET.register_namespace("",ns); ET.register_namespace("news",news)
    urls=ET.Element(f"{{{ns}}}urlset")
    count=0
    for dt,row in result:
        title=headlines.get(row["id"],"").strip()
        if not title or not now-timedelta(days=2)<=dt<=now: continue
        if count>=1000: break
        item=ET.SubElement(urls,f"{{{ns}}}url")
        ET.SubElement(item,f"{{{ns}}}loc").text="https://shoumanlive.com/news/"+row["id"]
        data=ET.SubElement(item,f"{{{news}}}news")
        pub=ET.SubElement(data,f"{{{news}}}publication")
        ET.SubElement(pub,f"{{{news}}}name").text="شومان لايف"
        ET.SubElement(pub,f"{{{news}}}language").text="ar"
        ET.SubElement(data,f"{{{news}}}publication_date").text=dt.isoformat()
        ET.SubElement(data,f"{{{news}}}title").text=title
        count+=1
    raw=ET.tostring(urls,encoding="utf-8",xml_declaration=True)
    path=root/"news-sitemap.xml"
    if not path.exists() or path.read_bytes()!=raw: path.write_bytes(raw)
    print(f"News sitemap: {count} recent published articles.")
def build(root=ROOT):
    output=root/"archive-days"; output.mkdir(exist_ok=True)
    existing={}
    for path in [root/"archive-index.json",*sorted(output.glob("????-??-??.json"))]:
        for p in read_json(path,{}).get("posts",[]):
            if isinstance(p,dict) and p.get("id"): existing[str(p["id"])]=p
    feed={}
    for p in read_json(root/"posts.json",{}).get("posts",[]):
        if not isinstance(p,dict): continue
        k=str(p.get("msg") or p.get("id") or "")
        if VALID.fullmatch(k): feed[k]=p
    result=[]; invalid=[]; headlines={}
    for path in sorted((root/"news").glob("*.html")):
        key=path.stem
        if not VALID.fullmatch(key): continue
        page=Article()
        try: page.feed(path.read_text(encoding="utf-8"))
        except (OSError,UnicodeError): invalid.append(key);continue
        source=feed.get(key,{})
        old=existing.get(key,{})
        date=page.at or source.get("at") or old.get("at")
        dt=parse_time(date)
        text=page.text or source.get("text") or old.get("text")
        if not dt or not text: invalid.append(key);continue
        # Retained pages are authoritative for membership and older article wording.
        row={"id":key,"text":text,"at":date,"video":bool(page.video or source.get("video"))}
        photo=(source.get("photo") if source.get("real") is not False else None) if source else old.get("photo")
        if isinstance(photo,str) and photo.startswith("https://"): row["photo"]=photo
        headlines[key]="".join(page.title).strip()
        result.append((dt,row))
    if invalid:
        raise RuntimeError("Cannot rebuild safely; unreadable published pages: "+", ".join(invalid[:15]))
    if not result: raise RuntimeError("No published pages; leaving previous archive untouched")
    result.sort(key=lambda x:(x[0],x[1]["id"]),reverse=True)
    days={}; lookup={}
    for dt,row in result:
        day=dt.astimezone(ZONE).date().isoformat()
        days.setdefault(day,[]).append(row);lookup[row["id"]]=day
    dates=sorted(days,reverse=True)
    stamp=result[0][1]["at"]
    for date,posts in days.items(): write_json(output/(date+".json"),{"posts":posts})
    for path in output.glob("????-??-??.json"):
        if path.stem not in days: path.unlink()
    write_json(output/"manifest.json",{"generatedAt":stamp,"total":len(result),"days":[{"date":d,"count":len(days[d])} for d in dates]})
    write_json(output/"lookup.json",lookup)
    write_json(root/"archive-index.json",{"generatedAt":stamp,"posts":[p for d in dates[:7] for p in days[d]]})
    write_news_sitemap(root,result,headlines)
    print(f"Indexed {len(result)} published articles in {len(dates)} daily files.")
if __name__=="__main__": build()
