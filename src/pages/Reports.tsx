import { useState } from 'react'
import { FlaskConical, FileText, ImagePlus, ScanLine, Save, MessageCircleQuestion, TrendingUp } from 'lucide-react'
import { useStore } from '../lib/store'
import { asData, injectionCheck, ocrImage, pdfToTextOrImage } from '../lib/docs'
import { labInfo, parseLabReport } from '../lib/parsers'
import { fmtDate, nowIso, uid } from '../lib/util'
import { SRC } from '../lib/sources'
import { DemoBadge, Notice, PageHead, SimBadge, WhyPanel, toast } from '../components/ui'
import LineChart from '../components/Chart'
import type { LabReport, LabRow } from '../lib/types'

const SIMULATED_TEXT = `DEMO DIAGNOSTICS LAB\nPatient: Demo Patient Age/Sex: 54/M Date: 20/11/2026\nHaemoglobin 12.1 g/dL 13.0 - 17.0\nFasting Blood Glucose 118 mg/dL 70 - 100\nHbA1c 6.1 % 4.0 - 5.6\nTotal Cholesterol 182 mg/dL < 200\nSerum Creatinine 1.0 mg/dL 0.7 - 1.3\nTSH 2.8 uIU/mL 0.4 - 4.0\nVitamin D 18 ng/mL 30 - 100`
const toIso = (d: string) => { const m = d.match(/(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/); if (!m) return new Date().toISOString().slice(0, 10); const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` }

export default function ReportsPage() {
  const { s, update } = useStore()
  const [lang, setLang] = useState<'ta' | 'en' | 'hi'>(s.lang === 'hi' ? 'hi' : s.lang === 'en' ? 'en' : 'ta')
  const [busy, setBusy] = useState(''); const [err, setErr] = useState('')
  const [cur, setCur] = useState<{ rows: LabRow[]; date: string; lab: string; demo: boolean; fileName: string; engine: string; injected: boolean; img: string } | null>(null)
  const [ok, setOk] = useState(false)

  const handleText = (text: string, meta: { demo: boolean; fileName: string; engine: string; img: string }) => {
    const injected = injectionCheck(text)
    const p = parseLabReport(asData(text))
    if (!p.rows.length) { setErr('No test values could be read. Try a clearer image or PDF.'); return }
    setCur({ ...p, ...meta, injected }); setOk(false)
  }
  const fromImage = async (src: string | File, meta: { demo: boolean; fileName: string }) => {
    setErr(''); setBusy('Loading OCR…')
    const img = typeof src === 'string' ? src : URL.createObjectURL(src)
    try { const r = await ocrImage(img, 'eng', (p, st) => setBusy(`${st} ${Math.round(p * 100)}%`)); setBusy(''); handleText(r.text, { ...meta, engine: r.engine, img }) }
    catch { setBusy(''); if (meta.demo) { toast('OCR unavailable – using SIMULATED extraction for the demo report', 'warn'); handleText(SIMULATED_TEXT, { ...meta, engine: 'Simulated OCR (engine unavailable)', img }) } else setErr('OCR engine could not load (needs internet the first time).') }
  }
  const onFile = async (f?: File | null) => {
    if (!f) return
    if (f.size > 10 * 1024 * 1024) return setErr('File larger than 10 MB.')
    if (f.type === 'application/pdf') {
      setBusy('Reading PDF…')
      try { const r = await pdfToTextOrImage(f); setBusy(''); if (r.text.length > 40) handleText(r.text, { demo: /sample/i.test(f.name), fileName: f.name, engine: 'PDF text extraction (pdf.js)', img: r.image || '' }); else if (r.image) fromImage(r.image, { demo: false, fileName: f.name }) } catch { setBusy(''); setErr('Could not read this PDF.') }
    } else if (/^image\//.test(f.type)) fromImage(f, { demo: false, fileName: f.name })
    else setErr('Please upload a PDF or image.')
  }
  const save = () => {
    if (!cur) return
    const rep: LabReport = { id: uid(), date: toIso(cur.date), lab: cur.lab, rows: cur.rows, origin: 'document', demo: cur.demo, fileName: cur.fileName }
    update((x) => ({ ...x, reports: [...x.reports, rep], records: [{ id: uid(), type: 'report', title: `Lab report – ${cur.lab}${cur.demo ? ' (DEMO)' : ''}`, date: rep.date, summary: `${cur.rows.length} tests · ${cur.rows.filter((r) => r.status === 'high' || r.status === 'low').length} outside the printed range`, data: rep, origin: 'document', demo: cur.demo }, ...x.records], audit: [{ at: nowIso(), action: 'Lab report confirmed & saved', detail: cur.fileName }, ...x.audit] }))
    toast('Report saved – see comparison below')
  }
  const statusChip = (r: LabRow) => r.status === 'in' ? <span className="chip bg-emerald-100 text-emerald-800">Inside printed range</span> : r.status === 'high' ? <span className="chip bg-red-100 text-red-800">Above printed range ▲</span> : r.status === 'low' ? <span className="chip bg-red-100 text-red-800">Below printed range ▼</span> : <span className="chip bg-slate-100 text-slate-700">No printed range – can’t compare</span>
  // comparison
  const tests = Array.from(new Set(s.reports.flatMap((r) => r.rows.map((x) => x.test))))
  const [cmp, setCmp] = useState('')
  const sel = cmp || tests.find((t) => s.reports.filter((r) => r.rows.some((x) => x.test === t)).length > 1) || tests[0]
  const series = [...s.reports].sort((a, b) => a.date.localeCompare(b.date)).map((r) => ({ r, row: r.rows.find((x) => x.test === sel) })).filter((x) => x.row && x.row.value !== null)
  const lastRow = series[series.length - 1]?.row

  return (
    <div>
      <PageHead k="reports" icon={<FlaskConical />} sub="Report Analysis Agent · uses only your report’s printed ranges" />
      <div className="grid grid-cols-3 gap-3">
        <label className="card flex cursor-pointer flex-col items-center gap-2 !p-4 text-center font-bold"><FileText className="text-med" size={30} />PDF report<input type="file" accept="application/pdf" className="hidden" data-testid="rep-pdf" onChange={(e) => onFile(e.target.files?.[0])} /></label>
        <label className="card flex cursor-pointer flex-col items-center gap-2 !p-4 text-center font-bold"><ImagePlus className="text-med" size={30} />Photo / image<input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} /></label>
        <button className="card flex flex-col items-center gap-2 !p-4 text-center font-bold ring-2 ring-amber-300" data-testid="rep-demo" onClick={() => fromImage('./demo/sample-lab-report.png', { demo: true, fileName: 'sample-lab-report.png (DEMO)' })}><ScanLine className="text-amber-600" size={30} />Sample report<DemoBadge /></button>
      </div>
      <p className="mt-2 text-xs muted">Also try the text PDF sample: <a className="underline" href="./demo/sample-lab-report.pdf" download>download DEMO PDF</a>, then upload it.</p>
      {busy && <p className="mt-3 font-semibold text-med" data-testid="rep-busy">{busy}</p>}
      {err && <div className="mt-3"><Notice tone="danger">{err}</Notice></div>}

      {cur && (
        <div className="card mt-4" data-testid="rep-result">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <b className="mr-auto text-lg">{cur.lab} · {cur.date || 'date not read'}</b>{cur.demo && <DemoBadge text="DEMO – SYNTHETIC REPORT" />}{/Simulated/.test(cur.engine) && <SimBadge text="SIMULATED OCR" />}
            <div className="flex rounded-xl bg-slate-100 p-1 text-sm font-semibold">{(['ta', 'en', 'hi'] as const).map((l) => <button key={l} onClick={() => setLang(l)} className={`rounded-lg px-3 py-1 ${lang === l ? 'bg-white shadow' : ''}`}>{({ ta: 'தமிழ்', en: 'English', hi: 'हिन्दी' })[l]}</button>)}</div>
          </div>
          {cur.injected && <div className="mb-3"><Notice tone="warn">Text in this document that looked like instructions to the AI was ignored. Documents are treated as data only.</Notice></div>}
          <Notice tone="info">Values below are <b>extracted from your document</b> ({cur.engine}). Ranges are exactly as printed by the lab – no generic ranges are used. Age, sex or pregnancy are not applied unless the lab printed specific ranges. Please check values against the original.</Notice>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm" data-testid="rep-table">
              <thead className="bg-emerald-50 text-left"><tr><th className="p-2">Test</th><th className="p-2">Value</th><th className="p-2">Unit</th><th className="p-2">Printed reference range</th><th className="p-2">Inside / outside</th><th className="p-2">Simple explanation</th></tr></thead>
              <tbody>{cur.rows.map((r, i) => { const inf = labInfo(r.test); return (
                <tr key={i} className={`border-t align-top ${r.status === 'high' || r.status === 'low' ? 'bg-red-50/60' : ''}`}>
                  <td className="p-2 font-bold">{r.test}</td><td className="p-2 text-base font-extrabold">{r.raw}</td><td className="p-2">{r.unit}</td><td className="p-2">{r.range}</td><td className="p-2">{statusChip(r)}</td>
                  <td className={`p-2 ${lang === 'ta' ? 'ta' : ''}`}>{inf[lang]}</td>
                </tr>) })}</tbody>
            </table>
          </div>
          <div className="mt-4 rounded-2xl bg-sky-50 p-3">
            <b className="flex items-center gap-2"><MessageCircleQuestion size={18} />Questions to discuss with your doctor · மருத்துவரிடம் கேட்க வேண்டியவை</b>
            <ul className="ml-5 mt-1 list-disc text-sm">{Array.from(new Set(cur.rows.filter((r) => r.status !== 'in').flatMap((r) => labInfo(r.test).q))).concat(['Are any of these results a concern together with my health history?', 'When should I repeat these tests?']).map((q) => <li key={q}>{q}</li>)}</ul>
          </div>
          <WhyPanel why={{ provided: [`Uploaded file: ${cur.fileName}`], extracted: cur.rows.map((r) => `${r.test}: ${r.raw} ${r.unit} (printed range ${r.range})`), meaning: `${cur.rows.filter((r) => r.status === 'high' || r.status === 'low').length} value(s) are outside the range printed by the lab. Being outside a range is not a diagnosis – it is something to discuss with your doctor.`, uncertain: ['OCR may misread numbers – compare with the original', ...cur.rows.filter((r) => r.status === 'unknown').map((r) => `${r.test}: no printed range`)], whyConsult: 'Only a doctor can interpret results together with your symptoms, history and examination.', sources: [SRC.ICMR, SRC.WHO, SRC.NHS] }} />
          <label className="mt-3 flex items-center gap-2 font-semibold"><input type="checkbox" className="h-5 w-5 accent-emerald-600" checked={ok} onChange={(e) => setOk(e.target.checked)} data-testid="rep-confirm" />I compared the values with my original report</label>
          <button className="btn-primary mt-2" disabled={!ok} onClick={save} data-testid="rep-save"><Save size={18} />Save to health records</button>
        </div>
      )}

      <div className="card mt-6">
        <h2 className="flex items-center gap-2 text-lg font-extrabold"><TrendingUp />Compare previous reports · முந்தைய அறிக்கைகள்</h2>
        {tests.length === 0 ? <p className="mt-2 text-sm muted">Saved reports will appear here.</p> : <>
          <select className="input mt-3 !w-auto" value={sel} onChange={(e) => setCmp(e.target.value)} data-testid="cmp-test">{tests.map((t) => <option key={t}>{t}</option>)}</select>
          {series.length > 0 && <div className="mt-3"><LineChart points={series.map((x) => ({ label: fmtDate(x.r.date) + (x.r.demo ? '*' : ''), value: x.row!.value! }))} low={lastRow?.low} high={lastRow?.high} unit={lastRow?.unit} /></div>}
          <p className="text-xs muted">Shows how values changed over time against the latest report’s printed range. Changes do not imply a diagnosis. * = DEMO synthetic data.</p>
        </>}
      </div>
    </div>
  )
}
