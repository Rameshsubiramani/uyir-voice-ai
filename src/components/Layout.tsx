import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Activity, Bell, BookOpen, Building2, CalendarPlus, ClipboardList, FileHeart, FileScan, FlaskConical, HeartPulse, History, Home, Languages, Mic, Pill, Shield, Siren, Stethoscope, Users, Watch, WifiOff, Wallet, Menu, X, CloudOff } from 'lucide-react'
import { useStore } from '../lib/store'
import { LANGS, TEXT, tr } from '../lib/i18n'
import { hhmm, todayKey, uid, nowIso } from '../lib/util'
import { notify } from '../lib/notify'
import VoiceBar from './VoiceBar'
import { speak } from '../lib/speech'
import { Logo } from './ui'

export const NAV = [
  { to: '/', k: 'home', icon: Home }, { to: '/talk', k: 'talk', icon: Mic }, { to: '/symptoms', k: 'symptoms', icon: Stethoscope },
  { to: '/prescription', k: 'scanRx', icon: FileScan }, { to: '/reports', k: 'reports', icon: FlaskConical }, { to: '/reminders', k: 'reminders', icon: Pill },
  { to: '/hospitals', k: 'hospitals', icon: Building2 }, { to: '/appointment', k: 'appointment', icon: CalendarPlus }, { to: '/timeline', k: 'records', icon: FileHeart },
  { to: '/family', k: 'family', icon: Users }, { to: '/preventive', k: 'preventive', icon: HeartPulse }, { to: '/wearables', k: 'wearables', icon: Watch },
  { to: '/education', k: 'education', icon: BookOpen }, { to: '/history', k: 'history', icon: History }, { to: '/abdm', k: 'abdm', icon: Wallet },
  { to: '/privacy', k: 'privacy', icon: Shield }, { to: '/offline', k: 'offline', icon: CloudOff }, { to: '/demo', k: 'demo', icon: ClipboardList },
]

function Toaster() {
  const [items, setItems] = useState<{ id: string; msg: string; kind: string }[]>([])
  useEffect(() => {
    const h = (e: Event) => { const d = (e as CustomEvent).detail; const id = uid(); setItems((x) => [...x, { id, ...d }]); setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), 6000) }
    window.addEventListener('uyir-toast', h); return () => window.removeEventListener('uyir-toast', h)
  }, [])
  return (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-[60] flex flex-col items-center gap-2 px-3" aria-live="polite">
      {items.map((t) => <div key={t.id} data-testid="toast" className={`pointer-events-auto max-w-md rounded-2xl px-4 py-3 text-sm font-semibold shadow-xl fade-in ${t.kind === 'warn' ? 'bg-amber-500 text-white' : t.kind === 'info' ? 'bg-med text-white' : 'bg-emerald-700 text-white'}`}>{t.msg}</div>)}
    </div>
  )
}

/** In-app reminder scheduler: checks every 20 s while the app is open (local notifications). */
function ReminderEngine() {
  const { s, update } = useStore()
  const fired = useRef(new Set<string>())
  useEffect(() => {
    const tick = () => {
      const now = hhmm(), day = todayKey()
      for (const r of s.reminders.filter((x) => x.active)) {
        const key = `${r.id}-${day}-${r.time}`
        const logs = s.doseLogs.filter((l) => l.reminderId === r.id && l.date === day)
        const snooze = logs.find((l) => l.status === 'snoozed' && l.snoozeUntil === now)
        if ((r.time === now && !logs.length && !fired.current.has(key)) || (snooze && !fired.current.has(key + now))) {
          fired.current.add(key); fired.current.add(key + now)
          notify(`Medicine reminder: ${r.name}`, `${r.dosage}${r.timing ? ' · ' + r.timing : ''} · ${r.time} (as confirmed by you)`)
          if (s.settings.voiceReminders) speak(s.lang === 'ta' ? `மருந்து நினைவூட்டல். ${r.name}, ${r.dosage}. நேரம் ${r.time}.` : `Medicine reminder. ${r.name}, ${r.dosage}. Time ${r.time}.`, s.lang === 'ta' ? 'ta-IN' : 'en-IN')
          update((x) => ({ ...x, audit: [{ at: nowIso(), action: 'Reminder notification shown', detail: r.name }, ...x.audit] }))
        }
      }
    }
    tick(); const id = setInterval(tick, 20000); return () => clearInterval(id)
  }, [s.reminders, s.doseLogs, s.settings.voiceReminders, s.lang, update])
  return null
}

