"""Retrieval-Augmented Generation (reference stub).

Production: store chunks of clinically reviewed public guidance (MoHFW, NHA, WHO, ICMR, NHS) in PostgreSQL + pgvector,
with metadata {organisation, url, reviewed_on}. Retrieve by embedding similarity, filter by freshness, then pass ONLY the
retrieved text to the LLM and show the organisation + review date to the user. The model must never invent citations.
"""
from dataclasses import dataclass


@dataclass
class Chunk:
    topic: str
    text: str
    organisation: str
    url: str
    reviewed_on: str


KB = [
    Chunk("blood pressure", "High blood pressure often has no symptoms; diagnosis needs repeated readings by a clinician.", "WHO", "https://www.who.int/news-room/fact-sheets", "content prepared 2026-11 – needs clinical review"),
    Chunk("diabetes", "Diabetes means blood sugar stays high over time; regular screening is available at government health centres.", "ICMR", "https://www.icmr.gov.in/", "content prepared 2026-11 – needs clinical review"),
    Chunk("mental health", "Tele-MANAS 14416 offers free, confidential mental health support 24x7.", "MoHFW", "https://telemanas.mohfw.gov.in/", "content prepared 2026-11 – needs clinical review"),
]


def retrieve(query: str, k: int = 3) -> list[Chunk]:
    q = query.lower()
    scored = [(sum(w in c.text.lower() or w in c.topic for w in q.split()), c) for c in KB]
    return [c for s, c in sorted(scored, key=lambda x: -x[0]) if s > 0][:k]
