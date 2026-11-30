# Uyir Voice AI – Multilingual Agentic Healthcare Assistant
**உங்கள் குரலில் ஆரோக்கியம் – Healthcare at Your Voice**

A voice-first, Tamil-first health *information* assistant (Tamil, English, Tanglish, Hindi, Telugu, Malayalam, Kannada UI).
It is **not a doctor**: it doesn't diagnose, prescribe, or change medicines. Emergency triage runs before every agent.

> Prototype for academic demonstration. Health content was prepared Nov 2026 and has not been clinically reviewed yet.

## Features (20 screens)
Splash/onboarding, language, login (local or demo guest), profile, dashboard, Talk to AI (voice + text, speaker/repeat/stop/speed, "why am I seeing this"), symptom checker (one question at a time, structured summary), emergency (112/108, NOT auto-dialled), prescription scanner (OCR + confirm-every-field), medication reminders (browser notifications), lab report explainer (image/PDF; printed ranges, trend chart), health timeline/records, nearby hospitals (OpenStreetMap), appointment booking (8-step simulated), family/caregiver, preventive care, wearables (simulated), privacy & consent (export/delete/audit/retention), conversation history, health education (sources), ABDM/digital health info, offline mode, demo scenarios.

## Run locally
```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # type-check + production build to dist/
node tests/e2e.mjs   # Playwright e2e (needs Chrome; set CHROME path in the file)
```

## Voice (works without keys)
- **Spoken replies:** the app uses the device voice if one is installed for that language. Otherwise it switches automatically to the **online voice** (`/api/tts`, MP3 played in an `<audio>` element), which covers Tamil, Hindi, Telugu, Malayalam, Kannada and English. You can choose Automatic, Device voice or Online voice in Talk → Voice, or in Privacy & Consent.
- Replies are split into sentences of 160 characters or fewer (this avoids Chrome's ~15 s cut-off). Each sentence is spoken in its own language, so mixed Tamil and English replies read correctly. Speaker, Repeat, Stop and speed work with both voices.
- Audio is unlocked on the first tap (needed on iPhone Safari). If playback fails or the browser blocks it, a status message says so; it never fails silently.
- **Speech input:** uses the browser's built-in speech recognition (Chrome and Edge on PC and Android, Safari 14.5+ on iPhone). It shows a live transcript, stops when you go quiet and lets you edit the text before sending. Errors (permission, no speech, network, language) are explained in Tamil and English. Other browsers record a voice note (webm/ogg or mp4 on iOS) and send it to `/api/transcribe`, which needs `OPENAI_API_KEY`.
- **Hands-free:** after a reply is spoken, the app can start listening again. Pressing the mic stops any speech in progress.
- Symptom questions, emergency steps, education topics and medicine reminders can all be read aloud.
- `/api/tts` uses Google Translate's public text-to-speech endpoint, which needs no key but is unofficial and may be rate-limited. For production, switch to BHASHINI TTS or Google Cloud Text-to-Speech.
- Tests: `node tests/voice.mjs [baseUrl]` checks TTS and STT with mocked speech in Chrome and WebKit, plus real playback of the online voice.

## AI keys (optional)
Without keys the app runs in a clearly labelled **rule-based demo mode** (agents, triage, OCR, parsing all work in-browser).
To enable LLM replies and server speech-to-text, set **server-side** env vars in Vercel (Project → Settings → Environment Variables):

| Var | Purpose |
|---|---|
| `OPENAI_API_KEY` | enables `/api/chat` LLM replies and `/api/transcribe` (Whisper) |
| `OPENAI_MODEL` | default `gpt-4o-mini` |
| `OPENAI_BASE_URL` | any OpenAI-compatible endpoint |
| `OPENAI_ASR_MODEL` | default `whisper-1` |

Never put keys in `VITE_*` variables or frontend code. The server repeats emergency detection and enforces a safety prompt and rate limit.

## Architecture
- **Frontend**: React 19 + TypeScript + Vite + Tailwind v4, PWA (service worker, offline shell), HashRouter.
- **Agents** (`src/lib/orchestrator.ts`): Orchestrator → Voice, Symptom, Prescription, Report, Medication, Hospital, Appointment, Preventive, Emergency, Caregiver, Knowledge (RAG over curated sources in `src/lib/sources.ts`).
- **Speech**: Web Speech API (STT/TTS), MediaRecorder Opus 16 kbps with noise suppression and silence detection → `/api/transcribe` when configured.
- **Documents**: tesseract.js (eng+tam) OCR with preprocessing, pdf.js for text PDFs, prompt-injection filtering (documents are data).
- **Storage**: AES-GCM-256 encrypted localStorage (non-extractable key in IndexedDB), PBKDF2 password hash, FHIR R4-shaped export.
- **Serverless** (`api/`): `health`, `chat`, `transcribe` on Vercel Functions.
- **Reference backend** (`backend/`): FastAPI with orchestrator, safety, RAG stub, REST + WebSocket `/ws/voice`.

```bash
cd backend && python -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt && cp .env.example .env
uvicorn app.main:app --reload --port 8000
```

## BHASHINI integration (production)
Register at https://bhashini.gov.in/ → get a ULCA user ID + API key → call the pipeline config endpoint for `asr`, `translation`, `tts` with `sourceLanguage` (ta/hi/te/ml/kn) → call the compute endpoint with base64 audio. Put the call in `backend/app/main.py:/api/transcribe` (or a Vercel function), keyed by `BHASHINI_*` env vars.

## Simulated / limits
- Appointments, wearables, ABDM linking, and the caregiver alerts are **simulated**. Nothing is sent to hospitals or to ABDM.
- Hospital data comes from OpenStreetMap (Overpass → Photon → demo list). It may be incomplete; call the hospital before you go.
- OCR of handwriting is unreliable, so every extracted field must be confirmed. Scanned PDFs need the image route.
- Reminders fire only while the app or tab is open (no push server).
- This is not a medical device and is not certified under any clinical or regulatory standard.

## Deploy (Vercel)
`vercel.json` sets the Vite framework, `npm run build`, output `dist`, and security headers. The `api/*.ts` files deploy as functions.
