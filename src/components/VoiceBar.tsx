import { useEffect } from 'react'
import { Volume2, VolumeX, AlertTriangle, Loader2 } from 'lucide-react'
import { configureVoice, stopSpeaking, unlockAudio, useVoiceStatus, voicesReady } from '../lib/speech'
import { useStore } from '../lib/store'

/** Global voice wiring: unlock audio on the first user gesture (iOS/Chrome autoplay rules), apply voice settings, and show a visible playback status. */
export default function VoiceBar() {
  const { s } = useStore()
  const v = useVoiceStatus()
  useEffect(() => { configureVoice({ engine: s.settings.ttsEngine || 'auto', rate: s.settings.speechRate }) }, [s.settings.ttsEngine, s.settings.speechRate])
  useEffect(() => {
    voicesReady(3000)
    const h = () => unlockAudio()
    const evs = ['pointerdown', 'touchend', 'keydown', 'click']
    evs.forEach((e) => window.addEventListener(e, h, { capture: true, passive: true }))
    return () => evs.forEach((e) => window.removeEventListener(e, h, { capture: true }))
  }, [])
  if (v.state === 'idle') return null
  const err = v.state === 'error' || v.state === 'blocked'
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[70px] z-[55] flex justify-center px-3" aria-live="polite">
      <div data-testid="voice-status" data-state={v.state} data-engine={v.engine || ''} className={`pointer-events-auto flex max-w-lg items-center gap-2 rounded-2xl px-3 py-2 text-sm font-semibold shadow-xl fade-in ${err ? 'bg-amber-500 text-white' : 'bg-slate-900/90 text-white'}`}>
        {err ? <AlertTriangle size={18} className="shrink-0" /> : v.state === 'loading' ? <Loader2 size={18} className="shrink-0 animate-spin" /> : <Volume2 size={18} className="shrink-0" />}
        <span className="min-w-0">{err ? v.message : `${v.state === 'loading' ? 'Loading voice' : 'Speaking'} · ${v.lang || ''} · ${v.engine === 'online' ? 'Online voice' : 'Device voice'}${v.total && v.total > 1 ? ` · ${v.chunk}/${v.total}` : ''}`}</span>
        <button className="ml-1 inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/20 px-2 py-1" onClick={() => stopSpeaking()} aria-label="Stop voice" data-testid="voice-status-stop"><VolumeX size={16} />{err ? 'OK' : 'Stop'}</button>
      </div>
    </div>
  )
}
