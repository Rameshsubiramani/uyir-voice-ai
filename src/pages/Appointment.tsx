import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CalendarPlus, Copy, MessageCircle, Check, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { selectedFacility } from './Hospitals'
import { fmtDate, nowIso, todayKey, uid } from '../lib/util'
import { Notice, PageHead, SimBadge, toast } from '../components/ui'

const DEPTS = ['General Medicine', 'Paediatrics (Child)', 'Obstetrics & Gynaecology', 'Cardiology (Heart)', 'Orthopaedics (Bone)', 'Ophthalmology (Eye)', 'ENT', 'Dermatology (Skin)', 'Diabetology', 'Dental', 'Psychiatry / Mental health']
const SLOTS = ['Morning (9 AM – 12 PM)', 'Afternoon (12 – 4 PM)', 'Evening (4 – 7 PM)']
const STEPS = ['Hospital', 'Department', 'Doctor', 'Date', 'Time', 'Contact', 'Review', 'Submit']

export default function AppointmentPage() {
  const { s, update } = useStore()
  const [step, setStep] = useState(0)
  const [a, setA] = useState({ hospital: selectedFacility?.name || '', hospitalAddress: selectedFacility ? `${selectedFacility.address || ''} (${selectedFacility.lat.toFixed(4)}, ${selectedFacility.lon.toFixed(4)})` : '', department: '', doctor: '', date: '', time: '', contactName: s.profile.name || '', contactPhone: s.profile.phone || '', reason: '' })
  const [done, setDone] = useState<string | null>(null)
  const valid = [!!a.hospital.trim(), !!a.department, true, !!a.date && a.date >= todayKey(), !!a.time, a.contactName.trim().length > 1 && /^\+?\d{10,13}$/.test(a.contactPhone.replace(/\s/g, '')), true, true][step]
  const msg = `Appointment request (not yet confirmed)\nHospital: ${a.hospital}\nDepartment: ${a.department}\nDoctor: ${a.doctor || 'Any available doctor'}\nPreferred date: ${a.date ? fmtDate(a.date) : ''}\nPreferred time: ${a.time}\nPatient: ${a.contactName}\nPhone: ${a.contactPhone}\nReason: ${a.reason || 'Consultation'}\n\nPlease confirm availability. – sent via Uyir Voice AI`
  const submit = () => {
    const id = uid()
    update((x) => ({ ...x, appointments: [{ id, ...a, status: 'Pending – not confirmed by hospital', createdAt: nowIso(), message: msg }, ...x.appointments], records: [{ id: uid(), type: 'appointment', title: `Appointment request – ${a.department}`, date: nowIso(), summary: `${a.hospital} · ${fmtDate(a.date)} · ${a.time} · Pending – not confirmed by hospital`, origin: 'user' }, ...x.records], audit: [{ at: nowIso(), action: 'Appointment request generated (simulated – not sent)', detail: a.hospital }, ...x.audit] }))
    setDone(id); toast('Request created – Pending until the hospital confirms')
  }
  const field = (label: string, el: ReactNode) => <div><label className="label">{label}</label>{el}</div>
  return (
    <div className="mx-auto max-w-3xl">
      <PageHead k="appointment" icon={<CalendarPlus />} sub="Appointment Agent · request workflow"><SimBadge text="NO HOSPITAL INTEGRATION – REQUEST MESSAGE" /></PageHead>
      {!done ? (
        <div className="card">
          <ol className="mb-5 grid grid-cols-4 gap-1 sm:grid-cols-8">{STEPS.map((t, i) => <li key={t} className={`rounded-xl px-1 py-1.5 text-center text-[11px] font-bold ${i === step ? 'bg-brand text-white' : i < step ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'}`}>{i + 1}. {t}</li>)}</ol>
          <div data-testid={`appt-step-${step + 1}`}>
            {step === 0 && <div className="space-y-3">{field('1. Select hospital', <input className="input" value={a.hospital} onChange={(e) => setA({ ...a, hospital: e.target.value })} placeholder="Hospital name" data-testid="appt-hospital" />)}<p className="text-sm muted">Or <Link to="/hospitals" className="font-semibold text-med underline">find a hospital near you</Link> and tap “Request appointment”.</p></div>}
            {step === 1 && field('2. Select department', <div className="grid gap-2 sm:grid-cols-2">{DEPTS.map((d) => <button key={d} onClick={() => setA({ ...a, department: d })} className={`btn btn-sm justify-start border-2 ${a.department === d ? 'border-brand bg-emerald-50' : 'border-slate-200'}`}>{d}</button>)}</div>)}
            {step === 2 && field('3. Select doctor (if available)', <><input className="input" value={a.doctor} onChange={(e) => setA({ ...a, doctor: e.target.value })} placeholder="Any available doctor" /><p className="mt-1 text-sm muted">Doctor lists need a hospital integration; leave blank for any available doctor.</p></>)}
            {step === 3 && field('4. Requested date', <input type="date" className="input" min={todayKey()} value={a.date} onChange={(e) => setA({ ...a, date: e.target.value })} data-testid="appt-date" />)}
            {step === 4 && field('5. Preferred time', <div className="grid gap-2">{SLOTS.map((t) => <button key={t} onClick={() => setA({ ...a, time: t })} className={`btn justify-start border-2 ${a.time === t ? 'border-brand bg-emerald-50' : 'border-slate-200'}`}>{t}</button>)}</div>)}
            {step === 5 && <div className="grid gap-3 sm:grid-cols-2">{field('6. Contact name', <input className="input" value={a.contactName} onChange={(e) => setA({ ...a, contactName: e.target.value })} data-testid="appt-name" />)}{field('Mobile number', <input className="input" inputMode="tel" value={a.contactPhone} onChange={(e) => setA({ ...a, contactPhone: e.target.value })} data-testid="appt-phone" />)}<div className="sm:col-span-2">{field('Reason (optional)', <input className="input" value={a.reason} maxLength={200} onChange={(e) => setA({ ...a, reason: e.target.value })} />)}</div></div>}
            {step === 6 && <div><b>7. Review request</b><pre className="mt-2 whitespace-pre-wrap rounded-2xl bg-slate-50 p-3 font-sans text-sm">{msg}</pre></div>}
            {step === 7 && <div className="space-y-3"><b>8. Submit</b><Notice tone="warn">No real hospital appointment system is connected in this prototype. Submitting creates a <b>request message</b> that you send yourself (WhatsApp / SMS / copy). It stays <b>Pending</b> until the hospital confirms.</Notice><button className="btn-primary w-full" onClick={submit} data-testid="appt-submit"><Check />Generate request</button></div>}
          </div>
          {step === 5 && !valid && <p className="mt-2 text-sm text-red-700">Enter your name and a valid 10-digit mobile number.</p>}
          <div className="mt-5 flex justify-between"><button className="btn-ghost" disabled={step === 0} onClick={() => setStep(step - 1)}><ChevronLeft />Back</button>{step < 7 && <button className="btn-primary" disabled={!valid} onClick={() => setStep(step + 1)} data-testid="appt-next">Next<ChevronRight /></button>}</div>
        </div>
      ) : (
        <div className="card" data-testid="appt-done">
          <span className="chip bg-amber-100 py-1.5 text-sm text-amber-900" data-testid="appt-status">⏳ Pending – not confirmed by hospital</span>
          <pre className="mt-3 whitespace-pre-wrap rounded-2xl bg-slate-50 p-3 font-sans text-sm">{msg}</pre>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-ghost btn-sm" onClick={() => { navigator.clipboard?.writeText(msg); toast('Copied') }}><Copy size={16} />Copy</button>
            <a className="btn-primary btn-sm" href={`https://wa.me/?text=${encodeURIComponent(msg)}`} target="_blank" rel="noreferrer"><MessageCircle size={16} />Share on WhatsApp</a>
            <a className="btn-ghost btn-sm" href={`sms:?body=${encodeURIComponent(msg)}`}>SMS</a>
            <button className="btn-ghost btn-sm" onClick={() => { setDone(null); setStep(0) }}>New request</button>
          </div>
          <p className="mt-2 text-xs muted">Uyir Voice AI has not contacted the hospital. You send this message yourself.</p>
        </div>
      )}
      {s.appointments.length > 0 && (
        <div className="mt-6"><h2 className="mb-2 text-lg font-extrabold">My appointment requests</h2>
          <div className="space-y-2">{s.appointments.map((x) => (
            <div key={x.id} className="card flex flex-wrap items-center gap-2 !p-3"><div className="min-w-0 flex-1"><b>{x.department}</b> · {x.hospital}<p className="text-sm muted">{fmtDate(x.date)} · {x.time}</p></div>
              <span className={`chip ${/Pending/.test(x.status) ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'}`}>{x.status}</span>
              {/Pending/.test(x.status) && <button className="btn-ghost btn-sm" onClick={() => update((y) => ({ ...y, appointments: y.appointments.map((z) => z.id === x.id ? { ...z, status: 'Confirmed by hospital (updated by you)' } : z) }))}>Hospital confirmed</button>}
              <button aria-label="Delete" className="text-slate-400" onClick={() => update((y) => ({ ...y, appointments: y.appointments.filter((z) => z.id !== x.id) }))}><Trash2 size={18} /></button></div>
          ))}</div></div>
      )}
    </div>
  )
}
