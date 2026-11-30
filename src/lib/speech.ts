// Voice engine for Uyir Voice AI.
// TTS: device voices (Web Speech speechSynthesis) with an automatic fallback to the online voice (/api/tts → MP3 via <audio>)
//      when the device has no voice for the language (common for Tamil/Hindi/Telugu/Malayalam/Kannada on Windows & iPhone).
// STT: Web Speech recognition (Chrome/Edge/Android, Safari 14.5+) with silence auto-stop; MediaRecorder + /api/transcribe fallback.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from 'react'

const W = (typeof window !== 'undefined' ? window : {}) as any
export const SpeechRec: any = W.SpeechRecognition || W.webkitSpeechRecognition || null
export const sttSupported = !!SpeechRec
export const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
export const isIOS = typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
export const recorderSupported = typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && 'MediaRecorder' in window

export type TtsEngine = 'auto' | 'device' | 'online'
export type VoiceStatus = { state: 'idle' | 'loading' | 'speaking' | 'error' | 'blocked'; engine?: 'device' | 'online'; lang?: string; message?: string; chunk?: number; total?: number }

// ---------------- status bus ----------------
let status: VoiceStatus = { state: 'idle' }
const subs = new Set<(s: VoiceStatus) => void>()
function setStatus(s: VoiceStatus) { status = s; subs.forEach((f) => f(s)); (W.__voiceLog ||= []).push(s); if (W.__voiceLog.length > 200) W.__voiceLog.shift() }
export const getVoiceStatus = () => status
export function useVoiceStatus() {
  const [s, set] = useState(status)
  useEffect(() => { subs.add(set); return () => { subs.delete(set) } }, [])
  return s
}

// ---------------- config ----------------
const cfg = { engine: 'auto' as TtsEngine, rate: 1 }
export function configureVoice(p: Partial<typeof cfg>) { Object.assign(cfg, p) }

// ---------------- voices ----------------
let voices: SpeechSynthesisVoice[] = []
function refreshVoices() { try { voices = speechSynthesis.getVoices() || [] } catch { voices = [] } }
if (ttsSupported) {
  refreshVoices()
  try { speechSynthesis.addEventListener('voiceschanged', refreshVoices) } catch { (speechSynthesis as any).onvoiceschanged = refreshVoices }
}
/** getVoices() is empty until 'voiceschanged' fires (Chrome) – wait briefly for it. */
export function voicesReady(timeout = 1200): Promise<SpeechSynthesisVoice[]> {
  if (!ttsSupported) return Promise.resolve([])
  refreshVoices(); if (voices.length) return Promise.resolve(voices)
  return new Promise((res) => {
    const t0 = Date.now()
    const iv = setInterval(() => { refreshVoices(); if (voices.length || Date.now() - t0 > timeout) { clearInterval(iv); res(voices) } }, 100)
  })
}
const norm = (l: string) => (l || '').replace('_', '-').toLowerCase()
export function pickVoice(bcp: string): SpeechSynthesisVoice | null {
  if (!ttsSupported) return null
  if (!voices.length) refreshVoices()
  const want = norm(bcp), p = want.split('-')[0]
  const exact = voices.filter((v) => norm(v.lang) === want)
  const prefix = voices.filter((v) => norm(v.lang).split('-')[0] === p)
  const best = (list: SpeechSynthesisVoice[]) => list.find((v) => /google|natural|online/i.test(v.name)) || list.find((v) => v.localService) || list[0]
  return best(exact) || best(prefix) || null
}
export const hasVoiceFor = (bcp: string) => !!pickVoice(bcp)
/** Which engine will actually be used for a language. */
export function engineFor(bcp: string, engine: TtsEngine = cfg.engine): 'device' | 'online' {
  if (engine === 'online') return 'online'
  if (engine === 'device') return ttsSupported ? 'device' : 'online'
  return ttsSupported && hasVoiceFor(bcp) ? 'device' : 'online'
}
export function voiceInfo(bcp: string) {
  const v = pickVoice(bcp)
  return { device: v ? `${v.name} (${v.lang})` : null, engine: engineFor(bcp), totalVoices: voices.length }
}

