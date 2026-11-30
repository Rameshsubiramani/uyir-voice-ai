import { useState } from 'react'
import { FileHeart, Search, Trash2, Download, Plus } from 'lucide-react'
import { useStore } from '../lib/store'
import { download, fmtDate, nowIso, uid } from '../lib/util'
import { DemoBadge, Empty, Notice, PageHead, Toggle, toast } from '../components/ui'
import type { RecordType } from '../lib/types'

const TYPES: Record<RecordType, { label: string; c: string; e: string }> = {
  prescription: { label: 'Confirmed prescription', c: 'bg-teal-100 text-teal-800', e: '💊' }, report: { label: 'Confirmed lab report', c: 'bg-cyan-100 text-cyan-800', e: '🧪' },
  symptom: { label: 'Approved symptom summary', c: 'bg-amber-100 text-amber-800', e: '🩺' }, appointment: { label: 'Appointment', c: 'bg-indigo-100 text-indigo-800', e: '📅' },
  medication: { label: 'Medication', c: 'bg-emerald-100 text-emerald-800', e: '⏰' }, followup: { label: 'Follow-up', c: 'bg-sky-100 text-sky-800', e: '🔁' }, note: { label: 'Note', c: 'bg-slate-100 text-slate-700', e: '📝' },
}
const ORIGIN = { document: 'From a document you confirmed', user: 'Entered / approved by you', 'ai-confirmed': 'AI output you confirmed' }

export default function TimelinePage() {
  const { s, update } = useStore()
  const [q, setQ] = useState(''); const [type, setType] = useState<'' | RecordType>(''); const [note, setNote] = useState('')
  const list = s.records.filter((r) => (!type || r.type === type) && (!q || `${r.title} ${r.summary}`.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => b.date.localeCompare(a.date))
  return (
    <div>
      <PageHead k="records" icon={<FileHeart />} sub="AI Health Memory · personal health timeline">
        <button className="btn-ghost btn-sm" onClick={() => { download('uyir-health-records.json', JSON.stringify({ exportedAt: nowIso(), records: s.records, reports: s.reports }, null, 2)); update((x) => ({ ...x, audit: [{ at: nowIso(), action: 'Records exported', detail: `${x.records.length} records` }, ...x.audit] })) }} data-testid="tl-export"><Download size={16} />Export</button>
      </PageHead>
      <Toggle on={s.settings.consentMemory} onChange={(v) => update((x) => ({ ...x, settings: { ...x.settings, consentMemory: v }, audit: [{ at: nowIso(), action: `Health memory consent ${v ? 'given' : 'withdrawn'}`, detail: '' }, ...x.audit] }))} label="Keep my health memory on this device" sub="Only confirmed items are stored. AI assumptions are never added to your history." />
      <div className="mt-3"><Notice tone="info">Only confirmed prescriptions, confirmed lab reports, symptom summaries you approved, appointments and medication history are stored. Sharing is controlled in Privacy & Consent and Family.</Notice></div>
      <div className="mt-4 flex flex-wrap gap-2">
        <div className="relative min-w-60 flex-1"><Search className="absolute left-3 top-3.5 text-slate-400" size={18} /><input className="input !pl-10" placeholder="Search records" value={q} onChange={(e) => setQ(e.target.value)} data-testid="tl-search" /></div>
        <select className="input !w-auto" value={type} onChange={(e) => setType(e.target.value as RecordType)}><option value="">All types</option>{Object.entries(TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
      </div>
      <div className="mt-3 flex gap-2"><input className="input" placeholder="Add a follow-up note (e.g. BP checked at PHC)" value={note} onChange={(e) => setNote(e.target.value)} /><button className="btn-primary" onClick={() => { if (!note.trim()) return; update((x) => ({ ...x, records: [{ id: uid(), type: 'followup', title: note.trim().slice(0, 80), date: nowIso(), summary: 'User-entered follow-up note', origin: 'user' }, ...x.records] })); setNote(''); toast('Note added') }}><Plus size={18} /></button></div>
      <div className="mt-5">
        {list.length === 0 ? <Empty icon={<FileHeart size={40} />} text="No records yet." /> : (
          <ol className="relative ml-3 border-l-4 border-emerald-100" data-testid="tl-list">
            {list.map((r) => (
              <li key={r.id} className="mb-4 ml-6">
                <span className="absolute -left-[14px] grid h-6 w-6 place-items-center rounded-full bg-white text-sm ring-4 ring-emerald-100">{TYPES[r.type].e}</span>
                <div className="card !p-4">
                  <div className="flex flex-wrap items-center gap-2"><span className={`chip ${TYPES[r.type].c}`}>{TYPES[r.type].label}</span>{r.demo && <DemoBadge />}<span className="text-sm muted">{fmtDate(r.date)}</span>
                    <button className="ml-auto text-slate-400 hover:text-red-600" aria-label="Delete record" onClick={() => { if (confirm('Delete this record permanently?')) update((x) => ({ ...x, records: x.records.filter((y) => y.id !== r.id), audit: [{ at: nowIso(), action: 'Record deleted', detail: r.title }, ...x.audit] })) }}><Trash2 size={18} /></button></div>
                  <h3 className="mt-1 text-lg font-bold">{r.title}</h3>
                  <p className="whitespace-pre-wrap text-sm text-slate-600">{r.summary}</p>
                  <p className="mt-1 text-xs muted">{ORIGIN[r.origin]}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}
