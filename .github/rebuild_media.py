#!/usr/bin/env python3
"""Recover missing thumbnails only from the exact public Shouman Telegram post."""
import json, re, time, urllib.request, urllib.error, urllib.parse
from pathlib import Path
from html.parser import HTMLParser
from datetime import datetime, timezone

ROOT=Path(__file__).resolve().parents[1]
INDEX=ROOT/"assets/source-media-index.json"
STATE=ROOT/".github/media-attempts.json"
CHANNEL="shoumanm"
MAX_REQUESTS=18
VOID={"area","base","br","col","embed","hr","img","input","link","meta","param","source","track","wbr"}
MEDIA_CLASSES={"tgme_widget_message_photo_wrap","tgme_widget_message_video_thumb"}
def safe_url(raw):
    if not isinstance(raw,str) or len(raw)>2048:return ""
    try:
        p=urllib.parse.urlsplit(raw)
        h=(p.hostname or "").lower()
        if p.scheme!="https" or p.username or p.password or p.port not in (None,443):return ""
        if not any(h==d or h.endswith("."+d) for d in ("telesco.pe","cdn-telegram.org","telegram-cdn.org")):return ""
        if not p.path or p.path=="/" or "userpic" in p.path.lower():return ""
        return raw
    except ValueError:return ""
class ExactPostMedia(HTMLParser):
    def __init__(self,msg):
        super().__init__(convert_charrefs=True)
        self.target=CHANNEL+"/"+msg;self.stack=[];self.items=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs);active=self.stack[-1][1] if self.stack else False
        if "data-post" in a:active=a["data-post"].lower().strip()==self.target
        if active and tag=="video":
            url=safe_url(a.get("poster"))
            if url and url not in self.items:self.items.append(url)
        if active and set((a.get("class") or "").split())&MEDIA_CLASSES:
            style=a.get("style") or ""
            m=re.search(r"background-image\s*:\s*url\(\s*(['\"]?)(https://[^'\"\)\s]+)\1\s*\)",style,re.I)
            if m:
                url=safe_url(m.group(2))
                if url and url not in self.items:self.items.append(url)
        if tag not in VOID:self.stack.append((tag,active))
    def handle_endtag(self,tag):
        for i in range(len(self.stack)-1,-1,-1):
            if self.stack[i][0]==tag:
                del self.stack[i:];break
def extract(document,msg):
    parser=ExactPostMedia(msg)
    parser.feed(document)
    return parser.items[0] if parser.items else ""
def json_read(path,default):
    try:return json.loads(path.read_text(encoding="utf-8"))
    except (OSError,ValueError):return default
def write(path,x):
    data=json.dumps(x,ensure_ascii=False,separators=(",",":"),sort_keys=True)
    if not path.exists() or data!=path.read_text(encoding="utf-8"):path.write_text(data,encoding="utf-8")
def recover(root=ROOT):
    now=int(time.time())
    rows=json_read(root/"posts.json",{}).get("posts",[])
    index_path=root/"assets/source-media-index.json";state_path=root/".github/media-attempts.json"
    entries=json_read(index_path,{}).get("entries",{})
    state=json_read(state_path,{})
    current={str(p.get("msg")):p for p in rows if isinstance(p,dict) and re.fullmatch(r"\d+",str(p.get("msg","")))}
    if not current:raise RuntimeError("No current Telegram posts; keeping media index unchanged.")
    # Reuse the same capped workflow for interview previews, without extra polling.
    for it in json_read(root/"interviews.json",{}).get("items",[])[:8]:
        if not isinstance(it,dict):continue
        msg=str(it.get("msg",""))
        if re.fullmatch(r"\d+",msg) and (not it.get("yt") or it.get("yt")=="zFE5HR_W2-E"):
            current.setdefault(msg,{**it,"video":True,"interview":True})
    def supplied(p):return p.get("real") is not False and bool(p.get("photo") or p.get("thumbnail") or p.get("poster"))
    used={p.get(field) for p in rows if isinstance(p,dict) and supplied(p) for field in ("photo","thumbnail","poster") if p.get(field)}
    kept={}
    for k,e in entries.items():
        url=safe_url(e.get("url")) if isinstance(e,dict) else ""
        if k in current and not supplied(current[k]) and url and url not in used and now-int(e.get("checkedAt",0))<18*3600:
            kept[k]=e;used.add(url)
    state={k:v for k,v in state.items() if k in current and isinstance(v,dict)}
    candidates=[(k,p) for k,p in current.items() if not supplied(p) and k not in kept and now-int(state.get(k,{}).get("checkedAt",0))>(6*3600 if state.get(k,{}).get("status") in ("absent","duplicate") else 45*60)]
    candidates.sort(key=lambda q:(bool(q[1].get("video")),q[0] not in state,bool(q[1].get("interview")),str(q[1].get("at",""))),reverse=True)
    attempted=0;found=0
    for k,p in candidates[:MAX_REQUESTS]:
        if attempted:time.sleep(1.2)
        attempted+=1
        try:
            req=urllib.request.Request("https://t.me/"+CHANNEL+"/"+k+"?embed=1",headers={"User-Agent":"ShoumanLiveMediaIndex/1.0"})
            with urllib.request.urlopen(req,timeout=8) as response:
                final=urllib.parse.urlsplit(response.geturl())
                if final.hostname!="t.me":raise ValueError("unexpected redirect")
                raw=response.read(600001)
                if len(raw)>600000:raise ValueError("embed too large")
            url=extract(raw.decode("utf-8","replace"),k)
            state[k]={"checkedAt":now,"status":"duplicate" if url in used else ("found" if url else "absent")}
            if url and url not in used:
                kept[k]={"url":url,"checkedAt":now};used.add(url);found+=1
                print("Verified source-post thumbnail:",k)
        except urllib.error.HTTPError as err:
            state[k]={"checkedAt":now,"status":"error"}
            print(f"::warning::Source post {k}: HTTP {err.code}")
            if err.code in (403,429):break
        except Exception as err:
            state[k]={"checkedAt":now,"status":"error"}
            print(f"::warning::Source post {k} unavailable: {type(err).__name__}")
    write(index_path,{"entries":kept})
    write(state_path,state)
    print(f"Original-post media: {attempted} checked, {found} newly recovered, {len(kept)} available.")
if __name__=="__main__":recover()
