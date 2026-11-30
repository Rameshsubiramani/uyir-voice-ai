export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
export const nowIso = () => new Date().toISOString()
export const pad = (n: number) => String(n).padStart(2, '0')
export const todayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const hhmm = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
export const fmtDate = (iso: string) => { const d = new Date(iso); return isNaN(+d) ? iso : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) }
export const fmtDateTime = (iso: string) => { const d = new Date(iso); return isNaN(+d) ? iso : d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) }
export const time12 = (t: string) => { const [h, m] = t.split(':').map(Number); if (isNaN(h)) return t; return `${((h + 11) % 12) + 1}:${pad(m || 0)} ${h < 12 ? 'AM' : 'PM'}` }
export function download(name: string, content: string | Blob, type = 'application/json') {
  const blob = typeof content === 'string' ? new Blob([content], { type }) : content
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click()
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1000)
}
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
export const sanitize = (s: string, max = 1000) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, max)
export function daysAgo(n: number) { const d = new Date(); d.setDate(d.getDate() - n); return d }
/** Simple client-side rate limiter (input validation / abuse protection in the demo). */
export function makeLimiter(max: number, windowMs: number) {
  const hits: number[] = []
  return () => { const t = Date.now(); while (hits.length && t - hits[0] > windowMs) hits.shift(); if (hits.length >= max) return false; hits.push(t); return true }
}
