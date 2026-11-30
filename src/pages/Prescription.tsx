import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Camera, FileScan, FileText, ImagePlus, RotateCcw, RotateCw, ScanLine, CheckCircle2, AlertTriangle, Trash2 } from 'lucide-react'
import { useStore } from '../lib/store'
import { injectionCheck, ocrImage, pdfToTextOrImage, preprocess } from '../lib/docs'
import { parsePrescription, suggestedTimes, type RxMed, type RxParse } from '../lib/parsers'
import { nowIso, uid } from '../lib/util'
import { DemoBadge, Notice, PageHead, SimBadge, toast } from '../components/ui'

const MAX = 10 * 1024 * 1024
let rxImage = '' // original image kept in memory only (not persisted) for side-by-side review
let rxMeta = { demo: false, engine: '', fileName: '' }

// Pre-extracted result for the DEMO sample, used only if the OCR engine cannot load (e.g. offline).
const SIMULATED_DEMO_LINES = [
  { text: 'Dr. A. Kumar, MBBS', confidence: 95 }, { text: 'Date: 24/11/2026 Patient: Demo Patient, 54 Y / M', confidence: 93 },
  { text: '1. Tab. Medicine A 500 mg - 1 tablet - 1-0-0 - after food - 30 days', confidence: 91 },
  { text: '2. Tab. Medicine B 10 mg - 1 tablet - 0-0-1 - before food - 30 days', confidence: 90 },
  { text: '3. Syp. Medicine C 5 ml - three times a day - 5 days', confidence: 88 },
  { text: '4. Cap. Medicine D 2? mg - 1-0-1 - ...', confidence: 41 },
]

