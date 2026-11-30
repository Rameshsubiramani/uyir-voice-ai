import { useState } from 'react'
import { HeartPulse, Droplets, Footprints, Moon, CalendarCheck, Target, Plus, Minus, Trash2, BellRing } from 'lucide-react'
import { useStore } from '../lib/store'
import { daysAgo, fmtDate, nowIso, todayKey, uid } from '../lib/util'
import { notify, askPermission } from '../lib/notify'
import { Notice, PageHead, toast } from '../components/ui'
import LineChart from '../components/Chart'

export default function PreventivePage() {
  const { s, update } = useStore(); const p = s.preventive; const day = todayKey()
  const [goal, setGoal] = useState(''); const [ck, setCk] = useState({ title: '', due: '' })
  const setP = (fn: (x: typeof p) => typeof p) => update((x) => ({ ...x, preventive: fn(x.preventive) }))
  const week = Array.from({ length: 7 }, (_, i) => todayKey(daysAgo(6 - i)))
  const water = p.water[day] || 0, act = p.activity[day] || 0, sleep = p.sleep[day] || 0
  return (
    <div>
      <PageHead k="preventive" icon={<HeartPulse />} sub="Preventive Care Agent · general wellness" />
      <Notice tone="info">General wellness tracking only. No disease-risk scores or predictions are produced – those need clinically validated models. Follow your doctor’s advice if you have fluid or activity restrictions.</Notice>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <div className="card"><div className="flex items-center gap-2 font-extrabold text-sky-700"><Droplets />Water · தண்ணீர்</div>
          <p className="mt-2 text-4xl font-black" data-testid="water-count">{water}<span className="text-lg font-semibold muted"> / {p.waterGoal} glasses</span></p>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-sky-100"><div className="h-full bg-sky-500" style={{ width: `${Math.min(100, (water / p.waterGoal) * 100)}%` }} /></div>
          <div className="mt-3 flex gap-2"><button className="btn-blue flex-1" onClick={() => setP((x) => ({ ...x, water: { ...x.water, [day]: (x.water[day] || 0) + 1 } }))} data-testid="water-plus"><Plus />1 glass</button><button className="btn-ghost" aria-label="Remove a glass" onClick={() => setP((x) => ({ ...x, water: { ...x.water, [day]: Math.max(0, (x.water[day] || 0) - 1) } }))}><Minus /></button></div>
          <button className="btn-ghost btn-sm mt-2 w-full" onClick={async () => { await askPermission(); toast('Hydration reminder set – next one in 1 minute (demo)', 'info'); setTimeout(() => notify('Hydration reminder', 'Time for a glass of water 💧'), 60000) }}><BellRing size={16} />Hydration reminder (demo)</button>
        </div>
        <div className="card"><div className="flex items-center gap-2 font-extrabold text-emerald-700"><Footprints />Activity · உடற்பயிற்சி</div>
          <p className="mt-2 text-4xl font-black">{act}<span className="text-lg font-semibold muted"> min today</span></p>
          <p className="text-sm muted">WHO suggests at least 150 min of moderate activity a week for adults.</p>
          <div className="mt-3 flex flex-wrap gap-2">{[10, 20, 30].map((m) => <button key={m} className="btn-primary btn-sm" onClick={() => setP((x) => ({ ...x, activity: { ...x.activity, [day]: (x.activity[day] || 0) + m } }))}>+{m} min</button>)}</div>
          <p className="mt-2 text-sm font-semibold">This week: {week.reduce((a, d) => a + (p.activity[d] || 0), 0)} / 150 min</p>
        </div>
        <div className="card"><div className="flex items-center gap-2 font-extrabold text-violet-700"><Moon />Sleep · தூக்கம்</div>
          <p className="mt-2 text-4xl font-black">{sleep || '–'}<span className="text-lg font-semibold muted"> hours last night</span></p>
          <input type="range" min={0} max={12} step={0.5} value={sleep} className="mt-3 w-full" onChange={(e) => setP((x) => ({ ...x, sleep: { ...x.sleep, [day]: +e.target.value } }))} aria-label="Sleep hours" />
          <p className="text-sm muted">Self-reported. Connect a wearable to sync sleep (simulated in this prototype).</p>
        </div>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="card"><b>Water – last 7 days</b><LineChart points={week.map((d) => ({ label: d.slice(8), value: p.water[d] || 0 }))} color="#0284c7" height={140} /></div>
        <div className="card"><b>Activity minutes – last 7 days</b><LineChart points={week.map((d) => ({ label: d.slice(8), value: p.activity[d] || 0 }))} color="#0f9d58" height={140} /></div>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="card"><b className="flex items-center gap-2"><CalendarCheck />Routine check-ups & follow-ups</b>
          <div className="mt-2 space-y-2">{p.checkups.map((c) => <div key={c.id} className="flex items-center gap-2 rounded-xl bg-slate-50 p-2"><input type="checkbox" className="h-5 w-5 accent-emerald-600" checked={c.done} onChange={() => setP((x) => ({ ...x, checkups: x.checkups.map((y) => y.id === c.id ? { ...y, done: !y.done } : y) }))} /><span className={`flex-1 ${c.done ? 'line-through muted' : ''}`}>{c.title} · due {fmtDate(c.due)}</span><button aria-label="Delete" className="text-slate-400" onClick={() => setP((x) => ({ ...x, checkups: x.checkups.filter((y) => y.id !== c.id) }))}><Trash2 size={16} /></button></div>)}</div>
          <div className="mt-2 flex gap-2"><input className="input" placeholder="e.g. Sugar test" value={ck.title} onChange={(e) => setCk({ ...ck, title: e.target.value })} /><input type="date" className="input !w-44" value={ck.due} onChange={(e) => setCk({ ...ck, due: e.target.value })} /><button className="btn-primary" onClick={() => { if (!ck.title || !ck.due) return; setP((x) => ({ ...x, checkups: [...x.checkups, { id: uid(), ...ck, done: false }] })); setCk({ title: '', due: '' }) }}><Plus /></button></div>
        </div>
        <div className="card"><b className="flex items-center gap-2"><Target />My health goals</b>
          <div className="mt-2 space-y-2">{p.goals.map((g) => <div key={g.id} className="flex items-center gap-2 rounded-xl bg-slate-50 p-2"><input type="checkbox" className="h-5 w-5 accent-emerald-600" checked={g.done} onChange={() => setP((x) => ({ ...x, goals: x.goals.map((y) => y.id === g.id ? { ...y, done: !y.done } : y) }))} /><span className={`flex-1 ${g.done ? 'line-through muted' : ''}`}>{g.text}</span><button aria-label="Delete" className="text-slate-400" onClick={() => setP((x) => ({ ...x, goals: x.goals.filter((y) => y.id !== g.id) }))}><Trash2 size={16} /></button></div>)}</div>
          <div className="mt-2 flex gap-2"><input className="input" placeholder="Add a goal" value={goal} onChange={(e) => setGoal(e.target.value)} /><button className="btn-primary" onClick={() => { if (!goal.trim()) return; setP((x) => ({ ...x, goals: [...x.goals, { id: uid(), text: goal.trim(), done: false }] })); setGoal(''); update((x) => ({ ...x, audit: [{ at: nowIso(), action: 'Health goal added', detail: '' }, ...x.audit] })) }}><Plus /></button></div>
        </div>
      </div>
    </div>
  )
}
