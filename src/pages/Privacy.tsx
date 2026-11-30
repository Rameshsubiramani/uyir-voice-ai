import { useEffect, useState } from 'react'
import { Shield, Download, Trash2, Lock, KeyRound, FlaskConical } from 'lucide-react'
import { useStore, withDemoData } from '../lib/store'
import { encryptionActive } from '../lib/crypto'
import { aiStatus } from '../lib/ai'
import { download, fmtDateTime, nowIso } from '../lib/util'
import { Notice, PageHead, Toggle, toast } from '../components/ui'

export default function PrivacyPage() {
  const { s, update, reset } = useStore()
  const [confirmText, setConfirmText] = useState(''); const [ai, setAi] = useState<{ ai: boolean; ok: boolean } | null>(null)
  useEffect(() => { aiStatus().then(setAi) }, [])
  const set = (k: keyof typeof s.settings, v: boolean | number | string, label: string) => update((x) => ({ ...x, settings: { ...x.settings, [k]: v }, audit: [{ at: nowIso(), action: `Consent/setting changed: ${label}`, detail: String(v) }, ...x.audit] }))
  const isCaregiver = s.user?.role === 'caregiver'
  return (
    <div>
      <PageHead k="privacy" icon={<Shield />} sub="You control your data" />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-2">
          <h2 className="text-lg font-extrabold">Consent · ஒப்புதல்</h2>
          <Toggle on={s.settings.consentMemory} onChange={(v) => set('consentMemory', v, 'Health memory')} label="Store my health memory on this device" sub="Records, conversations and reminders (encrypted)" />
          <Toggle on={s.settings.consentCloudAI} onChange={(v) => set('consentCloudAI', v, 'Cloud AI processing')} label="Allow server AI processing" sub={`General questions may be sent to the server LLM when configured. Status: ${ai ? (ai.ai ? 'configured' : 'not configured – demo rules only') : 'checking…'}`} testid="consent-ai" />
          <Toggle on={s.settings.consentCaregiverShare} onChange={(v) => set('consentCaregiverShare', v, 'Caregiver sharing')} label="Allow caregiver sharing" sub="Per-member permissions in Family" />
          <Toggle on={s.settings.autoSpeak} onChange={(v) => set('autoSpeak', v, 'Auto-speak replies')} label="Speak replies aloud automatically" />
          <Toggle on={s.settings.autoListen} onChange={(v) => set('autoListen', v, 'Hands-free listening')} label="Hands-free: listen again after a spoken reply" />
          <Toggle on={s.settings.voiceReminders} onChange={(v) => set('voiceReminders', v, 'Voice reminders')} label="Read medicine reminders aloud" />
          <div className="rounded-2xl border-2 border-emerald-50 bg-white p-3"><label className="label">Reply voice</label>
            <select className="input" value={s.settings.ttsEngine || 'auto'} onChange={(e) => set('ttsEngine', e.target.value as 'auto', 'Reply voice')}><option value="auto">Automatic – device voice if installed, otherwise online voice</option><option value="device">Device voice only</option><option value="online">Online voice (Tamil, Hindi, Telugu, Malayalam, Kannada, English)</option></select>
            <p className="mt-1 text-xs muted">Online voice sends the reply text (not your recording) to a speech service to create audio.</p></div>
          <Toggle on={s.settings.largeText} onChange={(v) => set('largeText', v, 'Large text')} label="Large text" sub="Accessibility" testid="large-text" />
          <Toggle on={s.settings.highContrast} onChange={(v) => set('highContrast', v, 'High contrast')} label="High contrast" sub="Accessibility" />
          <div className="rounded-2xl border-2 border-emerald-50 bg-white p-3"><label className="label">Data retention (conversations, dose logs, audit)</label>
            <select className="input" value={s.settings.retentionDays} onChange={(e) => set('retentionDays', +e.target.value, 'Retention days')}><option value={0}>Keep until I delete</option><option value={30}>30 days</option><option value={90}>90 days</option><option value={365}>1 year</option></select></div>
        </div>
        <div className="space-y-3">
          <h2 className="text-lg font-extrabold">Security</h2>
          <div className="card !p-4 text-sm">
            <p className="flex items-center gap-2 font-bold"><Lock size={16} />Encryption at rest: {encryptionActive ? <span className="text-emerald-700">ON – AES-GCM 256 (non-extractable device key)</span> : <span className="text-amber-700">Unavailable in this browser mode</span>}</p>
            <p className="mt-1 flex items-center gap-2 font-bold"><KeyRound size={16} />Encryption in transit: {location.protocol === 'https:' ? 'HTTPS ✓' : 'HTTP (local preview)'}</p>
            <ul className="ml-5 mt-2 list-disc text-slate-600">
              <li>Account: {s.user?.guest ? 'demo guest' : `${s.user?.contact} (${s.user?.role})`} · role-based access: {isCaregiver ? 'caregiver role cannot bulk-delete the patient’s data' : 'patient (full control)'}</li>
              <li>Passwords hashed with PBKDF2-SHA256 (120k iterations)</li>
              <li>Uploads: type & 10 MB size checks; documents treated as untrusted data (prompt-injection lines ignored)</li>
              <li>Input validation & rate limiting on chat (20 messages/min) and on the server API</li>
              <li>API keys live only in server environment variables – never in this app</li>
              <li>Prototype: data stays on this device. Production needs DPDP Act 2023-compliant server storage, consent records and ABDM-certified integrations.</li>
            </ul>
          </div>
          <div className="card !p-4">
            <h3 className="font-bold">Your data</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              <button className="btn-blue btn-sm" data-testid="export-all" onClick={() => { const { user, ...rest } = s; download(`uyir-export-${nowIso().slice(0, 10)}.json`, JSON.stringify({ exportedAt: nowIso(), user: user ? { name: user.name, contact: user.contact, role: user.role } : null, ...rest }, null, 2)); update((x) => ({ ...x, audit: [{ at: nowIso(), action: 'Full data export downloaded', detail: '' }, ...x.audit] })) }}><Download size={16} />Export all my data</button>
              <button className="btn-ghost btn-sm" onClick={() => { update((x) => withDemoData(x)); toast('Demo data loaded (labelled DEMO)') }}><FlaskConical size={16} />Load demo data</button>
              <button className="btn-ghost btn-sm" onClick={() => update((x) => ({ ...x, reports: x.reports.filter((r) => !r.demo), records: x.records.filter((r) => !r.demo), family: x.family.filter((f) => !f.demo), reminders: x.reminders.filter((r) => !r.demo), audit: [{ at: nowIso(), action: 'Demo data removed', detail: '' }, ...x.audit] }))}>Remove demo data</button>
            </div>
            <div className="mt-3 rounded-2xl bg-red-50 p-3">
              <p className="text-sm font-semibold text-red-800">Delete everything on this device (account, records, reminders, keys). Type DELETE to confirm.</p>
              <div className="mt-2 flex gap-2"><input className="input" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} /><button className="btn-danger" disabled={confirmText !== 'DELETE' || isCaregiver} onClick={() => { reset(); indexedDB.deleteDatabase('uyir-keys'); sessionStorage.clear(); location.hash = '#/' }}><Trash2 size={16} />Delete</button></div>
            </div>
          </div>
        </div>
      </div>
      <div className="card mt-6">
        <h2 className="text-lg font-extrabold">Audit log</h2>
        <div className="mt-2 max-h-96 overflow-y-auto text-sm" data-testid="audit-log">
          <table className="w-full"><tbody>{s.audit.slice(0, 200).map((a, i) => <tr key={i} className="border-t"><td className="whitespace-nowrap py-1.5 pr-3 text-xs muted">{fmtDateTime(a.at)}</td><td className="py-1.5 pr-3 font-semibold">{a.action}</td><td className="py-1.5 text-slate-600">{a.detail}</td></tr>)}</tbody></table>
          {s.audit.length === 0 && <p className="muted">No entries yet.</p>}
        </div>
      </div>
      <div className="mt-4"><Notice tone="info">Uyir Voice AI provides general health information and assistance. It does not replace a qualified doctor. Please consult a healthcare professional for medical decisions.</Notice></div>
    </div>
  )
}
