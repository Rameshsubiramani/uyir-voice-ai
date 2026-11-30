import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Building2, LocateFixed, Search, Navigation, Phone, CalendarPlus, Map } from 'lucide-react'
import { demoFacilities, geocode, gmapsDir, nearby, osmLink, type Facility } from '../lib/hospitals'
import { useStore } from '../lib/store'
import { DemoBadge, Notice, PageHead } from '../components/ui'

const FILTERS = ['All', 'Government', 'Private', 'PHC', 'Clinic', 'Emergency'] as const
const SPECS = ['Any speciality', 'cardiology', 'paediatrics', 'gynaecology', 'orthopaedics', 'ophthalmology', 'dental', 'general']
export let selectedFacility: Facility | null = null

export default function HospitalsPage() {
  const { s, log } = useStore(); const nav = useNavigate(); const [p] = useSearchParams()
  const [q, setQ] = useState(s.profile.pin || s.profile.district || '')
  const [list, setList] = useState<Facility[]>([]); const [busy, setBusy] = useState(''); const [err, setErr] = useState(''); const [demo, setDemo] = useState(false)
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>(p.get('type') === 'emergency' ? 'Emergency' : 'All'); const [spec, setSpec] = useState(SPECS[0]); const [where, setWhere] = useState('')
  const load = async (lat: number, lon: number, label: string) => {
    setBusy('Searching OpenStreetMap for nearby facilities…'); setErr(''); setWhere(label)
    try { const r = await nearby(lat, lon, 12); setList(r); setDemo(false); if (!r.length) setErr('No facilities found in OpenStreetMap within 12 km. Showing nothing – try a larger town or PIN.') }
    catch { setList(demoFacilities(lat, lon)); setDemo(true); setErr('Map service unreachable – showing a clearly labelled DEMO list.') }
    setBusy('')
  }
  const gps = () => {
    if (!navigator.geolocation) return setErr('Location is not available on this device. Search by city or PIN instead.')
    setBusy('Asking for location permission…')
    navigator.geolocation.getCurrentPosition((pos) => { log('Location used for hospital search', 'GPS (with permission)'); load(pos.coords.latitude, pos.coords.longitude, 'your current location') }, () => { setBusy(''); setErr('Location permission denied. Search by city, district or PIN code instead.') }, { timeout: 12000 })
  }
  const search = async () => {
    if (!q.trim()) return
    setBusy('Finding the place…'); setErr('')
    try { const g = await geocode(q.trim()); if (!g) { setBusy(''); return setErr('Place not found. Try a district name or 6-digit PIN.') } load(g.lat, g.lon, g.label) }
    catch { setList(demoFacilities()); setDemo(true); setBusy(''); setErr('Map service unreachable – showing a clearly labelled DEMO list.') }
  }
  const shown = list.filter((f) => filter === 'All' || (filter === 'Emergency' ? f.emergency || /hospital/i.test(f.name) && f.kind !== 'Clinic' : f.kind === filter)).filter((f) => spec === SPECS[0] || f.speciality.includes(spec))
  return (
    <div>
      <PageHead k="hospitals" icon={<Building2 />} sub="Hospital Discovery Agent · OpenStreetMap" />
      {filter === 'Emergency' && <div className="mb-3"><Notice tone="danger">In an emergency call <a href="tel:112" className="font-extrabold underline">112</a> or <a href="tel:108" className="font-extrabold underline">108</a> first. Emergency departments shown are based on map data – call ahead if you can.</Notice></div>}
      <div className="card flex flex-wrap gap-2">
        <button className="btn-primary" onClick={gps} data-testid="hosp-gps"><LocateFixed size={18} />Use my location</button>
        <div className="flex min-w-64 flex-1 gap-2"><input className="input" placeholder="City, district or PIN · ஊர் / PIN" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && search()} data-testid="hosp-q" /><button className="btn-blue" onClick={search} data-testid="hosp-search"><Search size={18} /></button></div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">{FILTERS.map((f) => <button key={f} className={`chip py-2 text-sm ${filter === f ? 'bg-brand text-white' : 'bg-white ring-1 ring-emerald-200'}`} onClick={() => setFilter(f)}>{f === 'PHC' ? 'Primary Health Centres' : f}</button>)}
        <select className="input !min-h-9 !w-auto !py-1 text-sm" value={spec} onChange={(e) => setSpec(e.target.value)}>{SPECS.map((x) => <option key={x}>{x}</option>)}</select></div>
      {busy && <p className="mt-3 font-semibold text-med" data-testid="hosp-busy">{busy}</p>}
      {err && <div className="mt-3"><Notice tone={demo ? 'warn' : 'info'}>{err}</Notice></div>}
      {where && !busy && <p className="mt-3 text-sm muted">Near: {where} · {shown.length} result(s) · Data: {demo ? 'DEMO (simulated)' : `© ${list[0]?.source || 'OpenStreetMap contributors'} – community data; services and phone numbers may be outdated, verify before visiting`}</p>}
      <div className="mt-3 grid gap-3 md:grid-cols-2" data-testid="hosp-list">
        {shown.slice(0, 40).map((f) => (
          <div key={f.id} className="card !p-4" data-testid="hosp-item">
            <div className="flex flex-wrap items-center gap-1.5"><b className="text-lg leading-tight">{f.name}</b>{f.demo && <DemoBadge />}</div>
            <div className="mt-1 flex flex-wrap gap-1.5 text-xs"><span className="chip bg-sky-100 text-sky-800">{f.kind === 'PHC' ? 'Primary Health Centre' : f.kind === 'Unknown' ? 'Hospital (ownership not in map data)' : f.kind}</span>{f.emergency && <span className="chip bg-red-100 text-red-800">Emergency (per map data)</span>}<span className="chip bg-slate-100 text-slate-700">{f.dist.toFixed(1)} km</span>{f.speciality && <span className="chip bg-violet-100 text-violet-800">{f.speciality.split(';').slice(0, 3).join(', ')}</span>}</div>
            {f.address && <p className="mt-1 text-sm muted">{f.address}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <a className="btn-blue btn-sm" href={gmapsDir(f)} target="_blank" rel="noreferrer"><Navigation size={16} />Directions</a>
              <a className="btn-ghost btn-sm" href={osmLink(f)} target="_blank" rel="noreferrer"><Map size={16} />Map</a>
              {f.phone && <a className="btn-ghost btn-sm" href={`tel:${f.phone.split(/[;,]/)[0]}`}><Phone size={16} />Call</a>}
              <button className="btn-primary btn-sm" onClick={() => { selectedFacility = f; nav('/appointment') }}><CalendarPlus size={16} />Request appointment</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
