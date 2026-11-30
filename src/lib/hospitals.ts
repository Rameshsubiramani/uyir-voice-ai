// Hospital Discovery Agent: OpenStreetMap Nominatim (geocoding) + Overpass (facilities). No API key needed.
export interface Facility { id: string; name: string; lat: number; lon: number; kind: 'Government' | 'Private' | 'PHC' | 'Clinic' | 'Unknown'; emergency: boolean; phone: string; address: string; speciality: string; dist: number; source: string; demo?: boolean }

export function haversine(a: [number, number], b: [number, number]) {
  const R = 6371, dLat = ((b[0] - a[0]) * Math.PI) / 180, dLon = ((b[1] - a[1]) * Math.PI) / 180
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(x))
}
const tfetch = (url: string, init: RequestInit = {}, ms = 12000) => { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); return fetch(url, { ...init, signal: c.signal }).finally(() => clearTimeout(t)) }
export async function geocode(q: string): Promise<{ lat: number; lon: number; label: string } | null> {
  try {
    const r = await tfetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' } }, 8000)
    if (r.ok) { const j = await r.json(); if (j[0]) return { lat: +j[0].lat, lon: +j[0].lon, label: j[0].display_name } }
  } catch { /* fall through to Photon */ }
  const r = await tfetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q + ' India')}&limit=1`, {}, 10000)
  if (!r.ok) throw new Error('geocode failed')
  const f = (await r.json()).features?.[0]; if (!f) return null
  const pr = f.properties || {}
  return { lat: f.geometry.coordinates[1], lon: f.geometry.coordinates[0], label: [pr.name, pr.city || pr.county, pr.state].filter(Boolean).join(', ') }
}
type Tags = Record<string, string>
function toFacility(id: string, t: Tags, la: number, lo: number, origin: [number, number], source: string): Facility {
  const name = t.name || t['name:en'] || t['name:ta'] || ''
  const op = (t['operator:type'] || t.operator || '').toLowerCase()
  const isPhc = /primary health|\bphc\b|ஆரம்ப சுகாதார|uphc|health sub.?cent|hwc|arogya/i.test(name)
  const gov = /government|govt|public/.test(op) || /government|govt|\bgh\b|district headquarters|esi|esic|அரசு/i.test(name) || isPhc
  const kind: Facility['kind'] = isPhc ? 'PHC' : gov ? 'Government' : /private/.test(op) ? 'Private' : t.amenity === 'hospital' ? 'Unknown' : t.amenity === 'clinic' || t.amenity === 'doctors' ? 'Clinic' : 'Unknown'
  const addr = [t['addr:housenumber'], t['addr:street'], t['addr:city'] || t['addr:district'], t['addr:postcode']].filter(Boolean).join(', ')
  return { id, name, lat: la, lon: lo, kind, emergency: t.emergency === 'yes', phone: t.phone || t['contact:phone'] || '', address: addr, speciality: t['healthcare:speciality'] || '', dist: haversine(origin, [la, lo]), source }
}
async function viaPhoton(lat: number, lon: number, radiusKm: number): Promise<Facility[]> {
  const d = radiusKm / 111, dl = d / Math.cos((lat * Math.PI) / 180)
  const bbox = `${lon - dl},${lat - d},${lon + dl},${lat + d}`
  const qs = ['hospital', 'clinic', 'primary health centre', 'doctors', 'medical centre']
  const all = await Promise.all(qs.map((q) => tfetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&bbox=${bbox}&limit=40`, {}, 12000).then((r) => r.ok ? r.json() : { features: [] }).catch(() => ({ features: [] }))))
  const out: Facility[] = []
  for (const j of all) for (const f of j.features || []) {
    const p = f.properties || {}
    if (!['amenity', 'healthcare'].includes(p.osm_key) || !/hospital|clinic|doctors|centre|health/.test(p.osm_value || '')) continue
    const [lo, la] = f.geometry.coordinates
    out.push(toFacility(`${p.osm_type}/${p.osm_id}`, { name: p.name, amenity: p.osm_value, 'addr:street': p.street, 'addr:city': p.city || p.district, 'addr:postcode': p.postcode, ...(p.extra || {}) }, la, lo, [lat, lon], 'OpenStreetMap contributors (via Photon)'))
  }
  if (!all.some((j) => j.features)) throw new Error('photon failed')
  return out
}
export async function nearby(lat: number, lon: number, radiusKm = 10): Promise<Facility[]> {
  const rad = radiusKm * 1000
  const q = `[out:json][timeout:20];(nwr["amenity"~"hospital|clinic|doctors"](around:${rad},${lat},${lon});nwr["healthcare"~"hospital|clinic|centre|doctor"](around:${rad},${lat},${lon}););out center tags 80;`
  const endpoints = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter']
  let list: Facility[] | null = null
  for (const ep of endpoints) {
    try {
      const r = await tfetch(ep, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }, 12000)
      if (!r.ok) continue
      const j = (await r.json()) as { elements: { id: number; type: string; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Tags }[] }
      list = j.elements.map((e) => toFacility(`${e.type}/${e.id}`, e.tags || {}, e.lat ?? e.center?.lat ?? 0, e.lon ?? e.center?.lon ?? 0, [lat, lon], 'OpenStreetMap contributors (Overpass)'))
      break
    } catch { /* try next */ }
  }
  if (!list) list = await viaPhoton(lat, lon, radiusKm)
  const seen = new Set<string>()
  return list.filter((f) => f.name && !seen.has(f.name) && seen.add(f.name)).sort((a, b) => a.dist - b.dist)
}
// Fallback list – clearly synthetic names, used only if OpenStreetMap services are unreachable.
export function demoFacilities(lat = 11.006, lon = 77.562): Facility[] {
  const mk = (i: number, name: string, kind: Facility['kind'], emergency: boolean, spec: string, dlat: number, dlon: number): Facility => ({ id: `demo-${i}`, name, lat: lat + dlat, lon: lon + dlon, kind, emergency, phone: '', address: 'DEMO address – verify before visiting', speciality: spec, dist: haversine([lat, lon], [lat + dlat, lon + dlon]), source: 'DEMO data (simulated)', demo: true })
  return [
    mk(1, 'Demo Government Hospital (sample)', 'Government', true, 'general;emergency;maternity', 0.004, 0.003),
    mk(2, 'Demo Primary Health Centre (sample)', 'PHC', false, 'general;vaccination', -0.012, 0.009),
    mk(3, 'Demo Multispeciality Hospital (sample)', 'Private', true, 'cardiology;orthopaedics;emergency', 0.02, -0.01),
    mk(4, 'Demo Family Clinic (sample)', 'Clinic', false, 'general', 0.006, -0.015),
    mk(5, 'Demo Mother & Child Hospital (sample)', 'Private', false, 'gynaecology;paediatrics', -0.03, -0.02),
  ].sort((a, b) => a.dist - b.dist)
}
export const gmapsDir = (f: { lat: number; lon: number }) => `https://www.google.com/maps/dir/?api=1&destination=${f.lat},${f.lon}`
export const osmLink = (f: { lat: number; lon: number }) => `https://www.openstreetmap.org/?mlat=${f.lat}&mlon=${f.lon}#map=17/${f.lat}/${f.lon}`
