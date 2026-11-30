import { useState } from 'react'
import { Watch, Bluetooth, RefreshCw, Unplug } from 'lucide-react'
import { useStore } from '../lib/store'
import { fmtDateTime, nowIso, uid } from '../lib/util'
import { Notice, PageHead, SimBadge, toast } from '../components/ui'
import LineChart from '../components/Chart'
import type { WearableReading } from '../lib/types'

const SRC = 'Demo Smartwatch (SIMULATED)'
function simulate(): WearableReading[] {
  const now = Date.now(); const out: WearableReading[] = []
  for (let i = 6; i >= 0; i--) {
    const at = new Date(now - i * 3600_000).toISOString()
    out.push({ id: uid(), metric: 'Heart rate', value: String(68 + Math.round(Math.random() * 14)), unit: 'bpm', source: SRC, at, simulated: true })
  }
  out.push({ id: uid(), metric: 'SpO₂', value: String(96 + Math.round(Math.random() * 3)), unit: '%', source: SRC, at: nowIso(), simulated: true })
  out.push({ id: uid(), metric: 'Steps', value: String(3200 + Math.round(Math.random() * 3000)), unit: 'steps today', source: SRC, at: nowIso(), simulated: true })
  out.push({ id: uid(), metric: 'Sleep', value: (6 + Math.random() * 2).toFixed(1), unit: 'hours', source: SRC, at: nowIso(), simulated: true })
  out.push({ id: uid(), metric: 'Active minutes', value: String(18 + Math.round(Math.random() * 25)), unit: 'min', source: SRC, at: nowIso(), simulated: true })
  return out
}

export default function WearablesPage() {
  const { s, update } = useStore()
  const [bp, setBp] = useState({ v: '', device: '' })
  const connected = s.wearables.some((w) => w.simulated)
  const latest = (m: WearableReading['metric']) => [...s.wearables].filter((w) => w.metric === m).sort((a, b) => b.at.localeCompare(a.at))[0]
  const hr = s.wearables.filter((w) => w.metric === 'Heart rate').sort((a, b) => a.at.localeCompare(b.at)).slice(-10)
  return (
    <div>
      <PageHead k="wearables" icon={<Watch />} sub="Optional integration framework"><SimBadge text="SIMULATED DEVICE" /></PageHead>
      <Notice tone="warn">No real device is connected. Real integrations need a native app (Android Health Connect / Apple HealthKit) or a vendor API with your consent. Readings show their source and time. A single consumer-device reading is never a diagnosis.</Notice>
      <div className="mt-4 flex flex-wrap gap-2">
        {!connected ? <button className="btn-primary" onClick={() => { update((x) => ({ ...x, wearables: [...x.wearables, ...simulate()], audit: [{ at: nowIso(), action: 'Simulated wearable connected', detail: SRC }, ...x.audit] })); toast('Simulated device connected') }} data-testid="wear-connect"><Bluetooth />Connect demo smartwatch (simulated)</button>
          : <><button className="btn-blue" onClick={() => update((x) => ({ ...x, wearables: [...x.wearables, ...simulate()] }))}><RefreshCw />Sync again (simulated)</button><button className="btn-ghost" onClick={() => update((x) => ({ ...x, wearables: x.wearables.filter((w) => !w.simulated), audit: [{ at: nowIso(), action: 'Simulated wearable disconnected & data deleted', detail: '' }, ...x.audit] }))}><Unplug />Disconnect & delete</button></>}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-5">
        {(['Heart rate', 'SpO₂', 'Steps', 'Sleep', 'Active minutes', 'Blood pressure'] as const).map((m) => { const r = latest(m); return (
          <div key={m} className="card !p-4"><p className="text-sm font-semibold muted">{m}</p><p className="text-2xl font-black">{r ? r.value : '–'} <span className="text-sm font-semibold muted">{r?.unit}</span></p>{r && <p className="text-[11px] muted">{r.source} · {fmtDateTime(r.at)}</p>}</div>) })}
      </div>
      {hr.length > 1 && <div className="card mt-4"><b>Heart rate trend (simulated)</b><LineChart points={hr.map((h) => ({ label: new Date(h.at).getHours() + 'h', value: +h.value }))} unit="" color="#db2777" height={150} /></div>}
      <div className="card mt-4">
        <b>Add a BP reading from a validated BP monitor</b>
        <div className="mt-2 flex flex-wrap gap-2"><input className="input !w-40" placeholder="e.g. 128/82" value={bp.v} onChange={(e) => setBp({ ...bp, v: e.target.value })} /><input className="input flex-1" placeholder="Device name (validated monitor)" value={bp.device} onChange={(e) => setBp({ ...bp, device: e.target.value })} />
          <button className="btn-primary" onClick={() => { if (!/^\d{2,3}\/\d{2,3}$/.test(bp.v) || !bp.device.trim()) return toast('Enter reading like 128/82 and the device name', 'warn'); update((x) => ({ ...x, wearables: [...x.wearables, { id: uid(), metric: 'Blood pressure', value: bp.v, unit: 'mmHg', source: `${bp.device.trim()} (user-entered)`, at: nowIso(), simulated: false }] })); setBp({ v: '', device: '' }) }}>Save</button></div>
      </div>
    </div>
  )
}
