import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Phone, MapPin, ArrowLeft, Share2, Siren, HeartHandshake, Volume2, VolumeX } from 'lucide-react'
import { useStore } from '../lib/store'
import { GENERAL_EN, GENERAL_TA, SIGNS } from '../lib/emergency'
import { speak, stopSpeaking, unlockAudio } from '../lib/speech'

export default function EmergencyPage() {
  const { s, log } = useStore(); const [p] = useSearchParams(); const nav = useNavigate()
  const signs = (p.get('signs') || '').split(',').filter(Boolean).map((id) => SIGNS.find((x) => x.id === id)).filter(Boolean) as typeof SIGNS
  const [loc, setLoc] = useState<string>('')
  const [reading, setReading] = useState(false)
  const ta = s.lang === 'ta'
  const readAloud = () => {
    const text = ta
      ? ['இது அவசர நிலையாக இருக்கலாம்.', ...signs.map((x) => x.ta + '.'), ...GENERAL_TA, ...signs.flatMap((x) => x.stepsTa)].join(' ')
      : ['This may be a medical emergency.', ...signs.map((x) => x.en + '.'), ...GENERAL_EN, ...signs.flatMap((x) => x.stepsEn)].join(' ')
    setReading(true); speak(text, ta ? 'ta-IN' : 'en-IN', { onEnd: () => setReading(false) })
  }
  useEffect(() => {
    log('Emergency screen opened', signs.map((x) => x.id).join(',') || 'manual')
    if (p.get('speak') === '1') readAloud()
    return () => stopSpeaking()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const contacts = [
    ...(s.profile.emergencyPhone ? [{ name: s.profile.emergencyName || 'Emergency contact', phone: s.profile.emergencyPhone }] : []),
    ...s.family.filter((f) => f.consent.emergency && f.phone).map((f) => ({ name: `${f.name} (${f.relation})`, phone: f.phone })),
  ]
  const shareLoc = () => {
    if (!navigator.geolocation) return setLoc('Location not available on this device.')
    navigator.geolocation.getCurrentPosition((pos) => {
      const url = `https://maps.google.com/?q=${pos.coords.latitude},${pos.coords.longitude}`
      const msg = `EMERGENCY – I need help. My location: ${url}`
      setLoc(url); window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener')
    }, () => setLoc('Location permission denied.'), { enableHighAccuracy: true, timeout: 10000 })
  }
  return (
    <div className="mx-auto max-w-3xl space-y-4" data-testid="emergency-screen">
      <div className="rounded-[32px] bg-red-600 p-5 text-white shadow-2xl shadow-red-600/40">
        <div className="flex items-center gap-3"><Siren size={40} className="animate-pulse" /><div><h1 className="text-3xl font-extrabold">Emergency · அவசர உதவி</h1><p className="font-semibold text-red-100">Get professional help immediately · உடனே மருத்துவ உதவி பெறுங்கள்</p></div></div>
        {signs.length > 0 && <div className="mt-3 rounded-2xl bg-white/15 p-3 font-semibold" data-testid="emergency-signs">Warning signs detected: {signs.map((x) => `${x.en} / ${x.ta}`).join(' · ')}</div>}
        <a href="tel:112" className="mt-4 flex items-center justify-center gap-3 rounded-3xl bg-white py-5 text-4xl font-black text-red-700 shadow-xl active:scale-[.98]" data-testid="emergency-112"><Phone size={36} />Call 112</a>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <a href="tel:108" className="flex items-center justify-center gap-2 rounded-2xl bg-white/15 py-4 text-xl font-extrabold ring-2 ring-white/50"><Phone />108 Ambulance</a>
          <button onClick={() => nav('/hospitals?type=emergency')} className="flex items-center justify-center gap-2 rounded-2xl bg-white/15 py-4 text-lg font-extrabold ring-2 ring-white/50"><MapPin />Nearby emergency</button>
        </div>
        <button className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-white/15 py-3 text-lg font-extrabold ring-2 ring-white/50" data-testid="emergency-read" onClick={() => { if (reading) { stopSpeaking(); setReading(false) } else { unlockAudio(); readAloud() } }}>{reading ? <><VolumeX />Stop reading · நிறுத்து</> : <><Volume2 />Read steps aloud · உரக்கப் படி</>}</button>
        <p className="mt-3 text-sm font-semibold text-red-50">Uyir Voice AI has NOT called anyone. Tapping a number opens your phone dialler – you place the call. · இந்த ஆப் யாரையும் அழைக்கவில்லை; எண்ணைத் தட்டி நீங்களே அழையுங்கள்.</p>
      </div>
      {signs.some((x) => x.id === 'selfharm') && <a href="tel:14416" className="card flex items-center gap-3 !border-2 !border-violet-300 font-bold text-violet-900"><HeartHandshake />Tele-MANAS 14416 – free, confidential mental health support, 24×7</a>}
      <div className="card">
        <h2 className="text-xl font-extrabold">While help is arranged · உதவி வரும் வரை</h2>
        <ol className="mt-2 ml-5 list-decimal space-y-1 text-[17px]">{GENERAL_EN.map((t) => <li key={t}>{t}</li>)}{signs.flatMap((x) => x.stepsEn).map((t) => <li key={t}>{t}</li>)}</ol>
        <ol className="ta mt-3 ml-5 list-decimal space-y-1 text-[16px] text-slate-700">{GENERAL_TA.map((t) => <li key={t}>{t}</li>)}{signs.flatMap((x) => x.stepsTa).map((t) => <li key={t}>{t}</li>)}</ol>
      </div>
      <div className="card">
        <h2 className="text-lg font-extrabold">Emergency contacts · அவசரத் தொடர்புகள்</h2>
        {contacts.length === 0 && <p className="text-sm muted">No emergency contacts saved. Add one in your <Link className="underline" to="/profile">profile</Link>.</p>}
        <div className="mt-2 grid gap-2 sm:grid-cols-2">{contacts.map((c) => <a key={c.phone} href={`tel:${c.phone}`} className="btn-ghost justify-start"><Phone size={18} />{c.name} · {c.phone}</a>)}</div>
        <button className="btn-blue btn-sm mt-3" onClick={shareLoc}><Share2 size={16} />Share my location (you send it)</button>
        {loc && <p className="mt-2 text-sm muted break-all">{loc}</p>}
      </div>
      {p.get('from') === 'talk' ? <button className="btn-ghost w-full" onClick={() => { stopSpeaking(); nav('/talk') }}><ArrowLeft />Back to conversation</button> : <button className="btn-ghost w-full" onClick={() => nav(-1)}><ArrowLeft />Back</button>}
    </div>
  )
}
