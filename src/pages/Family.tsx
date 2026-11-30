import { useState } from 'react'
import { Users, UserPlus, ShieldCheck, ShieldOff, Phone, Trash2, Pill } from 'lucide-react'
import { useStore } from '../lib/store'
import { fmtDateTime, nowIso, todayKey, uid } from '../lib/util'
import { DemoBadge, Empty, Notice, PageHead, Toggle, toast } from '../components/ui'
import type { FamilyMember } from '../lib/types'

export default function FamilyPage() {
  const { s, update } = useStore()
  const [f, setF] = useState({ name: '', relation: 'Mother', age: '', phone: '' }); const [open, setOpen] = useState(false)
  const setM = (id: string, fn: (m: FamilyMember) => FamilyMember, action?: string) => update((x) => ({ ...x, family: x.family.map((m) => m.id === id ? fn(m) : m), audit: action ? [{ at: nowIso(), action, detail: x.family.find((m) => m.id === id)?.name || '' }, ...x.audit] : x.audit }))
  const add = () => {
    if (f.name.trim().length < 2) return toast('Enter a name', 'warn')
    if (f.phone && !/^\+?\d{10,13}$/.test(f.phone)) return toast('Enter a valid phone number', 'warn')
    update((x) => ({ ...x, family: [...x.family, { id: uid(), ...f, name: f.name.trim(), caregiver: false, consent: { reminders: false, records: false, emergency: false }, activity: [{ at: nowIso(), text: 'Profile created' }] }], audit: [{ at: nowIso(), action: 'Family member added', detail: f.name }, ...x.audit] }))
    setF({ name: '', relation: 'Mother', age: '', phone: '' }); setOpen(false); toast('Member added – no information is shared until you give permission')
  }
  const day = todayKey()
  return (
    <div>
      <PageHead k="family" icon={<Users />} sub="Caregiver Agent · consent-based"><button className="btn-primary btn-sm" onClick={() => setOpen(!open)} data-testid="fam-add"><UserPlus size={16} />Add member</button></PageHead>
      <Notice tone="info">Nothing is shared with a family member or caregiver unless you switch on each permission. You can revoke access at any time; every change is recorded in the audit log.</Notice>
      <div className="mt-3"><Toggle on={s.settings.consentCaregiverShare} onChange={(v) => update((x) => ({ ...x, settings: { ...x.settings, consentCaregiverShare: v }, audit: [{ at: nowIso(), action: `Caregiver sharing master switch ${v ? 'ON' : 'OFF'}`, detail: '' }, ...x.audit] }))} label="Allow caregiver sharing (master switch)" sub="When off, no member can see anything even if individual permissions are on." testid="fam-master" /></div>
      {open && (
        <div className="card mt-4 grid gap-3 sm:grid-cols-4">
          <div><label className="label">Name</label><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} data-testid="fam-name" /></div>
          <div><label className="label">Relation</label><select className="input" value={f.relation} onChange={(e) => setF({ ...f, relation: e.target.value })}>{['Mother', 'Father', 'Spouse', 'Son', 'Daughter', 'Grandparent', 'Sibling', 'Other'].map((r) => <option key={r}>{r}</option>)}</select></div>
          <div><label className="label">Age</label><input className="input" inputMode="numeric" value={f.age} onChange={(e) => setF({ ...f, age: e.target.value })} /></div>
          <div><label className="label">Phone</label><input className="input" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
          <button className="btn-primary sm:col-span-4" onClick={add} data-testid="fam-save">Save member</button>
        </div>
      )}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {s.family.length === 0 && <Empty icon={<Users size={40} />} text="No family members yet." />}
        {s.family.map((m) => {
          const rems = s.reminders.filter((r) => r.memberId === m.id)
          const share = s.settings.consentCaregiverShare
          return (
            <div key={m.id} className="card" data-testid="fam-card">
              <div className="flex items-start gap-3">
                <div className="grid h-14 w-14 place-items-center rounded-2xl bg-pink-100 text-2xl font-extrabold text-pink-700">{m.name[0]}</div>
                <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-1.5"><b className="text-lg">{m.name}</b>{m.demo && <DemoBadge />}</div><p className="text-sm muted">{m.relation}{m.age && ` · ${m.age} yrs`}{m.phone && ` · ${m.phone}`}</p>
                  <span className={`chip mt-1 ${m.caregiver ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{m.caregiver ? <><ShieldCheck size={12} />Authorised caregiver</> : <><ShieldOff size={12} />No caregiver access</>}</span></div>
                <button aria-label="Remove member" className="text-slate-400" onClick={() => { if (confirm('Remove this member and revoke all access?')) update((x) => ({ ...x, family: x.family.filter((y) => y.id !== m.id), audit: [{ at: nowIso(), action: 'Family member removed / access revoked', detail: m.name }, ...x.audit] })) }}><Trash2 size={18} /></button>
              </div>
              <div className="mt-3 space-y-2">
                <Toggle on={m.caregiver} onChange={(v) => setM(m.id, (x) => ({ ...x, caregiver: v, consent: v ? x.consent : { reminders: false, records: false, emergency: false }, activity: [{ at: nowIso(), text: v ? 'Caregiver access granted' : 'Caregiver access revoked' }, ...x.activity] }), v ? 'Caregiver access granted' : 'Caregiver access REVOKED')} label="Caregiver access" sub="Explicit permission required" testid="fam-caregiver" />
                {m.caregiver && (['reminders', 'records', 'emergency'] as const).map((k) => (
                  <Toggle key={k} on={m.consent[k]} onChange={(v) => setM(m.id, (x) => ({ ...x, consent: { ...x.consent, [k]: v } }), `Consent ${k} ${v ? 'granted' : 'revoked'}`)} label={{ reminders: 'Share medicine reminder status', records: 'Share health records', emergency: 'Emergency contact (alerts)' }[k]} />
                ))}
                {m.caregiver && <button className="btn-danger btn-sm w-full" onClick={() => setM(m.id, (x) => ({ ...x, caregiver: false, consent: { reminders: false, records: false, emergency: false }, activity: [{ at: nowIso(), text: 'All access revoked' }, ...x.activity] }), 'All caregiver access REVOKED')} data-testid="fam-revoke">Revoke all access</button>}
              </div>
              <div className="mt-3 rounded-2xl bg-emerald-50 p-3 text-sm">
                <b className="flex items-center gap-1"><Pill size={16} />Medicine reminders for {m.name.split(' ')[0]}</b>
                {rems.length === 0 ? <p className="muted">None. Add one in Reminders and choose “For: {m.name.split(' ')[0]}”.</p> : rems.map((r) => { const l = s.doseLogs.find((x) => x.reminderId === r.id && x.date === day); return <p key={r.id}>{r.time} · {r.name} – {l ? l.status : 'not yet marked'}</p> })}
                {m.caregiver && m.consent.reminders && share ? <p className="mt-1 text-xs text-emerald-800">✓ Caregiver can follow these (with your permission).</p> : <p className="mt-1 text-xs muted">Not shared.</p>}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">{m.phone && <a href={`tel:${m.phone}`} className="btn-ghost btn-sm"><Phone size={16} />Call</a>}</div>
              <details className="mt-2 text-sm"><summary className="cursor-pointer font-semibold">Activity history</summary><ul className="mt-1 space-y-1">{m.activity.slice(0, 8).map((a, i) => <li key={i} className="muted">{fmtDateTime(a.at)} – {a.text}</li>)}</ul></details>
            </div>
          )
        })}
      </div>
    </div>
  )
}
