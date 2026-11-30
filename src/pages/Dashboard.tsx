import { Link } from 'react-router-dom'
import { BookOpen, Building2, CalendarPlus, FileHeart, FileScan, FlaskConical, HeartPulse, Mic, Pill, Siren, Stethoscope, Users, Watch, ChevronRight, PlayCircle } from 'lucide-react'
import { useStore } from '../lib/store'
import { LANGS, TEXT, enOf, tr } from '../lib/i18n'
import { hhmm, time12, todayKey } from '../lib/util'
import { NAV } from '../components/Layout'
import { DemoBadge } from '../components/ui'
import { SCENARIOS } from './Demo'

const CARDS = [
  { to: '/symptoms', k: 'symptoms', I: Stethoscope, c: 'from-amber-400 to-orange-500' },
  { to: '/prescription', k: 'scanRx', I: FileScan, c: 'from-teal-500 to-emerald-600' },
  { to: '/reports', k: 'reports', I: FlaskConical, c: 'from-cyan-500 to-sky-600' },
  { to: '/reminders', k: 'reminders', I: Pill, c: 'from-emerald-500 to-green-700' },
  { to: '/hospitals', k: 'hospitals', I: Building2, c: 'from-sky-500 to-blue-700' },
  { to: '/appointment', k: 'appointment', I: CalendarPlus, c: 'from-indigo-500 to-blue-600' },
  { to: '/timeline', k: 'records', I: FileHeart, c: 'from-rose-400 to-pink-600' },
  { to: '/family', k: 'family', I: Users, c: 'from-fuchsia-500 to-pink-600' },
  { to: '/preventive', k: 'preventive', I: HeartPulse, c: 'from-lime-500 to-green-600' },
  { to: '/wearables', k: 'wearables', I: Watch, c: 'from-violet-500 to-purple-600' },
  { to: '/education', k: 'education', I: BookOpen, c: 'from-blue-500 to-indigo-600' },
]

