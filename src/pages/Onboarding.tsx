import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, LogIn, UserPlus, Sparkles } from 'lucide-react'
import { useStore, withDemoData } from '../lib/store'
import { LANGS, TEXT } from '../lib/i18n'
import { hashPassword } from '../lib/crypto'
import { nowIso } from '../lib/util'
import { Logo, Notice, PageHead, SimBadge, toast } from '../components/ui'
import type { Lang, Profile } from '../lib/types'

export function Splash() {
  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-emerald-50 via-white to-sky-50 p-6 text-center" data-testid="splash">
      <div>
        <div className="splash-logo mx-auto w-fit rounded-[36px] bg-white p-4 shadow-2xl shadow-emerald-500/20"><Logo size={120} /></div>
        <h1 className="mt-6 text-4xl font-extrabold text-emerald-900">Uyir Voice AI</h1>
        <p className="ta mt-2 text-2xl font-bold text-sky-700">{TEXT.taglineTa}</p>
        <p className="mt-1 text-lg font-semibold text-slate-600">{TEXT.taglineEn}</p>
        <div className="wave mt-6 flex h-8 items-center justify-center text-emerald-500"><span /><span /><span /><span /><span /></div>
      </div>
    </div>
  )
}

export function LanguagePage({ first }: { first?: boolean }) {
  const { s, patch, log } = useStore(); const nav = useNavigate()
  const [sel, setSel] = useState<Lang>(s.lang || 'ta')
  const go = () => { patch({ lang: sel }); log('Language selected', sel); if (!first) nav(-1) }
  return (
    <div className={first ? 'grid min-h-screen place-items-center bg-gradient-to-br from-emerald-50 to-sky-50 p-4' : ''}>
      <div className="mx-auto w-full max-w-xl">
        {first ? <div className="mb-6 text-center"><Logo size={64} /><h1 className="mt-3 text-3xl font-extrabold text-emerald-900">உங்கள் மொழியைத் தேர்ந்தெடுங்கள்</h1><p className="text-lg text-slate-600">Choose your language</p></div>
          : <PageHead title="Language / மொழி" sub="Voice, text and replies" />}
        <div className="grid grid-cols-2 gap-3" role="radiogroup">
          {LANGS.map((l) => (
            <button key={l.code} role="radio" aria-checked={sel === l.code} data-testid={`lang-${l.code}`} onClick={() => setSel(l.code)}
              className={`card flex min-h-24 flex-col items-start justify-center !p-4 text-left transition ${sel === l.code ? '!border-brand ring-4 ring-emerald-200' : ''}`}>
              <span className="text-2xl font-extrabold">{l.native}</span><span className="text-sm muted">{l.english}</span>
              {sel === l.code && <Check className="mt-1 text-brand" size={20} />}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm muted">Tamil and English replies are fully built in. Hindi has key content built in; Telugu, Malayalam and Kannada voice input works where your browser supports it, and full replies need the AI language service (BHASHINI / LLM) to be configured.</p>
        <button className="btn-primary mt-5 w-full text-lg" data-testid="lang-continue" onClick={go}>தொடரவும் · Continue</button>
      </div>
    </div>
  )
}

export function LoginPage() {
  const { s, update, log } = useStore()
  const [mode, setMode] = useState<'login' | 'register'>(s.user && !s.user.guest ? 'login' : 'register')
  const [f, setF] = useState({ name: '', contact: '', pass: '', role: 'patient' as 'patient' | 'caregiver' })
  const [err, setErr] = useState('')
  const submit = async () => {
    setErr('')
    if (mode === 'register') {
      if (f.name.trim().length < 2) return setErr('Please enter your name (at least 2 letters).')
      if (!/^(\+?\d{10,13}|[^@\s]+@[^@\s]+\.[^@\s]+)$/.test(f.contact.trim())) return setErr('Enter a valid 10-digit mobile number or email.')
      if (f.pass.length < 6) return setErr('Password must be at least 6 characters.')
      const { hash, salt } = await hashPassword(f.pass)
      update((x) => ({ ...x, user: { name: f.name.trim(), contact: f.contact.trim(), role: f.role, passHash: hash, salt, guest: false }, loggedIn: true, profile: { ...x.profile, name: x.profile.name || f.name.trim(), phone: /^\+?\d/.test(f.contact) ? f.contact.trim() : x.profile.phone }, audit: [{ at: nowIso(), action: 'Account registered (on this device)', detail: f.role }, ...x.audit] }))
    } else {
      if (!s.user) return setErr('No account on this device yet. Please register.')
      const { hash } = await hashPassword(f.pass, s.user.salt)
      if (f.contact.trim() !== s.user.contact || hash !== s.user.passHash) { log('Failed login attempt', f.contact); return setErr('Mobile/email or password is incorrect.') }
      update((x) => ({ ...x, loggedIn: true, audit: [{ at: nowIso(), action: 'Signed in', detail: x.user?.contact || '' }, ...x.audit] }))
    }
  }
  const guest = () => update((x) => withDemoData({ ...x, user: { name: 'Demo Guest', contact: 'guest', role: 'patient', passHash: '', salt: '', guest: true }, loggedIn: true, profileDone: true, profile: { ...x.profile, name: x.profile.name || 'Demo Guest (Ramesh)', age: '54', sex: 'Male', district: 'Tiruppur', pin: '638701', emergencyName: 'Family member (demo)', emergencyPhone: '' } }))
  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-emerald-50 to-sky-50 p-4">
      <div className="w-full max-w-md">
        <div className="mb-5 text-center"><Logo size={64} /><h1 className="mt-2 text-3xl font-extrabold text-emerald-900">Uyir Voice AI</h1><p className="ta font-semibold text-sky-700">{TEXT.taglineTa}</p></div>
        <div className="card">
          <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl bg-emerald-50 p-1">
            <button onClick={() => setMode('register')} className={`btn btn-sm ${mode === 'register' ? 'bg-white shadow' : ''}`}><UserPlus size={16} />Register / பதிவு</button>
            <button onClick={() => setMode('login')} className={`btn btn-sm ${mode === 'login' ? 'bg-white shadow' : ''}`}><LogIn size={16} />Login / உள்நுழை</button>
          </div>
          <div className="space-y-3">
            {mode === 'register' && <div><label className="label">Name / பெயர்</label><input className="input" data-testid="reg-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" /></div>}
            <div><label className="label">Mobile or email / கைபேசி அல்லது மின்னஞ்சல்</label><input className="input" data-testid="reg-contact" inputMode="email" value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} /></div>
            <div><label className="label">Password / கடவுச்சொல்</label><input className="input" data-testid="reg-pass" type="password" value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} /></div>
            {mode === 'register' && <div><label className="label">I am a / நான்</label><div className="grid grid-cols-2 gap-2">{(['patient', 'caregiver'] as const).map((r) => <button key={r} onClick={() => setF({ ...f, role: r })} className={`btn btn-sm border-2 ${f.role === r ? 'border-brand bg-emerald-50' : 'border-slate-200'}`}>{r === 'patient' ? 'Patient / நோயாளி' : 'Caregiver / பராமரிப்பாளர்'}</button>)}</div></div>}
            {err && <Notice tone="danger">{err}</Notice>}
            <button className="btn-primary w-full" data-testid="reg-submit" onClick={submit}>{mode === 'register' ? 'Create account' : 'Login'}</button>
            <button className="btn-ghost w-full" data-testid="guest" onClick={guest}><Sparkles size={18} />Continue as demo guest (sample data)</button>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs muted"><SimBadge text="LOCAL DEMO AUTH" />Account is stored only on this device (password hashed with PBKDF2, data encrypted with AES-GCM). Production: server auth with OTP + role-based access.</div>
        </div>
        <a href="#/emergency" className="btn-danger mt-4 w-full">🚨 Emergency – 112 (no login needed)</a>
      </div>
    </div>
  )
}

