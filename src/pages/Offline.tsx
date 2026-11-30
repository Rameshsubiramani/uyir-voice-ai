import { useEffect, useState } from 'react'
import { CloudOff, Wifi, WifiOff } from 'lucide-react'
import { PageHead, Notice } from '../components/ui'

const ROWS: [string, boolean, string][] = [
  ['Saved health records & timeline', false, 'Stored encrypted on this device'], ['Medicine reminders & notifications', false, 'Local scheduler while the app is open'],
  ['Emergency screen & 112 / 108 calling', false, 'Uses your phone dialler'], ['Health education library (text)', false, 'Bundled with the app'],
  ['Symptom collection & emergency triage', false, 'Rule-based agents run on the device'], ['Prescription / report OCR', true, 'OCR engine & language data download the first time, then cached'],
  ['Voice recognition (speech-to-text)', true, 'Chrome sends audio to its speech service; Whisper/BHASHINI need internet'], ['Text-to-speech', false, 'Uses voices installed on the device'],
  ['Hospital finder & directions', true, 'OpenStreetMap / Google Maps'], ['Server AI answers (LLM)', true, 'Only if configured by the administrator'], ['Sharing (WhatsApp / SMS)', true, 'Opens the respective app'],
]
export default function OfflinePage() {
  const [on, setOn] = useState(navigator.onLine); const [sw, setSw] = useState('checking…')
  useEffect(() => { const a = () => setOn(true), b = () => setOn(false); addEventListener('online', a); addEventListener('offline', b); navigator.serviceWorker?.getRegistration?.().then((r) => setSw(r ? 'installed – app works offline after first visit' : 'not installed (local preview or unsupported)')).catch(() => setSw('unsupported')); return () => { removeEventListener('online', a); removeEventListener('offline', b) } }, [])
  return (
    <div className="mx-auto max-w-3xl">
      <PageHead k="offline" icon={<CloudOff />} sub="Low-network healthcare mode" />
      <div className={`card flex items-center gap-3 ${on ? '' : '!border-slate-700'}`}>{on ? <Wifi className="text-emerald-600" size={32} /> : <WifiOff size={32} />}<div><b className="text-lg">{on ? 'Online' : 'Offline'}</b><p className="text-sm muted">Offline cache (service worker): {sw}</p></div></div>
      <div className="card mt-4 overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left"><th className="p-2">Feature</th><th className="p-2">Needs internet?</th><th className="p-2">Notes</th></tr></thead>
        <tbody>{ROWS.map(([f, net, n]) => <tr key={f} className="border-t"><td className="p-2 font-semibold">{f}</td><td className="p-2">{net ? <span className="chip bg-amber-100 text-amber-800">Yes</span> : <span className="chip bg-emerald-100 text-emerald-800">Works offline</span>}</td><td className="p-2 text-slate-600">{n}</td></tr>)}</tbody></table></div>
      <div className="mt-4"><Notice tone="info">Low-bandwidth design: no large images, system fonts fallback, voice notes compressed with Opus (~16 kbps). In this prototype data stays on the device, so there is nothing to sync; with the FastAPI backend, changes made offline would be queued and synchronised automatically when the connection returns.</Notice></div>
    </div>
  )
}