export default function Dashboard() {
  const { s } = useStore()
  const name = s.profile.name || s.user?.name || ''
  const day = todayKey(), now = hhmm()
  const next = s.reminders.filter((r) => r.active).sort((a, b) => a.time.localeCompare(b.time)).find((r) => r.time >= now)
  const takenToday = s.doseLogs.filter((l) => l.date === day && l.status === 'taken').length
  const lang = LANGS.find((l) => l.code === s.lang)
  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-[32px] bg-gradient-to-br from-emerald-600 via-emerald-600 to-sky-700 p-5 text-white shadow-xl sm:p-7">
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-emerald-50">
          <span className="chip bg-white/15 text-white">👤 {name || 'Guest'}</span>
          <span className="chip bg-white/15 text-white">🗣 {lang?.native}</span>
          {s.user?.guest && <DemoBadge text="DEMO GUEST" />}
        </div>
        <h1 className="mt-3 text-2xl font-extrabold leading-snug sm:text-3xl" data-testid="welcome-en">{TEXT.welcomeEn}</h1>
        <p className="ta mt-2 text-lg font-semibold text-emerald-50 sm:text-xl" data-testid="welcome-ta">{TEXT.welcomeTa}</p>
        <div className="mt-4 rounded-2xl bg-white/10 p-3 text-[15px]"><p className="font-semibold">{TEXT.homeEn}</p><p className="ta mt-1">{TEXT.homeTa}</p></div>
        <Link to="/talk" data-testid="card-talk" className="group mt-5 flex items-center gap-4 rounded-3xl bg-white p-4 text-emerald-950 shadow-2xl transition hover:scale-[1.01] sm:p-5">
          <span className="relative grid h-20 w-20 shrink-0 place-items-center rounded-full bg-gradient-to-br from-emerald-500 to-sky-600 text-white sm:h-24 sm:w-24"><span className="pulse-ring" /><Mic size={40} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-2xl font-extrabold sm:text-3xl">{tr(s.lang, 'talk')}</span>
            {s.lang !== 'en' && <span className="block text-base font-semibold text-slate-500">{enOf('talk')}</span>}
            <span className="ta mt-1 block text-sm text-sky-700">பேசுங்கள் · Speak · बोलें · మాట్లాడండి · സംസാരിക്കൂ · ಮಾತನಾಡಿ</span>
          </span>
          <ChevronRight className="shrink-0 transition group-hover:translate-x-1" size={30} />
        </Link>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        <Link to="/emergency" className="flex items-center gap-3 rounded-3xl bg-red-600 p-4 font-bold text-white shadow-lg shadow-red-600/30" data-testid="dash-emergency"><Siren size={30} /><span><span className="block text-lg">{tr(s.lang, 'emergency')}</span><span className="text-sm font-semibold text-red-100">Call 112 · ஆம்புலன்ஸ் 108</span></span></Link>
        <Link to="/reminders" className="card flex items-center gap-3 !p-4"><Pill className="text-brand" size={28} /><span><span className="block font-bold">{next ? `Next: ${next.name}` : 'No upcoming reminders'}</span><span className="text-sm muted">{next ? `${time12(next.time)} · ${next.dosage}` : 'Add or import from a prescription'} · {takenToday} taken today</span></span></Link>
        <Link to="/demo" className="card flex items-center gap-3 !p-4" data-testid="dash-demo"><PlayCircle className="text-med" size={28} /><span><span className="block font-bold">Demo scenarios</span><span className="text-sm muted">5 one-tap walkthroughs</span></span></Link>
      </div>

      <section>
        <h2 className="mb-3 text-xl font-extrabold text-emerald-950">Health services · சுகாதார சேவைகள்</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          <Link to="/talk" className="card flex flex-col gap-2 !p-4 ring-2 ring-emerald-300 hover:-translate-y-0.5 transition"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-600 text-white"><Mic /></span><span className="text-[17px] font-extrabold leading-tight">1. {tr(s.lang, 'talk')}</span>{s.lang !== 'en' && <span className="text-xs font-semibold muted">{enOf('talk')}</span>}</Link>
          {CARDS.map(({ to, k, I, c }, i) => (
            <Link key={to} to={to} data-testid={`card-${k}`} className="card flex flex-col gap-2 !p-4 transition hover:-translate-y-0.5 hover:shadow-lg">
              <span className={`grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${c} text-white`}><I /></span>
              <span className="text-[17px] font-extrabold leading-tight">{i + 2}. {tr(s.lang, k)}</span>
              {s.lang !== 'en' && <span className="text-xs font-semibold muted">{enOf(k)}</span>}
            </Link>
          ))}
        </div>
      </section>

      <section className="card">
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-extrabold">Try a demo scenario · செயல்விளக்கம்</h2><Link to="/demo" className="text-sm font-semibold text-med">All →</Link></div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {SCENARIOS.map((sc) => <Link key={sc.id} to={`/demo?run=${sc.id}`} className="rounded-2xl border-2 border-emerald-50 bg-emerald-50/50 p-3 text-sm hover:border-emerald-200"><b>{sc.title}</b><p className="ta mt-1 line-clamp-2 text-slate-600">{sc.input}</p></Link>)}
        </div>
      </section>
    </div>
  )
}

export function MorePage() {
  const { s } = useStore()
  return (
    <div>
      <h1 className="mb-4 text-2xl font-extrabold">{tr(s.lang, 'more')}</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {NAV.filter((n) => n.to !== '/').map(({ to, k, icon: I }) => <Link key={to} to={to} className="card flex items-center gap-3 !p-4"><I className="text-brand" /><span className="font-bold leading-tight">{tr(s.lang, k)}</span></Link>)}
        <Link to="/profile" className="card flex items-center gap-3 !p-4"><Users className="text-brand" /><span className="font-bold">{tr(s.lang, 'profile')}</span></Link>
        <Link to="/language" className="card flex items-center gap-3 !p-4"><BookOpen className="text-brand" /><span className="font-bold">Language / மொழி</span></Link>
      </div>
    </div>
  )
}