export default function Layout({ children }: { children: ReactNode }) {
  const { s } = useStore(); const loc = useLocation(); const nav = useNavigate()
  const [online, setOnline] = useState(navigator.onLine); const [bell, setBell] = useState(false); const [menu, setMenu] = useState(false)
  useEffect(() => { const on = () => setOnline(true), off = () => setOnline(false); addEventListener('online', on); addEventListener('offline', off); return () => { removeEventListener('online', on); removeEventListener('offline', off) } }, [])
  useEffect(() => { setMenu(false); setBell(false); window.scrollTo(0, 0) }, [loc.pathname])
  const day = todayKey(), now = hhmm()
  const due = s.reminders.filter((r) => r.active && r.time <= now && !s.doseLogs.some((l) => l.reminderId === r.id && l.date === day && l.status !== 'snoozed'))
  const upcoming = s.reminders.filter((r) => r.active && r.time > now)
  const lang = LANGS.find((l) => l.code === s.lang)
  const name = s.profile.name || s.user?.name || 'Guest'
  return (
    <div className="min-h-screen pb-28 lg:pb-8">
      <header className="sticky top-0 z-40 border-b border-emerald-100 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-2 sm:px-5">
          <button className="grid h-11 w-11 place-items-center rounded-xl lg:hidden" aria-label="Menu" onClick={() => setMenu(true)}><Menu /></button>
          <Link to="/" className="flex min-w-0 items-center gap-2">
            <Logo size={42} />
            <div className="min-w-0 leading-tight">
              <div className="text-lg font-extrabold text-emerald-900">Uyir Voice AI</div>
              <div className="ta text-[11px] font-semibold leading-tight text-sky-700 sm:text-xs">{TEXT.taglineTa}</div>
            </div>
          </Link>
          <div className="ml-auto flex items-center gap-1.5">
            {!online && <span className="chip bg-slate-800 text-white" data-testid="offline-chip"><WifiOff size={12} />Offline</span>}
            <button onClick={() => nav('/language')} className="hidden items-center gap-1 rounded-xl border-2 border-emerald-100 px-3 py-2 text-sm font-semibold sm:flex" aria-label="Change language"><Languages size={16} />{lang?.native || 'Language'}</button>
            <div className="relative">
              <button aria-label="Notifications" data-testid="bell" onClick={() => setBell(!bell)} className="relative grid h-11 w-11 place-items-center rounded-xl border-2 border-emerald-100 bg-white"><Bell size={20} />{due.length > 0 && <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1 text-[11px] font-bold text-white">{due.length}</span>}</button>
              {bell && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-emerald-100 bg-white p-3 shadow-2xl fade-in">
                  <div className="mb-2 font-bold">Notifications</div>
                  {due.length === 0 && upcoming.length === 0 && <p className="text-sm muted">No reminders today.</p>}
                  {due.map((r) => <Link key={r.id} to="/reminders" className="mb-1 block rounded-xl bg-red-50 p-2 text-sm"><b>Due:</b> {r.name} · {r.dosage} · {r.time}</Link>)}
                  {upcoming.slice(0, 4).map((r) => <Link key={r.id} to="/reminders" className="mb-1 block rounded-xl bg-emerald-50 p-2 text-sm"><b>Upcoming:</b> {r.name} · {r.time}</Link>)}
                  {s.appointments.slice(0, 2).map((a) => <Link key={a.id} to="/appointment" className="mb-1 block rounded-xl bg-sky-50 p-2 text-sm"><b>Appointment request:</b> {a.hospital} – {a.status}</Link>)}
                </div>
              )}
            </div>
            <button onClick={() => nav('/emergency')} data-testid="sos" className="btn-danger btn-sm !min-h-11 !px-3"><Siren size={18} /><span className="hidden sm:inline">{tr(s.lang, 'emergency')}</span><span className="sm:hidden">SOS</span></button>
            <Link to="/profile" className="hidden h-11 items-center gap-2 rounded-xl bg-emerald-50 px-3 text-sm font-semibold text-emerald-900 md:flex" title="Profile"><span className="grid h-7 w-7 place-items-center rounded-full bg-brand text-white">{name[0]?.toUpperCase()}</span>{name.split(' ')[0]}</Link>
          </div>
        </div>
        {!online && <div className="bg-slate-800 px-4 py-1.5 text-center text-xs text-white">Offline mode: saved records, reminders, education and emergency numbers still work. <Link className="underline" to="/offline">What needs internet?</Link></div>}
      </header>

      {menu && <div className="fixed inset-0 z-50 bg-black/40 lg:hidden" onClick={() => setMenu(false)} />}
      <div className="mx-auto flex max-w-7xl gap-6 px-3 sm:px-5">
        <aside className={`fixed inset-y-0 left-0 z-50 w-72 overflow-y-auto bg-white p-4 shadow-2xl transition lg:sticky lg:top-[68px] lg:z-0 lg:h-[calc(100vh-80px)] lg:translate-x-0 lg:bg-transparent lg:p-0 lg:pt-5 lg:shadow-none ${menu ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="mb-3 flex items-center justify-between lg:hidden"><b>Menu</b><button aria-label="Close" onClick={() => setMenu(false)}><X /></button></div>
          <nav className="space-y-1">
            {NAV.map(({ to, k, icon: I }) => (
              <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[15px] font-semibold ${isActive ? 'bg-brand text-white shadow' : 'text-slate-700 hover:bg-emerald-50'}`}>
                <I size={19} /><span className="truncate">{tr(s.lang, k)}</span>
              </NavLink>
            ))}
            <NavLink to="/emergency" className="mt-2 flex items-center gap-3 rounded-2xl bg-red-50 px-3 py-2.5 font-bold text-red-700"><Siren size={19} />{tr(s.lang, 'emergency')} – 112</NavLink>
          </nav>
        </aside>
        <main className="min-w-0 flex-1 py-5 fade-in" key={loc.pathname}>{children}
          <footer className="mt-10 rounded-3xl border border-emerald-100 bg-white/70 p-4 text-xs text-slate-600">
            <p className="font-semibold">⚕️ {TEXT.disclaimer}</p><p className="ta mt-1">{TEXT.disclaimerTa}</p>
            <p className="mt-2">Prototype for demonstration · Emergency: <a className="font-bold text-red-700" href="tel:112">112</a> · Ambulance: <a className="font-bold text-red-700" href="tel:108">108</a> · Tele-MANAS: <a className="font-bold" href="tel:14416">14416</a></p>
          </footer>
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-emerald-100 bg-white/95 backdrop-blur lg:hidden" aria-label="Bottom navigation">
        <div className="mx-auto grid max-w-lg grid-cols-5 items-end px-2 pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5">
          {[{ to: '/', k: 'navHome', I: Home }, { to: '/reminders', k: 'navMeds', I: Pill }, { to: '/talk', k: 'navTalk', I: Mic }, { to: '/timeline', k: 'navRecords', I: FileHeart }, { to: '/more', k: 'navMore', I: Activity }].map(({ to, k, I }) => (
            <NavLink key={to} to={to} end className={({ isActive }) => to === '/talk' ? 'flex flex-col items-center' : `flex min-w-0 flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold ${isActive ? 'text-brand' : 'text-slate-500'}`}>
              {to === '/talk' ? <><span className="-mt-7 grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-emerald-500 to-sky-600 text-white shadow-xl ring-4 ring-white"><Mic size={28} /></span><span className="mt-0.5 line-clamp-1 text-[11px] font-bold text-emerald-800">{tr(s.lang, k)}</span></> : <><I size={22} /><span className="line-clamp-1">{tr(s.lang, k)}</span></>}
            </NavLink>
          ))}
        </div>
      </nav>
      <Toaster /><ReminderEngine /><VoiceBar />
    </div>
  )
}