// ---------------- text prep ----------------
const SCRIPT: [RegExp, string][] = [[/[\u0B80-\u0BFF]/g, 'ta-IN'], [/[\u0900-\u097F]/g, 'hi-IN'], [/[\u0C00-\u0C7F]/g, 'te-IN'], [/[\u0C80-\u0CFF]/g, 'kn-IN'], [/[\u0D00-\u0D7F]/g, 'ml-IN']]
export function langOfText(text: string, fallback: string) {
  let best = '', n = 0
  for (const [re, l] of SCRIPT) { const c = (text.match(re) || []).length; if (c > n) { n = c; best = l } }
  const latin = (text.match(/[A-Za-z]/g) || []).length
  if (best && n >= latin * 0.5) return best
  if (latin) return norm(fallback).startsWith('en') ? fallback : 'en-IN'
  return best || fallback
}
export function cleanForSpeech(t: string) {
  return t.replace(/https?:\/\/\S+/g, ' ').replace(/\p{Extended_Pictographic}/gu, ' ').replace(/[*_#>•`|[\]{}]/g, ' ')
    .replace(/[→←↑↓▲▼✓✔✘]/g, ' ').replace(/\s·\s/g, ', ').replace(/\s+–\s+/g, ', ').replace(/°F/g, ' degree F').replace(/[ \t]+/g, ' ').trim()
}
/** Split into sentence chunks ≤ max chars, each tagged with its own language (replies often mix Tamil + English). */
export function chunkText(text: string, fallbackLang: string, max = 160): { text: string; lang: string }[] {
  const sentences = cleanForSpeech(text).split(/\n+|(?<=[.!?।॥])\s+/).map((x) => x.trim()).filter((x) => /[\p{L}\p{N}]/u.test(x))
  const pieces: string[] = []
  for (const s of sentences) {
    if (s.length <= max) { pieces.push(s); continue }
    let cur = ''
    for (const part of s.split(/(?<=[,;:])\s+|\s+/)) {
      if ((cur + ' ' + part).trim().length > max && cur) { pieces.push(cur.trim()); cur = '' }
      cur += ' ' + (part.length > max ? part.slice(0, max) : part)
    }
    if (cur.trim()) pieces.push(cur.trim())
  }
  const out: { text: string; lang: string }[] = []
  for (const p of pieces) {
    const lang = langOfText(p, fallbackLang)
    const last = out[out.length - 1]
    if (last && last.lang === lang && (last.text + ' ' + p).length <= max) last.text += ' ' + p
    else out.push({ text: p, lang })
  }
  return out
}

// ---------------- playback ----------------
const audio: HTMLAudioElement | null = typeof Audio !== 'undefined' ? new Audio() : null
if (audio) { audio.preload = 'auto'; (audio as any).playsInline = true; audio.setAttribute('playsinline', '') }
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA='
let unlocked = false
/** Call inside a user gesture (tap/click/key). iOS Safari & Chrome autoplay rules need this before speech can start later from async code. */
export function unlockAudio() {
  if (unlocked) return
  unlocked = true
  try { if (ttsSupported) { refreshVoices(); const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u) } } catch { /* ignore */ }
  try { if (audio && audio.paused) { audio.src = SILENT; audio.play().catch(() => { unlocked = false }) } } catch { /* ignore */ }
}
export const isUnlocked = () => unlocked

let token = 0
let lastCancel = 0
let keepAlive: ReturnType<typeof setInterval> | undefined
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
export const ttsUrl = (text: string, lang: string) => `./api/tts?tl=${encodeURIComponent(lang.split('-')[0])}&q=${encodeURIComponent(text)}`

export function stopSpeaking() {
  token++
  if (ttsSupported) { try { speechSynthesis.cancel() } catch { /* ignore */ } lastCancel = Date.now() }
  if (audio) { try { audio.pause(); audio.removeAttribute('src'); audio.load() } catch { /* ignore */ } }
  if (keepAlive) clearInterval(keepAlive)
  if (status.state !== 'idle') setStatus({ state: 'idle' })
}

type ChunkResult = 'ok' | 'fail' | 'stopped' | 'blocked'
async function speakDevice(text: string, lang: string, rate: number, my: number): Promise<ChunkResult> {
  // Chrome bug: speak() straight after cancel() is silently dropped – wait a moment.
  const since = Date.now() - lastCancel; if (since < 150) await sleep(150 - since)
  if (my !== token) return 'stopped'
  return new Promise<ChunkResult>((resolve) => {
    let started = false, done = false
    const finish = (r: ChunkResult) => { if (done) return; done = true; clearTimeout(startT); clearTimeout(endT); resolve(r) }
    const u = new SpeechSynthesisUtterance(text)
    u.lang = lang; u.rate = Math.max(0.5, Math.min(2, rate)); u.pitch = 1; u.volume = 1
    const v = pickVoice(lang); if (v) { try { u.voice = v } catch { /* ignore */ } }
    u.onstart = () => { started = true }
    u.onend = () => finish('ok')
    u.onerror = (e: any) => finish(e?.error === 'interrupted' || e?.error === 'canceled' ? (my !== token ? 'stopped' : 'fail') : e?.error === 'not-allowed' ? 'blocked' : 'fail')
    // Never-started watchdog (no voice / engine stuck) and Chrome's "onend never fires" guard.
    const startT = setTimeout(() => { if (!started && !done) { try { speechSynthesis.cancel() } catch { /* ignore */ } lastCancel = Date.now(); finish('fail') } }, 4000)
    const endT = setTimeout(() => finish('ok'), 4000 + (text.length * 110) / u.rate)
    try { if (speechSynthesis.paused) speechSynthesis.resume(); speechSynthesis.speak(u) } catch { finish('fail') }
  })
}
async function speakOnline(text: string, lang: string, rate: number, my: number, onPlaying?: () => void): Promise<ChunkResult> {
  if (!audio) return 'fail'
  if (my !== token) return 'stopped'
  return new Promise<ChunkResult>((resolve) => {
    let done = false
    const finish = (r: ChunkResult) => { if (done) return; done = true; clearTimeout(t); audio.onended = null; audio.onerror = null; audio.onplaying = null; resolve(r) }
    const t = setTimeout(() => finish('fail'), 25000)
    audio.onended = () => finish('ok')
    audio.onplaying = () => { if (my === token) onPlaying?.() }
    audio.onerror = () => finish(my !== token ? 'stopped' : 'fail')
    audio.src = ttsUrl(text, lang)
    audio.defaultPlaybackRate = audio.playbackRate = Math.max(0.5, Math.min(2, rate))
    ;(audio as any).preservesPitch = true
    audio.play().then(() => { audio.playbackRate = Math.max(0.5, Math.min(2, rate)) }).catch((e: any) => finish(e?.name === 'NotAllowedError' ? 'blocked' : my !== token || e?.name === 'AbortError' ? 'stopped' : 'fail'))
  })
}

export interface SpeakOpts { rate?: number; engine?: TtsEngine; onStart?: () => void; onEnd?: (ok: boolean) => void }
const LANG_NAME: Record<string, string> = { ta: 'Tamil', en: 'English', hi: 'Hindi', te: 'Telugu', ml: 'Malayalam', kn: 'Kannada' }
/** Speak text (chunked by sentence, language per chunk). Resolves true if everything was played. Never fails silently: status bus reports errors. */
export async function speak(text: string, bcp: string, opts: SpeakOpts = {}): Promise<boolean> {
  stopSpeaking()
  const my = token
  const rate = opts.rate ?? cfg.rate, engine = opts.engine ?? cfg.engine
  const chunks = chunkText(text, bcp)
  if (!chunks.length) { opts.onEnd?.(true); return true }
  if (ttsSupported && !voices.length && engine !== 'online') await voicesReady(1000)
  if (my !== token) return false
  let preferOnline = false, started = false, okAll = true
  keepAlive = setInterval(() => { try { if (ttsSupported && speechSynthesis.paused) speechSynthesis.resume() } catch { /* ignore */ } }, 4000)
  for (let i = 0; i < chunks.length; i++) {
    if (my !== token) return false
    const c = chunks[i]
    let eng = preferOnline ? 'online' : engineFor(c.lang, engine)
    const name = LANG_NAME[c.lang.split('-')[0]] || c.lang
    setStatus({ state: eng === 'online' && i === 0 ? 'loading' : 'speaking', engine: eng, lang: name, chunk: i + 1, total: chunks.length })
    if (!started) { started = true; opts.onStart?.() }
    if (eng === 'online' && i + 1 < chunks.length && engineFor(chunks[i + 1].lang, engine) === 'online') fetch(ttsUrl(chunks[i + 1].text, chunks[i + 1].lang)).catch(() => {}) // prefetch next
    const playing = () => setStatus({ state: 'speaking', engine: 'online', lang: name, chunk: i + 1, total: chunks.length })
    let r: ChunkResult = eng === 'device' ? await speakDevice(c.text, c.lang, rate, my) : await speakOnline(c.text, c.lang, rate, my, playing)
    if (r === 'stopped' || my !== token) return false
    if (r === 'fail' && eng === 'device' && engine !== 'device') { preferOnline = true; eng = 'online'; setStatus({ state: 'loading', engine: 'online', lang: name, chunk: i + 1, total: chunks.length }); r = await speakOnline(c.text, c.lang, rate, my, playing) }
    else if (r === 'fail' && eng === 'online' && ttsSupported && hasVoiceFor(c.lang)) { r = await speakDevice(c.text, c.lang, rate, my) }
    if (my !== token) return false
    if (r === 'blocked') {
      if (keepAlive) clearInterval(keepAlive)
      setStatus({ state: 'blocked', message: 'The browser blocked automatic audio. Tap ▶ Play to hear the reply. · ஒலி தடுக்கப்பட்டது – கேட்க ▶ அழுத்தவும்.' })
      opts.onEnd?.(false); return false
    }
    if (r === 'fail') {
      okAll = false
      if (i === chunks.length - 1 || eng === 'online') {
        if (keepAlive) clearInterval(keepAlive)
        setStatus({ state: 'error', engine: eng, lang: name, message: eng === 'online'
          ? `Could not play the ${name} voice (online voice unreachable${navigator.onLine ? '' : ' – you are offline'}). The reply is shown as text. · குரல் இயக்க முடியவில்லை; பதில் எழுத்தில் உள்ளது.`
          : `This device could not speak ${name}. Switch "Voice" to Online voice in settings. · இந்தச் சாதனத்தில் ${name} குரல் இல்லை.` })
        opts.onEnd?.(false); return false
      }
    }
  }
  if (keepAlive) clearInterval(keepAlive)
  if (my === token) setStatus({ state: 'idle' })
  opts.onEnd?.(okAll)
  return okAll
}

// ---------------- speech recognition ----------------
export const STT_ERRORS: Record<string, { en: string; ta: string }> = {
  'not-allowed': { en: 'Microphone permission is blocked. Click the 🔒/🎤 icon in the address bar → Allow microphone, then tap the mic again.', ta: 'மைக்ரோஃபோன் அனுமதி தடுக்கப்பட்டுள்ளது. முகவரிப் பட்டியில் 🔒 → Microphone → Allow தேர்ந்தெடுத்து மீண்டும் மைக்கை அழுத்தவும்.' },
  'service-not-allowed': { en: 'Speech recognition is not allowed in this browser (on iPhone enable Settings → Siri & Search → Siri / Dictation). You can type instead.', ta: 'இந்த உலாவியில் பேச்சு அடையாளம் அனுமதிக்கப்படவில்லை (iPhone: Settings → Siri / Dictation இயக்கவும்). தட்டச்சு செய்யலாம்.' },
  'no-speech': { en: 'Your voice was not heard clearly. Please speak again.', ta: 'உங்கள் குரல் தெளிவாக கேட்கவில்லை. தயவுசெய்து மீண்டும் பேசுங்கள்.' },
  'audio-capture': { en: 'No microphone was found. Check that a microphone is connected and not used by another app.', ta: 'மைக்ரோஃபோன் கிடைக்கவில்லை. மைக் இணைக்கப்பட்டுள்ளதா எனப் பாருங்கள்.' },
  'network': { en: 'Speech recognition needs internet (the browser sends audio to its speech service). Check your connection or type instead.', ta: 'பேச்சு அடையாளத்திற்கு இணையம் தேவை. இணைப்பைச் சரிபார்க்கவும் அல்லது தட்டச்சு செய்யவும்.' },
  'language-not-supported': { en: 'This browser cannot recognise speech in the selected language. Try Chrome / Edge, or choose English, or type.', ta: 'தேர்ந்தெடுத்த மொழியில் இந்த உலாவி பேச்சை அடையாளம் காணாது. Chrome / Edge பயன்படுத்தவும் அல்லது தட்டச்சு செய்யவும்.' },
  'unsupported': { en: 'This browser has no built-in speech recognition. Use Chrome or Edge (PC/Android) or Safari (iPhone), or type below.', ta: 'இந்த உலாவியில் பேச்சு அடையாளம் இல்லை. Chrome / Edge (PC/Android) அல்லது Safari (iPhone) பயன்படுத்தவும், அல்லது தட்டச்சு செய்யவும்.' },
}
export interface Recognition { stop: () => void; abort: () => void }
/** Start live recognition. Calls onFinal once with the transcript ('' if nothing heard) or onError with a code from STT_ERRORS. */
export function startRecognition(o: { lang: string; onInterim?: (t: string) => void; onFinal: (t: string, conf: number) => void; onError: (code: string) => void; onStart?: () => void; silenceMs?: number; noSpeechMs?: number }): Recognition | null {
  if (!SpeechRec) { o.onError('unsupported'); return null }
  let rec: any
  try { rec = new SpeechRec() } catch { o.onError('unsupported'); return null }
  rec.lang = o.lang; rec.interimResults = true; rec.maxAlternatives = 1
  rec.continuous = !isIOS // iOS Safari is unreliable with continuous mode
  let finalText = '', interim = '', conf = 1, errored = false, ended = false
  let silenceT: ReturnType<typeof setTimeout> | undefined
  const armSilence = (ms: number) => { if (silenceT) clearTimeout(silenceT); silenceT = setTimeout(() => { try { rec.stop() } catch { /* ignore */ } }, ms) }
  rec.onstart = () => { o.onStart?.(); armSilence(o.noSpeechMs ?? 9000) }
  rec.onresult = (e: any) => {
    let f = '', it = ''
    for (let i = 0; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) { f += r[0].transcript + ' '; if (r[0].confidence) conf = r[0].confidence } else it += r[0].transcript }
    finalText = f; interim = it
    o.onInterim?.((f + it).trim())
    armSilence(o.silenceMs ?? 1800)
  }
  rec.onerror = (e: any) => {
    const code = e?.error || 'unknown'
    if (code === 'aborted') return
    if (code === 'no-speech' && (finalText || interim)) return
    errored = true; if (silenceT) clearTimeout(silenceT); o.onError(code)
  }
  rec.onend = () => {
    if (ended) return; ended = true
    if (silenceT) clearTimeout(silenceT)
    if (errored) return
    o.onFinal((finalText || interim).replace(/\s+/g, ' ').trim(), conf) // Safari often ends without isFinal → use interim
  }
  try { rec.start() } catch { o.onError('not-allowed'); return null }
  return { stop: () => { try { rec.stop() } catch { /* ignore */ } }, abort: () => { errored = true; try { rec.abort() } catch { /* ignore */ } } }
}

