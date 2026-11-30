import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Mic, Square, Send, Volume2, Repeat, Trash2, Keyboard, VolumeX, AudioLines } from 'lucide-react'
import { useStore } from '../lib/store'
import { useChat } from '../lib/useChat'
import { LANGS, TEXT, bcp, tr } from '../lib/i18n'
import { STT_ERRORS, hasVoiceFor, langOfText, recordVoiceNote, recorderSupported, speak, startRecognition, stopSpeaking, sttSupported, ttsSupported, unlockAudio, voiceInfo, voicesReady } from '../lib/speech'
import { detectLang } from '../lib/orchestrator'
import { aiStatus, aiTranscribe } from '../lib/ai'
import ChatMessage from '../components/ChatMessage'
import { Notice, PageHead } from '../components/ui'
import type { Lang } from '../lib/types'

type VState = 'ready' | 'listening' | 'processing' | 'understanding' | 'generating' | 'speaking'
const STATES: VState[] = ['ready', 'listening', 'processing', 'understanding', 'generating', 'speaking']

export default function TalkPage() {
  const { s, update } = useStore(); const nav = useNavigate()
  const { conv, send, newConversation } = useChat()
  const [params, setParams] = useSearchParams()
  const [lang, setLang] = useState<Lang>(s.lang || 'ta')
  const [state, setState] = useState<VState>('ready')
  const [interim, setInterim] = useState('')
  const [draft, setDraft] = useState('')
  const [draftVia, setDraftVia] = useState<'voice' | 'text' | 'scenario'>('text')
  const [unclear, setUnclear] = useState(false)
  const [level, setLevel] = useState(0)
  const [autoSend, setAutoSend] = useState(true)
  const [note, setNote] = useState('')
  const [, setVoicesTick] = useState(0)
  const recRef = useRef<{ stop: () => void } | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const mounted = useRef(true)
  const listenRef = useRef<() => void>(() => {})
  const rate = s.settings.speechRate
  const msgs = conv?.messages || []
  const lastAi = [...msgs].reverse().find((m) => m.role === 'ai')
  const setSetting = <K extends keyof typeof s.settings>(k: K, v: (typeof s.settings)[K]) => update((x) => ({ ...x, settings: { ...x.settings, [k]: v } }))

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [msgs.length, state])
  useEffect(() => { mounted.current = true; voicesReady(3000).then(() => mounted.current && setVoicesTick((n) => n + 1)); return () => { mounted.current = false; stopSpeaking(); recRef.current?.stop() } }, [])

  /** Speak a reply. After it finishes, optionally listen again (hands-free mode). */
  const say = (text: string, l?: string, thenListen = false) => {
    const code = l || langOfText(text, bcp(lang))
    setState('speaking')
    speak(text, code, { rate, onEnd: () => { if (!mounted.current) return; setState('ready'); if (thenListen && s.settings.autoListen) setTimeout(() => mounted.current && listenRef.current(), 400) } })
  }

  const process = async (text: string, via: 'voice' | 'text' | 'scenario') => {
    if (!text.trim()) return
    stopSpeaking(); setDraft(''); setInterim(''); setUnclear(false)
    setState('understanding'); await new Promise((r) => setTimeout(r, 350))
    setState('generating')
    const r = await send(text, via)
    if (!r) { setState('ready'); return }
    // Emergency: the Emergency page reads the safety steps aloud itself (speaking here would be cut off by navigation).
    if (r.emergency) { nav(`/emergency?signs=${r.emergency.signs.join(',')}&from=talk${s.settings.autoSpeak ? '&speak=1' : ''}`); return }
    const replyLang = r.detected === 'ta' ? 'ta-IN' : r.detected === 'tanglish' ? 'en-IN' : bcp(r.detected)
    if (s.settings.autoSpeak) say(r.text, replyLang, via === 'voice')
    else setState('ready')
  }

  // Scenario / deep-link input (?say=...)
  useEffect(() => {
    const q = params.get('say')
    if (!q) return
    setParams({}, { replace: true })
    newConversation()
    setDraftVia('scenario'); setState('processing'); setDraft(q)
    const t = setTimeout(() => process(q, 'scenario'), 900)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const showErr = (code: string) => {
    if (code === 'no-speech') { setUnclear(true); return }
    const m = STT_ERRORS[code]
    setNote(m ? `${m.en}\n${m.ta}` : `Speech recognition error (${code}). You can type instead. · பிழை – தட்டச்சு செய்யலாம்.`)
  }
  const afterTranscript = (t: string, conf: number) => {
    recRef.current = null; setLevel(0)
    if (!t || (conf > 0 && conf < 0.3)) { setUnclear(true); setState('ready'); setInterim(''); return }
    setDraft(t); setDraftVia('voice'); setInterim('')
    update((x) => ({ ...x, audit: [{ at: new Date().toISOString(), action: 'Voice input transcribed', detail: `${lang} · ${t.length} chars` }, ...x.audit] }))
    if (autoSend) process(t, 'voice'); else setState('ready')
  }

  const startListening = async () => {
    unlockAudio(); stopSpeaking() // tapping the mic interrupts any reply being spoken
    recRef.current?.stop()
    setUnclear(false); setNote(''); setInterim(''); setDraft('')
    if (sttSupported) {
      const r = startRecognition({
        lang: bcp(lang),
        onStart: () => setState('listening'),
        onInterim: (t) => setInterim(t),
        onFinal: (t, conf) => { setState('processing'); afterTranscript(t, conf) },
        onError: (code) => { recRef.current = null; setState('ready'); setInterim(''); showErr(code) },
      })
      recRef.current = r
      if (r) setState('listening')
      return
    }
    // Fallback (Firefox, some in-app browsers): record a compressed voice note → server speech-to-text if configured.
    if (!recorderSupported) { showErr('unsupported'); return }
    try {
      setState('listening')
      const r = await recordVoiceNote({ onLevel: setLevel })
      recRef.current = r
      const blob = await r.done; recRef.current = null; setLevel(0)
      if (!r.heard()) { setUnclear(true); setState('ready'); return }
      setState('processing')
      const st = await aiStatus()
      const t = st.asr ? await aiTranscribe(blob, lang) : null
      if (t) afterTranscript(t, 1)
      else { setNote(`${STT_ERRORS.unsupported.en} (Voice note recorded – ${Math.round(blob.size / 1024)} KB – but server speech-to-text is not configured, so it cannot be converted to text here.)\n${STT_ERRORS.unsupported.ta}`); setState('ready') }
    } catch (e) { showErr((e as Error)?.name === 'NotAllowedError' ? 'not-allowed' : 'audio-capture'); setState('ready') }
  }
  listenRef.current = startListening
  const stopListening = () => { recRef.current?.stop() }

  const voiceOk = hasVoiceFor(bcp(lang))
  const vinfo = voiceInfo(bcp(lang))
  const langName = LANGS.find((l) => l.code === lang)?.english || 'English'
  return (
    <div className="mx-auto max-w-3xl">
      <PageHead k="talk" sub="Voice Agent + Healthcare Orchestrator">
        <select aria-label="Speech language" data-testid="talk-lang" className="input !min-h-11 !w-auto !py-2" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
          {LANGS.map((l) => <option key={l.code} value={l.code}>{l.native}</option>)}
        </select>
      </PageHead>

      {!sttSupported && <Notice tone="warn"><span data-testid="stt-unsupported">{STT_ERRORS.unsupported.en}<br /><span className="ta">{STT_ERRORS.unsupported.ta}</span></span></Notice>}
      <div className="card mt-3 flex flex-col items-center gap-4 !py-6 text-center">
        <div className="flex flex-wrap justify-center gap-1.5" data-testid="voice-states">
          {STATES.map((st, i) => <span key={st} className={`chip ${state === st ? 'bg-brand text-white' : 'bg-slate-100 text-slate-500'}`}>{i + 1}. {tr(s.lang, st)}</span>)}
        </div>
        <button onClick={state === 'listening' ? stopListening : startListening} data-testid="mic" aria-label={state === 'listening' ? tr(s.lang, 'stop') : tr(s.lang, 'speakNow')}
          className={`relative grid h-36 w-36 place-items-center rounded-full text-white shadow-2xl transition active:scale-95 ${state === 'listening' ? 'bg-red-600' : 'bg-gradient-to-br from-emerald-500 to-sky-600'}`}>
          {state === 'listening' && <span className="pulse-ring" />}
          {state === 'listening' ? <Square size={52} /> : <Mic size={64} />}
        </button>
        {state === 'listening' && <div className="wave flex h-8 items-center text-red-500" style={{ opacity: 0.4 + level }}><span /><span /><span /><span /><span /></div>}
        <div className="flex flex-wrap justify-center gap-2">
          <button className="btn-primary" onClick={startListening} disabled={state === 'listening'} data-testid="speak-now"><Mic size={20} />{tr(s.lang, 'speakNow')}</button>
          <button className="btn-danger" onClick={stopListening} disabled={state !== 'listening'}><Square size={18} />{tr(s.lang, 'stop')}</button>
        </div>
        {interim && <p className="w-full rounded-2xl bg-emerald-50 p-3 text-lg font-semibold text-emerald-900" data-testid="live-transcript">“{interim}”</p>}
        {unclear && <div className="w-full" data-testid="unclear"><Notice tone="warn"><p className="ta text-base font-bold">{TEXT.unclearTa}</p><p>{TEXT.unclearEn}</p></Notice></div>}
        {note && <div className="w-full whitespace-pre-line text-left" data-testid="voice-note"><Notice tone="warn">{note}</Notice></div>}
        <label className="flex items-center gap-2 text-sm muted"><input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={autoSend} onChange={(e) => setAutoSend(e.target.checked)} data-testid="auto-send" />Send automatically after I stop speaking (untick to edit the text first)</label>
      </div>

      <div className="card mt-3 !p-3 text-sm" data-testid="voice-settings">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-bold">🔊 Voice · குரல்:</span>
          <select aria-label="Reply voice" data-testid="tts-engine" className="input !min-h-10 !w-auto !py-1.5" value={s.settings.ttsEngine || 'auto'} onChange={(e) => setSetting('ttsEngine', e.target.value as 'auto' | 'device' | 'online')}>
            <option value="auto">Automatic (best available)</option><option value="device">Device voice</option><option value="online">Online voice (all Indian languages)</option>
          </select>
          <button className="btn-ghost btn-sm" data-testid="test-voice" onClick={() => { unlockAudio(); say(lang === 'ta' ? 'வணக்கம்! இது உயிர் குரல் உதவியாளர். உங்கள் குரல் தெளிவாக கேட்கிறதா?' : lang === 'hi' ? 'नमस्ते! यह उयिर वॉइस सहायक है।' : lang === 'te' ? 'నమస్కారం! ఇది ఉయిర్ వాయిస్ సహాయకుడు.' : lang === 'ml' ? 'നമസ്കാരം! ഇത് ഉയിർ വോയ്സ് സഹായി ആണ്.' : lang === 'kn' ? 'ನಮಸ್ಕಾರ! ಇದು ಉಯಿರ್ ವಾಯ್ಸ್ ಸಹಾಯಕ.' : 'Hello! This is Uyir Voice AI. Can you hear me clearly?', bcp(lang)) }}><Volume2 size={16} />Test voice</button>
        </div>
        <p className="mt-1.5 text-xs muted" data-testid="voice-info">{langName}: {vinfo.engine === 'device' ? <>device voice <b>{vinfo.device}</b></> : <>{ttsSupported && !voiceOk ? `no ${langName} voice installed on this device → ` : ''}<b>online voice</b> (needs internet)</>}. Speech input: {sttSupported ? 'built-in browser recognition' : 'not available in this browser'}.</p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={s.settings.autoSpeak} onChange={(e) => setSetting('autoSpeak', e.target.checked)} data-testid="auto-speak" />Speak replies · பதிலைப் பேசு</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={s.settings.autoListen} onChange={(e) => setSetting('autoListen', e.target.checked)} data-testid="auto-listen" />Hands-free: listen again after reply · தொடர் உரையாடல்</label>
        </div>
      </div>

      {draft && (
        <div className="card mt-3 border-2 !border-violet-200" data-testid="transcript-box">
          <label className="label">{draftVia === 'text' ? 'Your message' : 'Recognised text – edit if needed, then confirm'} · அடையாளம் காணப்பட்ட உரை <span className="chip bg-violet-100 text-violet-800">{detectLang(draft) === 'tanglish' ? 'Tanglish' : detectLang(draft)}</span></label>
          <textarea className="input min-h-24" value={draft} onChange={(e) => setDraft(e.target.value)} data-testid="transcript-edit" />
          <div className="mt-2 flex gap-2"><button className="btn-primary flex-1" data-testid="transcript-send" onClick={() => process(draft, draftVia)}><Send size={18} />Confirm & send / அனுப்பு</button><button className="btn-ghost" onClick={() => { setDraft(''); startListening() }}>Speak again</button><button className="btn-ghost" onClick={() => setDraft('')}>Cancel</button></div>
        </div>
      )}

      <div className="mt-4 space-y-3" data-testid="conversation">
        {msgs.length === 0 && (
          <div className="card text-center text-slate-600">
            <AudioLines className="mx-auto text-emerald-500" size={36} />
            <p className="mt-2 font-semibold">Say or type your health question in Tamil, English, Tanglish or Hindi.</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              {['எனக்கு இரண்டு நாட்களாக காய்ச்சல் இருக்கிறது.', 'Enakku BP 150/95 irukku. Idhu normal ah?', 'Find a hospital near me', 'Tell me about diabetes'].map((q) => <button key={q} className="chip bg-emerald-50 py-2 text-sm text-emerald-900 ring-1 ring-emerald-200" onClick={() => process(q, 'text')}>{q}</button>)}
            </div>
          </div>
        )}
        {msgs.map((m) => <ChatMessage key={m.id} m={m} onSpeak={(t) => say(t)} />)}
        {(state === 'understanding' || state === 'generating') && <div className="flex items-center gap-2 text-sm font-semibold text-emerald-700"><span className="wave flex h-6 items-center"><span /><span /><span /></span>{tr(s.lang, state)}</div>}
        <div ref={endRef} />
      </div>

      <div className="sticky bottom-[84px] z-10 mt-4 rounded-3xl border border-emerald-100 bg-white/95 p-2.5 shadow-xl backdrop-blur sm:p-3 lg:bottom-4">
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget.elements.namedItem('q') as HTMLInputElement; const v = f.value; f.value = ''; process(v, 'text') }}>
          <Keyboard className="mt-3 hidden shrink-0 text-slate-400 sm:block" />
          <input name="q" maxLength={1000} className="input" placeholder="Type here · இங்கே தட்டச்சு செய்யுங்கள்" data-testid="chat-input" autoComplete="off" />
          <button className="btn-primary !px-4" aria-label="Send" data-testid="chat-send"><Send /></button>
        </form>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button className="btn-ghost btn-sm !px-2.5" aria-label="Speaker – play last reply" disabled={!lastAi} onClick={() => { unlockAudio(); if (lastAi) say(lastAi.text) }} data-testid="btn-speaker"><Volume2 size={16} /><span className="hidden sm:inline">Speaker</span></button>
          <button className="btn-ghost btn-sm !px-2.5" aria-label="Repeat" data-testid="btn-repeat" disabled={!lastAi} onClick={() => { unlockAudio(); if (lastAi) say(lastAi.text) }}><Repeat size={16} /><span className="hidden sm:inline">Repeat</span></button>
          <button className="btn-ghost btn-sm !px-2.5" aria-label="Stop voice" data-testid="btn-stop-voice" onClick={() => { stopSpeaking(); setState('ready') }}><VolumeX size={16} /><span className="hidden sm:inline">Stop voice</span></button>
          <button className="btn-ghost btn-sm !px-2.5" aria-label="Clear conversation" onClick={() => { stopSpeaking(); newConversation(); setDraft('') }} data-testid="btn-clear"><Trash2 size={16} /><span className="hidden sm:inline">Clear</span></button>
          <label className="ml-auto flex items-center gap-1 text-xs font-semibold sm:text-sm">{rate.toFixed(1)}×<input className="w-20 sm:w-32" type="range" min={0.6} max={1.4} step={0.1} value={rate} onChange={(e) => setSetting('speechRate', +e.target.value)} aria-label="Speech speed" data-testid="speech-rate" /></label>
        </div>
      </div>
    </div>
  )
}
