// POST /api/transcribe – optional server speech-to-text (OpenAI Whisper-compatible) for browsers without Web Speech API.
// Swap for BHASHINI ASR by implementing the same contract (see README).
export async function POST(req: Request) {
  const key = process.env.OPENAI_API_KEY
  if (!key) return Response.json({ error: 'ASR not configured' }, { status: 501 })
  const fd = await req.formData().catch(() => null)
  const file = fd?.get('file')
  if (!(file instanceof Blob) || file.size > 8 * 1024 * 1024) return Response.json({ error: 'invalid audio' }, { status: 400 })
  const lang = String(fd?.get('lang') || '').slice(0, 2)
  const out = new FormData(); const ext = /mp4|aac|m4a/.test(file.type) ? 'm4a' : /ogg/.test(file.type) ? 'ogg' : /wav/.test(file.type) ? 'wav' : 'webm'; out.append('file', file, `voice.${ext}`); out.append('model', process.env.OPENAI_ASR_MODEL || 'whisper-1'); if (/^(ta|en|hi|te|ml|kn)$/.test(lang)) out.append('language', lang)
  try {
    const r = await fetch(`${(process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '')}/audio/transcriptions`, { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: out })
    if (!r.ok) return Response.json({ error: 'upstream' }, { status: 502 })
    const j = (await r.json()) as { text?: string }
    return Response.json({ text: j.text || '' })
  } catch { return Response.json({ error: 'ASR unavailable' }, { status: 502 }) }
}
