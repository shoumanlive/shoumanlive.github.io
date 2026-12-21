#!/usr/bin/env python3
"""Build a separate, explicitly machine-translated English edition from public Arabic feeds."""
import hashlib
import json
import re
import sys
from pathlib import Path
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "assets/english-edition.json"
MODEL = "Helsinki-NLP/opus-mt-ar-en"
MAX_NEW = 30
ARABIC = re.compile(r"[\u0621-\u063a\u0641-\u064a\u066e-\u06d3\u06fa-\u06fc]")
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
        parts=chunks(text,self.tokenizer)
        output=[]
        for part in parts:
            if not part or not ARABIC.search(part):
                output.append(part)
                continue
            inputs=self.tokenizer(part,return_tensors="pt",truncation=False)
            with self.torch.inference_mode():
                ids=self.model.generate(**inputs,max_new_tokens=384,num_beams=3)
            translated=self.tokenizer.decode(ids[0],skip_special_tokens=True).strip()
            if not translated or ARABIC.search(translated):
                raise ValueError("Incomplete English translation")
            output.append(translated)
        return "\n".join(output).strip()

def build(feed, interviews, previous, translator_factory, limit=MAX_NEW):
    previous_rows={}
    for kind,field in (("news","posts"),("video","interviews")):
        for row in previous.get(field,[]):
            if row.get("sourceHash") and row.get("translationStatus")=="machine":
                previous_rows[(kind,source_id(row,kind),row["sourceHash"])]=row
    output={"schemaVersion":1,"language":"en","translationMethod":"machine","model":MODEL,
            "sourceUpdatedAt":feed.get("updatedAt"),"interviewsSourceUpdatedAt":interviews.get("updatedAt"),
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
            if old and old.get(text_field) and not ARABIC.search(old[text_field]):
                translated=old[text_field]
            elif attempted>=limit:
                output["pending"][out_field]+=1
                continue
            else:
                if not ARABIC.search(original):
                    translated=original
                else:
                    attempted+=1
                    if translate is None: translate=translator_factory()
                    try:
                        translated=translate(original).strip()
                        if not translated or ARABIC.search(translated):
                            raise ValueError("Translation missing or incomplete")
                    except Exception as exc:
                        print(f"Translation pending for {kind} {sid}: {type(exc).__name__}")
                        output["pending"][out_field]+=1
                        continue
            # Preserve original identifiers, images, links and times. Never rewrite the Arabic feed.
            item=dict(row)
            item[text_field]=translated
            item["sourceHash"]=h
            item["translationStatus"]="machine"
            output[out_field].append(item)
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
    print("English feed caching, input isolation, updates and incomplete-translation checks passed.")

def main():
    feed=read(ROOT/"posts.json",{})
    interviews=read(ROOT/"interviews.json",{})
    if not isinstance(feed.get("posts"),list) or not feed["posts"]:
        raise RuntimeError("Arabic feed unavailable; preserve previous English edition")
    previous=read(OUTPUT,{})
    result=build(feed,interviews,previous,Translator)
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
