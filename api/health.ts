// GET /api/health – tells the app whether server AI is configured (never reveals keys).
export function GET() {
  return Response.json({ ok: true, ai: !!process.env.OPENAI_API_KEY, service: 'uyir-voice-ai', tts: 'online+device', mode: process.env.OPENAI_API_KEY ? 'llm' : 'demo-rules' })
}
