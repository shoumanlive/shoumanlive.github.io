"""English-only translation helpers. No external translation API."""
import re
from functools import lru_cache
MODEL_ID="facebook/m2m100_418M"
@lru_cache(maxsize=512)
def language(s):
    if re.search(r"[\u05d0-\u05ea]",s):return "he"
    if re.search(r"[\u0621-\u064a]",s):return "ar"
    from langdetect import detect_langs, DetectorFactory
    DetectorFactory.seed=0
    plain=re.sub(r"https?://\S+|@\S+","",s)
    if not any(c.isalpha() for c in plain):return "en"
    result=detect_langs(plain)[0]
    return {"zh-cn":"zh","zh-tw":"zh","iw":"he"}.get(result.lang,result.lang)
@lru_cache(maxsize=1)
def engine():
    from transformers import M2M100ForConditionalGeneration,M2M100Tokenizer
    import torch
    torch.set_num_threads(3)
    return M2M100Tokenizer.from_pretrained(MODEL_ID),M2M100ForConditionalGeneration.from_pretrained(MODEL_ID).eval()
def english(text,lang=None):
    import torch
    from rebuild_english import chunks
    src=lang or language(text)
    if src=="en":return text
    tok,model=engine()
    tok.src_lang=src
    lines=[]
    for line in chunks(text,tok):
        if not line:
            lines.append("")
            continue
        with torch.inference_mode():
            ids=model.generate(**tok(line,return_tensors="pt"),forced_bos_token_id=tok.get_lang_id("en"),num_beams=3,max_new_tokens=380)
        out=tok.decode(ids[0],skip_special_tokens=True).strip()
        if len(ids[0])>=380 or not out or re.search(r"[\u05d0-\u05ea\u0621-\u064a]",out):
            raise ValueError("Incomplete translation")
        if sorted(re.findall(r"\d+",line))!=sorted(re.findall(r"\d+",out)):
            raise ValueError("Number mismatch")
        if len(line)>32 and out.casefold()==line.casefold():raise ValueError("Untranslated source")
        lines.append(out)
    return "\n".join(lines)
if __name__=="__main__":
    for code,s in [("fr","Le gouvernement a annoncé une nouvelle décision."),("de","Die Regierung hat eine neue Entscheidung bekannt gegeben."),("he","הממשלה הודיעה על החלטה חדשה"),("ar","أعلنت الحكومة عن قرار جديد")]:
        assert language(s)==code
        t=english(s)
        print(code,t,flush=True)
        assert "government" in t.lower() and "decision" in t.lower()
