"""Uyir Voice AI – FastAPI reference backend.
Run:  cd backend && python -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt && uvicorn app.main:app --reload --port 8000
REST:  GET /api/health · POST /api/chat · POST /api/transcribe · POST /api/documents/sanitize
WS:    /ws/voice  (send {"text": "...", "via": "voice"} → receive orchestrator results; production streams audio chunks to ASR)
"""
import os
import time
from collections import defaultdict, deque

import httpx
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .agents import orchestrate
from .safety import as_data

app = FastAPI(title="Uyir Voice AI API", version="0.1.0")
app.add_middleware(CORSMiddleware, allow_origins=[o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")], allow_methods=["*"], allow_headers=["*"])

_hits: dict[str, deque] = defaultdict(deque)


def rate_limit(ip: str, limit: int = 20, window: int = 60):
    q = _hits[ip]
    now = time.time()
    while q and now - q[0] > window:
        q.popleft()
    if len(q) >= limit:
        raise HTTPException(429, "rate limited")
    q.append(now)


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=1000)
    via: str = Field(default="text", pattern="^(text|voice)$")


@app.get("/api/health")
def health():
    return {"ok": True, "ai": bool(os.getenv("OPENAI_API_KEY")), "bhashini": bool(os.getenv("BHASHINI_API_KEY"))}


@app.post("/api/chat")
async def chat(body: ChatIn, request: Request):
    rate_limit(request.client.host if request.client else "anon")
    return await orchestrate(body.message, body.via)


@app.post("/api/transcribe")
async def transcribe(file: UploadFile = File(...), lang: str = Form("ta")):
    """Server ASR. Uses Whisper-compatible API if OPENAI_API_KEY is set. For BHASHINI, call the ULCA pipeline
    (ASR task, sourceLanguage=lang) with BHASHINI_USER_ID / BHASHINI_API_KEY – see README."""
    data = await file.read()
    if len(data) > 8 * 1024 * 1024:
        raise HTTPException(413, "audio too large")
    key = os.getenv("OPENAI_API_KEY")
    if not key:
        raise HTTPException(501, "ASR not configured")
    async with httpx.AsyncClient(timeout=60) as c:
        r = await c.post(f"{os.getenv('OPENAI_BASE_URL', 'https://api.openai.com/v1').rstrip('/')}/audio/transcriptions",
                         headers={"Authorization": f"Bearer {key}"}, data={"model": "whisper-1", "language": lang[:2]},
                         files={"file": ("voice.webm", data, file.content_type or "audio/webm")})
    if r.status_code != 200:
        raise HTTPException(502, "ASR upstream error")
    return {"text": r.json().get("text", "")}


class DocIn(BaseModel):
    text: str = Field(max_length=50000)


@app.post("/api/documents/sanitize")
def sanitize(doc: DocIn):
    return {"text": as_data(doc.text)}


@app.websocket("/ws/voice")
async def ws_voice(ws: WebSocket):
    await ws.accept()
    try:
        while True:
            msg = await ws.receive_json()
            text = str(msg.get("text", ""))[:1000]
            if text:
                await ws.send_json({"state": "understanding"})
                await ws.send_json({"state": "done", "result": await orchestrate(text, "voice")})
    except WebSocketDisconnect:
        pass
