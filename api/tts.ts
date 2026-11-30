// GET /api/tts?tl=ta&q=... – online voice fallback for devices without a Tamil/Hindi/Telugu/Malayalam/Kannada voice.
// Proxies Google Translate's public text-to-speech (no key; ≤200 chars per request – the client sends sentence chunks).
// Production: replace with BHASHINI TTS or Google Cloud TTS (see README). Returns audio/mpeg.
const LANGS = new Set(['ta', 'en', 'hi', 'te', 'ml', 'kn'])
const hits = new Map<string, number[]>()

export async function GET(req: Request) {
  const url = new URL(req.url)
  const tl = (url.searchParams.get('tl') || 'ta').slice(0, 5).toLowerCase()
  const q = (url.searchParams.get('q') || '').replace(/\s+/g, ' ').trim()
  if (!LANGS.has(tl)) return Response.json({ error: 'unsupported language' }, { status: 400 })
  if (!q || q.length > 200) return Response.json({ error: 'text must be 1-200 characters' }, { status: 400 })
  const ip = (req.headers.get('x-forwarded-for') || 'anon').split(',')[0].trim()
  const now = Date.now(); const h = (hits.get(ip) || []).filter((t) => now - t < 60000)
  if (h.length >= 150) return Response.json({ error: 'rate limited' }, { status: 429 })
  h.push(now); hits.set(ip, h)
  const g = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${tl}&total=1&idx=0&textlen=${q.length}&q=${encodeURIComponent(q)}`
  try {
    const r = await fetch(g, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36', Referer: 'https://translate.google.com/' } })
    const type = r.headers.get('content-type') || ''
    if (!r.ok || !type.includes('audio')) return Response.json({ error: 'tts upstream unavailable', status: r.status }, { status: 502 })
    const buf = await r.arrayBuffer()
    return new Response(buf, { headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': String(buf.byteLength), 'Cache-Control': 'public, max-age=86400, s-maxage=2592000, immutable', 'Access-Control-Allow-Origin': '*' } })
  } catch {
    return Response.json({ error: 'tts unavailable' }, { status: 502 })
  }
}
