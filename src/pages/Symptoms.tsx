import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Send, Stethoscope, RotateCcw, Mic, Square } from 'lucide-react'
import { useStore } from '../lib/store'
import { STT_ERRORS, langOfText, speak, startRecognition, stopSpeaking, sttSupported, unlockAudio, type Recognition } from '../lib/speech'
import { useChat } from '../lib/useChat'
import ChatMessage from '../components/ChatMessage'
import { Notice, PageHead } from '../components/ui'

const QUICK = [
  ['காய்ச்சல்', 'எனக்கு காய்ச்சல் இருக்கிறது'], ['Fever', 'I have fever'], ['இருமல்', 'எனக்கு இருமல் இருக்கிறது'], ['Cough', 'I have a cough'],
  ['தலைவலி', 'எனக்கு தலைவலி இருக்கிறது'], ['Headache', 'I have a headache'], ['Stomach pain', 'I have stomach pain'], ['Body pain', 'I have body pain'],
]
const ANSWERS: Record<string, string[]> = {
  duration: ['1 day', '2 days', '1 week', 'இரண்டு நாட்களாக'],
  temperature: ['Not measured', '99 °F', '101 °F', '103 °F', 'அளக்கவில்லை'],
  severity: ['Mild', 'Moderate', 'Severe', 'லேசானது', 'கடுமையானது'],
  associated: ['None', 'Cough', 'Body pain', 'Vomiting', 'Headache'],
  history: ['Skip', 'Diabetes', 'High BP', 'தவிர்'],
  medications: ['None', 'Not sure'],
  pregnancy: ['Skip', 'No', 'Yes'],
}

export default function SymptomsPage() {
  const { conv, send, newConversation } = useChat(); const nav = useNavigate()
  const [started, setStarted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [text, setText] = useState('')
  const msgs = started ? conv?.messages || [] : []
  const last = [...msgs].reverse().find((m) => m.role === 'ai')?.result
  const { s } = useStore()
  const [listening, setListening] = useState(false)
  const [voiceErr, setVoiceErr] = useState('')
  const recRef = useRef<Recognition | null>(null)
  useEffect(() => () => { stopSpeaking(); recRef.current?.abort() }, [])
  const go = async (t: string, via: 'text' | 'voice' = 'text') => {
    if (!t.trim() || busy) return
    setBusy(true); stopSpeaking()
    if (!started) { newConversation(); setStarted(true) }
    const r = await send(t, via); setText(''); setBusy(false)
    if (r?.emergency) { nav(`/emergency?signs=${r.emergency.signs.join(',')}${s.settings.autoSpeak ? '&speak=1' : ''}`); return }
    // Read the next question aloud (one question at a time)
    if (r && s.settings.autoSpeak) speak(r.text, r.detected === 'ta' ? 'ta-IN' : langOfText(r.text, 'en-IN'))
  }
  const answerByVoice = () => {
    unlockAudio(); stopSpeaking(); setVoiceErr('')
    if (listening) { recRef.current?.stop(); return }
    const lang = s.lang === 'ta' || /[\u0B80-\u0BFF]/.test(text) ? 'ta-IN' : s.lang === 'hi' ? 'hi-IN' : 'en-IN'
    recRef.current = startRecognition({ lang, onStart: () => setListening(true), onInterim: (t) => setText(t),
      onFinal: (t) => { setListening(false); recRef.current = null; if (t) { setText(t); go(t, 'voice') } else setVoiceErr(STT_ERRORS['no-speech'].ta + ' · ' + STT_ERRORS['no-speech'].en) },
      onError: (c) => { setListening(false); recRef.current = null; const m = STT_ERRORS[c]; setVoiceErr(m ? m.ta + ' · ' + m.en : c) } })
    if (recRef.current) setListening(true)
  }
  return (
    <div className="mx-auto max-w-3xl">
      <PageHead k="symptoms" icon={<Stethoscope />} sub="Symptom Collection Agent – one question at a time" />
      <Notice tone="info">I’ll ask one question at a time and prepare a summary for a doctor. I don’t diagnose. If you have chest pain, breathing difficulty, fits, severe bleeding or someone is unconscious – call <a className="font-bold text-red-700" href="tel:112">112</a> now.</Notice>
      {!started && (
        <div className="card mt-4">
          <p className="mb-3 text-lg font-bold">What is troubling you? · உங்களுக்கு என்ன பிரச்சனை?</p>
          <div className="flex flex-wrap gap-2">{QUICK.map(([l, q]) => <button key={l} className="btn-ghost btn-sm" onClick={() => go(q)}>{l}</button>)}</div>
        </div>
      )}
      <div className="mt-4 space-y-3">{msgs.map((m) => <ChatMessage key={m.id} m={m} onSpeak={(t) => { unlockAudio(); speak(t, langOfText(t, s.lang === 'ta' ? 'ta-IN' : 'en-IN')) }} />)}</div>
      {started && last?.askedField && ANSWERS[last.askedField] && (
        <div className="mt-3 flex flex-wrap gap-2" data-testid="quick-answers">{ANSWERS[last.askedField].map((a) => <button key={a} className="chip bg-sky-50 py-2 text-sm text-sky-900 ring-1 ring-sky-200" onClick={() => go(a)}>{a}</button>)}</div>
      )}
      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); go(text) }}>
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder={started ? 'Your answer · உங்கள் பதில்' : 'Describe your symptom · அறிகுறியைச் சொல்லுங்கள்'} data-testid="sym-input" />
        {sttSupported && <button type="button" className={listening ? 'btn-danger' : 'btn-blue'} onClick={answerByVoice} aria-label={listening ? 'Stop listening' : 'Answer by voice'} data-testid="sym-mic">{listening ? <Square size={18} /> : <Mic size={18} />}</button>}
        <button className="btn-primary" disabled={busy} data-testid="sym-send"><Send size={18} /></button>
      </form>
      {listening && <p className="mt-2 text-sm font-semibold text-red-600">🎤 Listening… speak your answer · உங்கள் பதிலைச் சொல்லுங்கள்</p>}
      {voiceErr && <div className="mt-2" data-testid="sym-voice-err"><Notice tone="warn">{voiceErr}</Notice></div>}
      {started && <button className="btn-ghost btn-sm mt-3" onClick={() => { newConversation(); setStarted(false) }}><RotateCcw size={16} />Start a new symptom check</button>}
    </div>
  )
}
