import { useState } from 'react'
import { Wallet, Download, Link2Off, FileJson } from 'lucide-react'
import { useStore } from '../lib/store'
import { toFhirBundle } from '../lib/fhir'
import { download, nowIso } from '../lib/util'
import { Notice, PageHead, SimBadge, toast } from '../components/ui'
import { SRC } from '../lib/sources'

export default function AbdmPage() {
  const { s, update } = useStore(); const [abha, setAbha] = useState(s.abha); const [show, setShow] = useState(false)
  const bundle = toFhirBundle(s)
  return (
    <div>
      <PageHead k="abdm" icon={<Wallet />} sub="Digital Health Wallet · ABHA-compatible architecture"><SimBadge text="NOT CONNECTED" /></PageHead>
      <Notice tone="warn"><b>ABDM is not connected.</b> Real ABHA linking, consent manager and Health Information Exchange need registration as an ABDM-integrated application, sandbox/production credentials and certification. Nothing on this screen is sent to ABDM. <a className="underline" href={SRC.ABDM.url} target="_blank" rel="noreferrer">Learn about ABDM</a></Notice>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="card">
          <h2 className="font-extrabold">ABHA number (stored locally, not verified)</h2>
          <div className="mt-2 flex gap-2"><input className="input" placeholder="14-digit ABHA e.g. 12-3456-7890-1234" value={abha} onChange={(e) => setAbha(e.target.value)} /><button className="btn-primary" onClick={() => { if (abha && !/^\d{2}-?\d{4}-?\d{4}-?\d{4}$/.test(abha.trim())) return toast('ABHA number should have 14 digits', 'warn'); update((x) => ({ ...x, abha: abha.trim(), audit: [{ at: nowIso(), action: 'ABHA number saved locally', detail: 'not verified' }, ...x.audit] })); toast('Saved on this device only') }}>Save</button></div>
          <h3 className="mt-4 font-bold">Planned consent-based flow</h3>
          <ol className="ml-5 mt-1 list-decimal space-y-1 text-sm text-slate-700">
            <li>Verify ABHA via ABDM APIs (OTP) – <i>needs credentials</i></li><li>Link care contexts (prescriptions, lab reports, visit summaries)</li><li>Health Information Provider / User roles with consent artefacts</li>
            <li>User approves each consent request (purpose, data types, date range, expiry)</li><li>Encrypted FHIR exchange; user can revoke consent at any time</li>
          </ol>
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-slate-100 p-3 text-sm font-semibold text-slate-600"><Link2Off size={18} />Status: not connected · no data shared</div>
        </div>
        <div className="card">
          <h2 className="font-extrabold">FHIR-compatible export</h2>
          <p className="text-sm muted">Your records as an HL7 FHIR R4-shaped Bundle (Patient, MedicationRequest, Observation, Appointment, Composition). Download it for your own use.</p>
          <p className="mt-2 text-sm">Resources: <b>{bundle.entry.length}</b></p>
          <div className="mt-3 flex flex-wrap gap-2"><button className="btn-blue btn-sm" data-testid="fhir-export" onClick={() => { download('uyir-fhir-bundle.json', JSON.stringify(bundle, null, 2)); update((x) => ({ ...x, audit: [{ at: nowIso(), action: 'FHIR bundle exported (local download)', detail: '' }, ...x.audit] })) }}><Download size={16} />Download FHIR JSON</button><button className="btn-ghost btn-sm" onClick={() => setShow(!show)}><FileJson size={16} />{show ? 'Hide' : 'Preview'}</button></div>
          {show && <pre className="mt-3 max-h-80 overflow-auto rounded-2xl bg-slate-900 p-3 text-xs text-emerald-200">{JSON.stringify(bundle, null, 2).slice(0, 6000)}</pre>}
        </div>
      </div>
    </div>
  )
}
