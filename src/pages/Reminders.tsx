import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Pill, Plus, Check, X, Clock, BellRing, Trash2, Pause, Play, FileScan } from 'lucide-react'
import { useStore } from '../lib/store'
import { askPermission, notify, notifSupported } from '../lib/notify'
import { daysAgo, hhmm, nowIso, time12, todayKey, uid } from '../lib/util'
import { DemoBadge, Empty, Notice, PageHead, toast } from '../components/ui'
import type { DoseLog } from '../lib/types'

export default function RemindersPage() {
  const { s, update } = useStore()
  const [add, setAdd] = useState(false)
  const [f, setF] = useState({ name: '', dosage: '', frequency: 'Once daily', timing: '', duration: '', time: '08:00', memberId: '' })
  const [perm, setPerm] = useState(notifSupported ? Notification.permission : 'unsupported')
  const day = todayKey()
  const mark = (rid: string, status: DoseLog['status']) => {
    const snoozeUntil = status === 'snoozed' ? hhmm(new Date(Date.now() + 10 * 60000)) : undefined
    update((x) => ({ ...x, doseLogs: [...x.doseLogs.filter((l) => !(l.reminderId === rid && l.date === day)), { id: uid(), reminderId: rid, date: day, status, at: nowIso(), snoozeUntil }], audit: [{ at: nowIso(), action: `Dose marked ${status}`, detail: x.reminders.find((r) => r.id === rid)?.name || '' }, ...x.audit] }))
    toast(status === 'snoozed' ? `Snoozed – reminding again at ${snoozeUntil}` : `Marked ${status}`)
  }
  const save = () => {
    if (!f.name.trim() || !f.dosage.trim() || !f.time) return toast('Medicine name, confirmed dosage and time are required', 'warn')
    update((x) => ({ ...x, reminders: [...x.reminders, { id: uid(), ...f, name: f.name.trim(), memberId: f.memberId || undefined, source: 'manual', createdAt: nowIso(), active: true }], audit: [{ at: nowIso(), action: 'Reminder added manually', detail: f.name }, ...x.audit] }))
    setAdd(false); setF({ ...f, name: '', dosage: '', timing: '', duration: '' }); toast('Reminder added')
  }
  const sorted = [...s.reminders].sort((a, b) => a.time.localeCompare(b.time))
  const week = Array.from({ length: 7 }, (_, i) => todayKey(daysAgo(6 - i)))
  const member = (id?: string) => s.family.find((m) => m.id === id)?.name
  return (
    <div>
      <PageHead k="reminders" icon={<Pill />} sub="Medication Agent · only confirmed instructions">
        <button className="btn-primary btn-sm" onClick={() => setAdd(!add)} data-testid="rem-add"><Plus size={16} />Add medicine</button>
        <Link to="/prescription" className="btn-ghost btn-sm"><FileScan size={16} />Import from prescription</Link>
      </PageHead>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold">Notifications: {perm === 'granted' ? '✅ allowed' : perm === 'denied' ? '❌ blocked in browser settings' : perm === 'unsupported' ? 'not supported – in-app alerts only' : 'not yet allowed'}</span>
        {perm === 'default' && <button className="btn-blue btn-sm" onClick={async () => setPerm(await askPermission() as NotificationPermission)}>Allow notifications</button>}
        <button className="btn-ghost btn-sm" data-testid="rem-test" onClick={() => { toast('Test notification in 5 seconds…', 'info'); setTimeout(() => notify('Medicine reminder (test)', 'This is how your reminders will look'), 5000) }}><BellRing size={16} />Test notification</button>
      </div>
      <Notice tone="info">Reminders follow exactly what you confirmed. The app never suggests changing a dose. If an instruction is unclear, please ask your pharmacist or the prescribing doctor. Reminders fire while the app is open (local notifications); production adds Firebase Cloud Messaging for background push.</Notice>

      {add && (
        <div className="card mt-4 grid gap-3 sm:grid-cols-3" data-testid="rem-form">
          <div><label className="label">Medicine name *</label><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} data-testid="rem-name" /></div>
          <div><label className="label">Confirmed dosage *</label><input className="input" placeholder="e.g. 1 tablet" value={f.dosage} onChange={(e) => setF({ ...f, dosage: e.target.value })} data-testid="rem-dose" /></div>
          <div><label className="label">Reminder time *</label><input type="time" className="input" value={f.time} onChange={(e) => setF({ ...f, time: e.target.value })} data-testid="rem-time" /></div>
          <div><label className="label">Confirmed frequency</label><input className="input" value={f.frequency} onChange={(e) => setF({ ...f, frequency: e.target.value })} /></div>
          <div><label className="label">Before/after food (only if specified)</label><select className="input" value={f.timing} onChange={(e) => setF({ ...f, timing: e.target.value })}><option value="">Not specified</option><option>Before food</option><option>After food</option><option>With food</option></select></div>
          <div><label className="label">Confirmed duration</label><input className="input" placeholder="e.g. 30 days" value={f.duration} onChange={(e) => setF({ ...f, duration: e.target.value })} /></div>
          {s.family.length > 0 && <div><label className="label">For</label><select className="input" value={f.memberId} onChange={(e) => setF({ ...f, memberId: e.target.value })}><option value="">Me</option>{s.family.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></div>}
          <div className="flex items-end gap-2 sm:col-span-3"><button className="btn-primary" onClick={save} data-testid="rem-save">Save reminder</button><button className="btn-ghost" onClick={() => setAdd(false)}>Cancel</button></div>
        </div>
      )}

      <h2 className="mt-6 mb-3 text-xl font-extrabold">Today · இன்று</h2>
      {sorted.length === 0 ? <Empty icon={<Pill size={40} />} text="No reminders yet. Add one, import from a confirmed prescription, or say “Medicine A – one tablet – morning” in Talk to AI." /> : (
        <div className="grid gap-3 md:grid-cols-2" data-testid="rem-list">
          {sorted.map((r) => {
            const log = s.doseLogs.find((l) => l.reminderId === r.id && l.date === day)
            return (
              <div key={r.id} className={`card !p-4 ${!r.active ? 'opacity-60' : ''}`} data-testid="rem-item">
                <div className="flex items-start gap-3">
                  <div className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-center text-sm font-extrabold leading-tight text-emerald-800"><Clock size={16} />{time12(r.time)}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5"><b className="text-lg">{r.name}</b>{r.demo && <DemoBadge />}{r.memberId && <span className="chip bg-pink-100 text-pink-800">For {member(r.memberId)}</span>}</div>
                    <p className="text-sm text-slate-600">{[r.dosage, r.frequency, r.timing, r.duration].filter(Boolean).join(' · ')}</p>
                    <p className="text-xs muted">Source: {r.source === 'prescription' ? 'confirmed prescription' : r.source === 'chat' ? 'confirmed in Talk to AI' : 'added manually'}</p>
                  </div>
                  <div className="flex flex-col gap-1"><button aria-label={r.active ? 'Pause' : 'Resume'} className="text-slate-400" onClick={() => update((x) => ({ ...x, reminders: x.reminders.map((y) => y.id === r.id ? { ...y, active: !y.active } : y) }))}>{r.active ? <Pause size={18} /> : <Play size={18} />}</button><button aria-label="Delete" className="text-slate-400" onClick={() => update((x) => ({ ...x, reminders: x.reminders.filter((y) => y.id !== r.id), audit: [{ at: nowIso(), action: 'Reminder deleted', detail: r.name }, ...x.audit] }))}><Trash2 size={18} /></button></div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <button className={`btn btn-sm ${log?.status === 'taken' ? 'bg-emerald-600 text-white' : 'border-2 border-emerald-200'}`} onClick={() => mark(r.id, 'taken')} data-testid="dose-taken"><Check size={16} />Taken</button>
                  <button className={`btn btn-sm ${log?.status === 'skipped' ? 'bg-slate-600 text-white' : 'border-2 border-slate-200'}`} onClick={() => mark(r.id, 'skipped')}><X size={16} />Skipped</button>
                  <button className={`btn btn-sm ${log?.status === 'snoozed' ? 'bg-amber-500 text-white' : 'border-2 border-amber-200'}`} onClick={() => mark(r.id, 'snoozed')}><Clock size={16} />Snooze 10m</button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {sorted.length > 0 && (
        <div className="card mt-6 overflow-x-auto">
          <h2 className="mb-3 text-lg font-extrabold">Weekly history · வார வரலாறு</h2>
          <table className="w-full min-w-[560px] text-center text-sm">
            <thead><tr><th className="p-2 text-left">Medicine</th>{week.map((d) => <th key={d} className="p-2">{new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' })}</th>)}</tr></thead>
            <tbody>{sorted.map((r) => <tr key={r.id} className="border-t"><td className="p-2 text-left font-semibold">{r.name} <span className="text-xs muted">{r.time}</span></td>{week.map((d) => { const l = s.doseLogs.find((x) => x.reminderId === r.id && x.date === d); return <td key={d} className="p-2">{l ? ({ taken: '✅', skipped: '⏭️', snoozed: '⏰' })[l.status] : r.createdAt.slice(0, 10) > d ? '' : '–'}</td> })}</tr>)}</tbody>
          </table>
          <p className="mt-2 text-xs muted">✅ taken · ⏭️ skipped · ⏰ snoozed · – no record</p>
        </div>
      )}
    </div>
  )
}
