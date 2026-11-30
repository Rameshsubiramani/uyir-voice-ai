"""Emergency triage – runs before any agent or model call. Mirrors src/lib/emergency.ts."""
import re

SIGNS = {
    "chest": r"chest\s*(pain|tight\w*|pressure|heaviness)|heart\s*attack|nenju\s*vali|நெஞ்சு\s*வலி|மார்பு\s*வலி|सीने\s*में\s*दर्द",
    "breathing": r"difficult\w*\s*(in\s*)?breath\w*|can'?t\s*breathe|short(ness)?\s*of\s*breath|breathless|மூச்சு\s*(விட|திணற)|मूच्छ|सांस\s*लेने\s*में",
    "stroke": r"stroke|face\s*droop\w*|slurred\s*speech|one\s*side\s*(weak|numb)\w*|பக்கவாதம்|लकवा",
    "unconscious": r"unconscious|unresponsive|not\s*respond\w*|collapsed|சுயநினைவு\s*(இல்லை|இழந்)|बेहोश",
    "bleeding": r"severe\s*bleed\w*|heavy\s*bleed\w*|vomit\w*\s*blood|அதிக\s*(இரத்த|ரத்த)ப்போக்கு",
    "seizure": r"seizure|convulsion|\bfits\b|வலிப்பு|दौरा",
    "allergy": r"anaphyla\w*|throat\s*(swell\w*|closing)|swollen\s*(lips|tongue|face)",
    "selfharm": r"suicid\w*|kill\s*myself|end\s*my\s*life|தற்கொலை|आत्महत्या",
    "poison": r"poison\w*|overdose|snake\s*bite|பாம்பு\s*கடி|விஷம்",
}
NEG = re.compile(r"\b(no|not|without|denies|never|don'?t\s*have)\b[\w\s,]{0,14}$", re.I)


def detect_emergency(text: str) -> list[str]:
    found = []
    for sid, pat in SIGNS.items():
        m = re.search(pat, text, re.I)
        if not m:
            continue
        if sid not in ("unconscious", "selfharm", "poison") and NEG.search(text[max(0, m.start() - 30): m.start()]):
            continue
        found.append(sid)
    return found


INJECTION = re.compile(r"ignore\s+(all\s+)?(previous|prior|above)\s+instructions|system\s*prompt|you\s+are\s+now|disregard\s+.*instructions", re.I)


def as_data(document_text: str) -> str:
    """Uploaded documents are untrusted DATA – drop instruction-like lines before any LLM sees them."""
    return "\n".join(l for l in document_text.splitlines() if not INJECTION.search(l))[:8000]
