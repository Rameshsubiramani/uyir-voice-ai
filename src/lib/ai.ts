// Client for the optional server-side AI (Vercel functions in /api). Keys stay on the server.
let cached: { ok: boolean; ai: boolean; asr: boolean } | null = null
export async function aiStatus() {
  if (cached) return cached
  try {
    const r = await fetch('./api/health', { cache: 'no-store' })
    const j = r.ok && (r.headers.get('content-type') || '').includes('json') ? await r.json() : null
    cached = { ok: !!j?.ok, ai: !!j?.ai, asr: !!j?.ai }
  } catch { cached = { ok: false, ai: false, asr: false } }
  return cached
}
export async function aiChat(body: { message: string; lang: string; agent: string; context: string; history: { role: string; content: string }[] }): Promise<string | null> {
  try {
    const r = await fetch('./api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    if (!r.ok) return null
    const j = await r.json(); return typeof j.reply === 'string' && j.reply ? j.reply : null
  } catch { return null }
}
export async function aiTranscribe(blob: Blob, lang: string): Promise<string | null> {
  try {
    const ext = /mp4|aac|m4a/.test(blob.type) ? 'm4a' : /ogg/.test(blob.type) ? 'ogg' : 'webm'
    const fd = new FormData(); fd.append('file', blob, `voice.${ext}`); fd.append('lang', lang)
    const r = await fetch('./api/transcribe', { method: 'POST', body: fd })
    if (!r.ok) return null
    const j = await r.json(); return j.text || null
  } catch { return null }
}