export default function PrescriptionPage() {
  const { patch, log } = useStore(); const nav = useNavigate(); const [params] = useSearchParams()
  const [img, setImg] = useState(''); const [isDemo, setIsDemo] = useState(false); const [fileName, setFileName] = useState('')
  const [rot, setRot] = useState(0); const [zoom, setZoom] = useState(1); const [crop, setCrop] = useState({ t: 0, r: 0, b: 0, l: 0 })
  const [prog, setProg] = useState<{ p: number; s: string } | null>(null); const [err, setErr] = useState(''); const [tamil, setTamil] = useState(false)
  const imgRef = useRef<HTMLImageElement>(null)

  const loadFile = async (f?: File | null) => {
    setErr(''); if (!f) return
    if (f.size > MAX) return setErr('File is larger than 10 MB. Please use a smaller photo.')
    if (!/^image\/(png|jpe?g|webp|heic|heif)$|^application\/pdf$/.test(f.type)) return setErr('Only JPG, PNG, WEBP images or PDF files are accepted.')
    setIsDemo(false); setFileName(f.name); setRot(0); setCrop({ t: 0, r: 0, b: 0, l: 0 })
    if (f.type === 'application/pdf') {
      try { setProg({ p: 0.2, s: 'Reading PDF…' }); const r = await pdfToTextOrImage(f); setProg(null); if (r.image) setImg(r.image) } catch { setProg(null); setErr('Could not read this PDF.') }
      return
    }
    const rd = new FileReader(); rd.onload = () => setImg(String(rd.result)); rd.readAsDataURL(f)
  }
  const loadDemo = () => { setImg('./demo/sample-prescription.png'); setIsDemo(true); setFileName('sample-prescription.png (DEMO)'); setRot(0); setErr('') }

  const finish = (parse: RxParse, engine: string, previewSrc: string) => {
    rxImage = previewSrc; rxMeta = { demo: isDemo, engine, fileName }
    patch({ pendingRx: { ...parse, engine, demo: isDemo, fileName, at: nowIso() } })
    log('Prescription OCR completed (awaiting confirmation)', `${parse.meds.length} medicine line(s) · ${engine}`)
    nav('/prescription/confirm')
  }
  const runOcr = async () => {
    if (!imgRef.current) return
    setErr('')
    const canvas = preprocess(imgRef.current, rot, crop)
    const preview = (() => { const c = document.createElement('canvas'); const s = Math.min(1, 1000 / canvas.width); c.width = canvas.width * s; c.height = canvas.height * s; c.getContext('2d')!.drawImage(canvas, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.8) })()
    try {
      setProg({ p: 0, s: 'Loading OCR engine…' })
      const r = await ocrImage(canvas, tamil ? 'eng+tam' : 'eng', (p, s) => setProg({ p, s }))
      setProg(null)
      const parse = parsePrescription(r.lines)
      parse.ignoredInstructions = injectionCheck(r.text)
      if (!parse.meds.length) { setErr('No medicine lines could be read. Try cropping to the medicines, rotating, or a clearer photo. You can also add medicines manually in Reminders.'); return }
      finish(parse, r.engine, preview)
    } catch {
      setProg(null)
      if (isDemo) { toast('OCR engine unavailable – using the SIMULATED pre-extracted result for the demo sample', 'warn'); finish(parsePrescription(SIMULATED_DEMO_LINES), 'Simulated OCR (engine unavailable)', preview) }
      else setErr('The OCR engine could not load (it needs internet the first time). Please try again when online.')
    }
  }
  useEffect(() => { if (params.get('demo')) loadDemo() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [autoRan, setAutoRan] = useState(false)

  return (
    <div className="mx-auto max-w-4xl">
      <PageHead k="scanRx" icon={<FileScan />} sub="Prescription Agent · OCR + human confirmation" />
      <Notice tone="info">Nothing is saved and no reminder is created until you check every medicine on the next screen. Unclear fields are marked <b>Needs confirmation</b> – the app never guesses doses or schedules.</Notice>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <label className="card flex cursor-pointer flex-col items-center gap-2 !p-4 text-center font-bold"><Camera className="text-brand" size={30} />Camera<input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => loadFile(e.target.files?.[0])} /></label>
        <label className="card flex cursor-pointer flex-col items-center gap-2 !p-4 text-center font-bold"><ImagePlus className="text-brand" size={30} />Gallery<input type="file" accept="image/*" className="hidden" data-testid="rx-file" onChange={(e) => loadFile(e.target.files?.[0])} /></label>
        <label className="card flex cursor-pointer flex-col items-center gap-2 !p-4 text-center font-bold"><FileText className="text-brand" size={30} />PDF<input type="file" accept="application/pdf" className="hidden" onChange={(e) => loadFile(e.target.files?.[0])} /></label>
        <button className="card flex flex-col items-center gap-2 !p-4 text-center font-bold ring-2 ring-amber-300" onClick={loadDemo} data-testid="rx-demo"><ScanLine className="text-amber-600" size={30} />Sample prescription<DemoBadge /></button>
      </div>
      {err && <div className="mt-3"><Notice tone="danger">{err}</Notice></div>}
      {img && (
        <div className="card mt-4">
          <div className="mb-3 flex flex-wrap items-center gap-2"><b className="mr-auto">{fileName}</b>{isDemo && <DemoBadge text="DEMO – SYNTHETIC PRESCRIPTION" />}</div>
          <div className="relative max-h-[60vh] overflow-auto rounded-2xl bg-slate-100 p-2">
            <div style={{ clipPath: `inset(${crop.t}% ${crop.r}% ${crop.b}% ${crop.l}%)`, transform: `rotate(${rot}deg) scale(${zoom})`, transformOrigin: 'center top', transition: 'transform .2s' }}>
              <img ref={imgRef} src={img} alt="Uploaded prescription" className="mx-auto w-full max-w-2xl" crossOrigin="anonymous" onLoad={() => { if (params.get('demo') && !autoRan && isDemo) { setAutoRan(true); setTimeout(runOcr, 300) } }} />
            </div>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="flex flex-wrap items-center gap-2"><button className="btn-ghost btn-sm" onClick={() => setRot(rot - 90)}><RotateCcw size={16} />Rotate</button><button className="btn-ghost btn-sm" onClick={() => setRot(rot + 90)}><RotateCw size={16} />Rotate</button>
              <label className="flex items-center gap-2 text-sm font-semibold">Zoom<input type="range" min={1} max={3} step={0.1} value={zoom} onChange={(e) => setZoom(+e.target.value)} /></label></div>
            <div className="grid grid-cols-2 gap-x-3 text-xs font-semibold">{(['t', 'b', 'l', 'r'] as const).map((k) => <label key={k} className="flex items-center gap-1">Crop {({ t: 'top', b: 'bottom', l: 'left', r: 'right' })[k]}<input type="range" min={0} max={40} value={crop[k]} onChange={(e) => setCrop({ ...crop, [k]: +e.target.value })} /></label>)}</div>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-emerald-600" checked={tamil} onChange={(e) => setTamil(e.target.checked)} />Also read Tamil text (downloads extra language data)</label>
          <button className="btn-primary mt-3 w-full text-lg" onClick={runOcr} disabled={!!prog} data-testid="rx-read"><ScanLine />Read prescription (OCR) · படிக்கவும்</button>
          {prog && <div className="mt-3"><div className="h-3 overflow-hidden rounded-full bg-emerald-100"><div className="h-full bg-brand transition-all" style={{ width: `${Math.round(prog.p * 100)}%` }} /></div><p className="mt-1 text-sm muted" data-testid="rx-progress">{prog.s} {Math.round(prog.p * 100)}%</p></div>}
        </div>
      )}
    </div>
  )
}

type Pending = RxParse & { engine: string; demo: boolean; fileName: string; at: string }
const FIELDS: { k: keyof Pick<RxMed, 'name' | 'strength' | 'dosage' | 'frequency' | 'timing' | 'duration'>; label: string; required: boolean }[] = [
  { k: 'name', label: 'Medicine name', required: true }, { k: 'strength', label: 'Strength (mg/ml)', required: false }, { k: 'dosage', label: 'Dosage (as written)', required: true },
  { k: 'frequency', label: 'Frequency (as written)', required: true }, { k: 'timing', label: 'Before/after food', required: false }, { k: 'duration', label: 'Duration', required: false },
]
export function PrescriptionConfirm() {
  const { s, update } = useStore(); const nav = useNavigate()
  const pending = s.pendingRx as Pending | null
  const [meds, setMeds] = useState<RxMed[]>(pending?.meds || [])
  const [doctor, setDoctor] = useState(pending?.doctor.value || ''); const [date, setDate] = useState(pending?.date.value || '')
  if (!pending) return <div><PageHead k="rxConfirm" /><Notice>No scanned prescription waiting. <button className="underline" onClick={() => nav('/prescription')}>Scan one</button>.</Notice></div>
  const setField = (i: number, k: string, v: string) => setMeds(meds.map((m, j) => j === i ? { ...m, [k]: { value: v, needs: false }, confirmed: false } : m))
  const canConfirm = (m: RxMed) => FIELDS.filter((f) => f.required).every((f) => m[f.k].value.trim()) && !!m.time
  const save = () => {
    const ok = meds.filter((m) => m.confirmed)
    if (!ok.length) return toast('Confirm at least one medicine first', 'warn')
    update((x) => {
      const rems = ok.flatMap((m) => {
        const times = [m.time, ...suggestedTimes(m.frequency.value).slice(1)].filter(Boolean) // first time chosen by user; others follow the written frequency
        return Array.from(new Set(times)).map((t) => ({ id: uid(), name: `${m.name.value}${m.strength.value ? ' ' + m.strength.value : ''}`, dosage: m.dosage.value, frequency: m.frequency.value, timing: m.timing.value, duration: m.duration.value, time: t, source: 'prescription' as const, createdAt: nowIso(), active: true, demo: pending.demo }))
      })
      return {
        ...x, pendingRx: null, reminders: [...x.reminders, ...rems],
        records: [{ id: uid(), type: 'prescription', title: `Prescription${doctor ? ' – ' + doctor : ''}${pending.demo ? ' (DEMO)' : ''}`, date: nowIso(), summary: ok.map((m) => `${m.name.value} ${m.strength.value} · ${m.dosage.value} · ${m.frequency.value}${m.timing.value ? ' · ' + m.timing.value : ''}${m.duration.value ? ' · ' + m.duration.value : ''}`).join('\n'), data: { doctor, date, meds: ok }, origin: 'document', demo: pending.demo }, ...x.records],
        audit: [{ at: nowIso(), action: 'Prescription confirmed by user', detail: `${ok.length} medicine(s) saved, ${meds.length - ok.length} not confirmed (discarded), ${rems.length} reminder(s)` }, ...x.audit],
      }
    })
    toast(`Saved ${ok.length} confirmed medicine(s) and created reminders`)
    nav('/reminders')
  }
  return (
    <div>
      <PageHead k="rxConfirm" sub="Verify every medicine instruction" >{pending.demo && <DemoBadge />}{/Simulated/.test(pending.engine) && <SimBadge text="SIMULATED OCR" />}</PageHead>
      {pending.ignoredInstructions && <div className="mb-3"><Notice tone="warn">The document contained text that looked like instructions to the AI. It was treated as plain data and ignored.</Notice></div>}
      <Notice tone="warn">Compare each field with the original. Fields marked <b>Needs confirmation</b> were unclear – type them exactly as written, or ask your pharmacist / doctor. Do not guess.</Notice>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="card lg:sticky lg:top-24 lg:self-start">
          <div className="mb-2 flex items-center justify-between"><b>Original · மூலம்</b><span className="text-xs muted">{pending.engine}</span></div>
          {rxImage ? <img src={rxImage} alt="Original prescription" className="w-full rounded-2xl border" data-testid="rx-original" /> : <p className="muted">Original image is kept only in memory and is no longer available. Please rescan to compare.</p>}
        </div>
        <div className="space-y-3">
          <div className="card grid grid-cols-2 gap-3 !p-4">
            <div><label className="label">Doctor (extracted)</label><input className={`input ${!doctor ? '!border-amber-400 bg-amber-50' : ''}`} value={doctor} onChange={(e) => setDoctor(e.target.value)} placeholder="Needs confirmation" /></div>
            <div><label className="label">Date (extracted)</label><input className={`input ${!date ? '!border-amber-400 bg-amber-50' : ''}`} value={date} onChange={(e) => setDate(e.target.value)} placeholder="Needs confirmation" /></div>
          </div>
          {meds.map((m, i) => (
            <div key={m.id} className={`card !p-4 ${m.confirmed ? '!border-emerald-400 ring-2 ring-emerald-200' : m.lowConfidence ? '!border-amber-300' : ''}`} data-testid="rx-med">
              <div className="mb-2 flex items-start justify-between gap-2"><div><b>Medicine {i + 1}</b>{m.lowConfidence && <span className="chip ml-2 bg-amber-100 text-amber-800"><AlertTriangle size={12} />Low OCR confidence</span>}</div><button aria-label="Remove line" className="text-slate-400" onClick={() => setMeds(meds.filter((_, j) => j !== i))}><Trash2 size={18} /></button></div>
              <p className="mb-2 rounded-xl bg-slate-50 p-2 font-mono text-xs text-slate-600">Extracted line: {m.raw}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {FIELDS.map((f) => (
                  <div key={f.k}><label className="label !mb-0.5 !text-xs">{f.label}{f.required && ' *'} {m[f.k].needs && <span className="chip bg-amber-100 !px-2 !py-0 text-[10px] text-amber-800" data-testid="needs-confirmation">Needs confirmation</span>}</label>
                    <input className={`input !min-h-10 !py-2 text-sm ${m[f.k].needs ? '!border-amber-400 bg-amber-50' : ''}`} value={m[f.k].value} placeholder={f.required ? 'Type exactly as written' : 'Not specified'} onChange={(e) => setField(i, f.k, e.target.value)} /></div>
                ))}
                <div><label className="label !mb-0.5 !text-xs">First reminder time *</label><input type="time" className="input !min-h-10 !py-2 text-sm" value={m.time} onChange={(e) => setMeds(meds.map((x, j) => j === i ? { ...x, time: e.target.value, confirmed: false } : x))} /></div>
              </div>
              <label className={`mt-3 flex items-center gap-2 rounded-xl p-2 text-sm font-semibold ${canConfirm(m) ? 'bg-emerald-50' : 'bg-slate-50 text-slate-400'}`}>
                <input type="checkbox" className="h-5 w-5 accent-emerald-600" disabled={!canConfirm(m)} checked={m.confirmed} data-testid="rx-confirm" onChange={(e) => setMeds(meds.map((x, j) => j === i ? { ...x, confirmed: e.target.checked, name: { ...x.name, needs: false }, dosage: { ...x.dosage, needs: false }, frequency: { ...x.frequency, needs: false } } : x))} />
                I checked this against the original prescription / சரிபார்த்தேன்{!canConfirm(m) && ' – fill required fields first'}
              </label>
            </div>
          ))}
          <div className="sticky bottom-24 flex gap-2 rounded-3xl bg-white/95 p-3 shadow-xl lg:bottom-4">
            <button className="btn-primary flex-1" onClick={save} data-testid="rx-save"><CheckCircle2 />Save confirmed ({meds.filter((m) => m.confirmed).length}) & create reminders</button>
            <button className="btn-ghost" onClick={() => { update((x) => ({ ...x, pendingRx: null })); nav('/prescription') }}>Discard</button>
          </div>
          <p className="text-xs muted">Unconfirmed medicines are discarded. {rxMeta.fileName && `Source: ${rxMeta.fileName}.`}</p>
        </div>
      </div>
    </div>
  )
}