/** Compressed voice-note recorder with noise suppression + simple voice-activity detection (auto-stop on silence). iOS Safari records audio/mp4. */
export async function recordVoiceNote(opts: { onLevel?: (v: number) => void; silenceMs?: number; maxMs?: number }) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true, channelCount: 1 } })
  const MR = (window as any).MediaRecorder
  const mime = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/aac'].find((m) => MR?.isTypeSupported?.(m)) || ''
  const rec: MediaRecorder = new MR(stream, mime ? { mimeType: mime, audioBitsPerSecond: 24000 } : undefined)
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data) }
  const AC = (window as any).AudioContext || (window as any).webkitAudioContext
  const ac: AudioContext = new AC(); const an = ac.createAnalyser(); an.fftSize = 512
  ac.createMediaStreamSource(stream).connect(an)
  const buf = new Uint8Array(an.fftSize)
  let lastVoice = Date.now(); const started = Date.now(); let heard = false
  let raf = 0
  const done = new Promise<Blob>((res) => {
    rec.onstop = () => { cancelAnimationFrame(raf); stream.getTracks().forEach((t) => t.stop()); ac.close().catch(() => {}); res(new Blob(chunks, { type: rec.mimeType || mime || 'audio/webm' })) }
  })
  const tick = () => {
    an.getByteTimeDomainData(buf)
    let sum = 0; for (const b of buf) sum += ((b - 128) / 128) ** 2
    const rms = Math.sqrt(sum / buf.length); opts.onLevel?.(Math.min(1, rms * 6))
    if (rms > 0.035) { lastVoice = Date.now(); heard = true }
    const now = Date.now()
    if ((heard && now - lastVoice > (opts.silenceMs ?? 1800)) || now - started > (opts.maxMs ?? 30000)) { if (rec.state === 'recording') rec.stop(); return }
    raf = requestAnimationFrame(tick)
  }
  rec.start(250); tick()
  return { stop: () => { if (rec.state === 'recording') rec.stop() }, done, heard: () => heard }
}
export const extForMime = (m: string) => (/mp4|aac|m4a/.test(m) ? 'm4a' : /ogg/.test(m) ? 'ogg' : /wav/.test(m) ? 'wav' : 'webm')