export function ProfilePage({ first }: { first?: boolean }) {
  const { s, update, reset } = useStore(); const nav = useNavigate()
  const [p, setP] = useState<Profile>(s.profile)
  const set = (k: keyof Profile) => (e: { target: { value: string } }) => setP({ ...p, [k]: e.target.value })
  const save = () => {
    if (!p.name.trim()) return toast('Please enter your name', 'warn')
    if (p.age && (isNaN(+p.age) || +p.age < 0 || +p.age > 120)) return toast('Please enter a valid age', 'warn')
    if (p.pin && !/^\d{6}$/.test(p.pin)) return toast('PIN code must be 6 digits', 'warn')
    update((x) => ({ ...x, profile: p, profileDone: true, audit: [{ at: nowIso(), action: 'Profile updated', detail: '' }, ...x.audit] })); toast('Profile saved')
    if (!first) nav('/')
  }
  const F = (k: keyof Profile, label: string, props: Record<string, string> = {}) => <div><label className="label">{label}</label><input className="input" data-testid={`pf-${k}`} value={p[k]} onChange={set(k)} {...props} /></div>
  return (
    <div className={first ? 'mx-auto max-w-3xl p-4' : ''}>
      <PageHead k="profile" title={first ? 'Your profile / உங்கள் சுயவிவரம்' : undefined} back={!first} />
      <div className="card grid gap-4 sm:grid-cols-2">
        {F('name', 'Name / பெயர் *')}
        {F('age', 'Age / வயது', { inputMode: 'numeric' })}
        <div><label className="label">Sex / பாலினம்</label><select className="input" value={p.sex} onChange={set('sex')}><option value="">Prefer not to say</option><option>Female</option><option>Male</option><option>Other</option></select></div>
        {F('phone', 'Mobile / கைபேசி', { inputMode: 'tel' })}
        {F('district', 'District / மாவட்டம்')}
        {F('pin', 'PIN code', { inputMode: 'numeric' })}
        {F('bloodGroup', 'Blood group (optional)')}
        {F('conditions', 'Long-term conditions (optional)')}
        {F('allergies', 'Allergies (optional)')}
        {F('emergencyName', 'Emergency contact name')}
        {F('emergencyPhone', 'Emergency contact phone', { inputMode: 'tel' })}
      </div>
      <p className="mt-3 text-sm muted">Only share what you are comfortable with. Data stays encrypted on this device unless you choose to share it.</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button className="btn-primary" data-testid="pf-save" onClick={save}>Save profile / சேமி</button>
        {!first && <button className="btn-ghost" onClick={() => { update((x) => ({ ...x, loggedIn: false })); }}>Log out</button>}
        {first && <button className="btn-ghost" onClick={reset}>Start over</button>}
      </div>
    </div>
  )
}
