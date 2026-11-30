import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { AppState, AuditEntry, RecordItem } from './types'
import { decryptStr, encryptStr, initCrypto } from './crypto'
import { daysAgo, nowIso, todayKey, uid } from './util'

const KEY = 'uyir-state-v1'

export const emptyState = (): AppState => ({
  version: 1, lang: null, user: null, loggedIn: false, profileDone: false,
  profile: { name: '', age: '', sex: '', phone: '', district: '', pin: '', bloodGroup: '', conditions: '', allergies: '', emergencyName: '', emergencyPhone: '' },
  reminders: [], doseLogs: [], records: [], conversations: [], activeConvId: null, family: [], appointments: [], reports: [], audit: [],
  preventive: { water: {}, activity: {}, sleep: {}, waterGoal: 8, goals: [], checkups: [] },
  wearables: [], abha: '', pendingRx: null,
  settings: { consentMemory: true, consentVoiceStore: false, consentCloudAI: true, consentCaregiverShare: false, retentionDays: 0, speechRate: 0.95, largeText: false, highContrast: false, autoSpeak: true, ttsEngine: 'auto', autoListen: false, voiceReminders: true },
})

/** Synthetic, clearly labelled demonstration data. */
export function withDemoData(s: AppState): AppState {
  const d = (n: number) => daysAgo(n).toISOString()
  const prevReport = {
    id: 'demo-report-jun', date: '2026-06-12', lab: 'DEMO Diagnostics Lab (synthetic)', origin: 'document' as const, demo: true, fileName: 'demo-previous-report.png',
    rows: [
      { test: 'Haemoglobin', value: 12.6, raw: '12.6', unit: 'g/dL', range: '13.0 - 17.0', low: 13, high: 17, status: 'low' as const },
      { test: 'Fasting Blood Glucose', value: 109, raw: '109', unit: 'mg/dL', range: '70 - 100', low: 70, high: 100, status: 'high' as const },
      { test: 'HbA1c', value: 5.9, raw: '5.9', unit: '%', range: '4.0 - 5.6', low: 4, high: 5.6, status: 'high' as const },
      { test: 'Total Cholesterol', value: 196, raw: '196', unit: 'mg/dL', range: '< 200', low: null, high: 200, status: 'in' as const },
      { test: 'Serum Creatinine', value: 0.9, raw: '0.9', unit: 'mg/dL', range: '0.7 - 1.3', low: 0.7, high: 1.3, status: 'in' as const },
    ],
  }
  const prevReport2 = { ...prevReport, id: 'demo-report-feb', date: '2026-02-08', rows: prevReport.rows.map((r) => ({ ...r, value: r.value! * (r.test === 'HbA1c' ? 0.97 : 0.95), raw: String(+(r.value! * (r.test === 'HbA1c' ? 0.97 : 0.95)).toFixed(1)) })).map((r) => ({ ...r, value: +r.raw, status: (r.high !== null && +r.raw > r.high) ? 'high' as const : (r.low !== null && +r.raw < r.low) ? 'low' as const : 'in' as const })) }
  const recs: RecordItem[] = [
    { id: 'demo-rec-1', type: 'report', title: 'Lab report – DEMO Diagnostics (Jun 2026)', date: '2026-06-12', summary: '5 tests · 3 outside the printed range (synthetic sample)', origin: 'document', demo: true },
    { id: 'demo-rec-2', type: 'appointment', title: 'General medicine follow-up (DEMO)', date: d(20), summary: 'Visited Demo Government Hospital – follow-up advised in 3 months', origin: 'user', demo: true },
    { id: 'demo-rec-3', type: 'followup', title: 'BP check at PHC (DEMO)', date: d(45), summary: 'User-entered note: BP measured at PHC', origin: 'user', demo: true },
  ]
  const fam = [{
    id: 'demo-fam-amma', name: 'Lakshmi (Amma) – DEMO', relation: 'Mother', age: '72', phone: '', caregiver: true,
    consent: { reminders: true, records: false, emergency: true }, demo: true,
    activity: [{ at: d(1), text: 'Morning medicine marked taken (demo)' }, { at: d(3), text: 'Eye check-up follow-up added (demo)' }],
  }]
  const water: Record<string, number> = {}, activity: Record<string, number> = {}, sleep: Record<string, number> = {}
  for (let i = 1; i < 7; i++) { const k = todayKey(daysAgo(i)); water[k] = 5 + (i % 4); activity[k] = 15 + ((i * 7) % 30); sleep[k] = 6 + ((i * 3) % 3) * 0.5 }
  return {
    ...s,
    reports: [...s.reports.filter((r) => !r.demo), prevReport2, prevReport],
    records: [...s.records.filter((r) => !r.demo), ...recs],
    family: [...s.family.filter((f) => !f.demo), ...fam],
    preventive: {
      ...s.preventive, water: { ...water, ...s.preventive.water }, activity: { ...activity, ...s.preventive.activity }, sleep: { ...sleep, ...s.preventive.sleep },
      goals: s.preventive.goals.length ? s.preventive.goals : [{ id: uid(), text: 'Walk 30 minutes, 5 days a week', done: false }, { id: uid(), text: 'Drink 8 glasses of water daily', done: false }],
      checkups: s.preventive.checkups.length ? s.preventive.checkups : [{ id: uid(), title: 'BP check (routine)', due: todayKey(daysAgo(-14)), done: false }, { id: uid(), title: 'Eye check-up', due: todayKey(daysAgo(-60)), done: false }],
    },
    audit: [{ at: nowIso(), action: 'Demo data loaded', detail: 'Synthetic, clearly labelled sample data added' }, ...s.audit],
  }
}

function applyRetention(s: AppState): AppState {
  const days = s.settings.retentionDays
  if (!days) return s
  const cutoff = Date.now() - days * 864e5
  const keep = (iso: string) => new Date(iso).getTime() >= cutoff
  return { ...s, conversations: s.conversations.filter((c) => keep(c.startedAt)), doseLogs: s.doseLogs.filter((l) => keep(l.at)), audit: s.audit.filter((a) => keep(a.at)) }
}

interface Ctx { s: AppState; get: () => AppState; update: (fn: (s: AppState) => AppState) => void; patch: (p: Partial<AppState>) => void; log: (action: string, detail?: string) => void; reset: () => void }
const StoreCtx = createContext<Ctx>(null as unknown as Ctx)

export async function loadState(): Promise<AppState> {
  await initCrypto()
  const raw = localStorage.getItem(KEY)
  if (!raw) return emptyState()
  const plain = await decryptStr(raw)
  if (!plain) return emptyState()
  try { const base = emptyState(); const p = JSON.parse(plain); return applyRetention({ ...base, ...p, settings: { ...base.settings, ...p.settings }, profile: { ...base.profile, ...p.profile }, preventive: { ...base.preventive, ...p.preventive } }) } catch { return emptyState() }
}

export function StoreProvider({ initial, children }: { initial: AppState; children: ReactNode }) {
  const [s, setS] = useState<AppState>(initial)
  const ref = useRef<AppState>(initial)
  const t = useRef<number | undefined>(undefined)
  useEffect(() => {
    window.clearTimeout(t.current)
    t.current = window.setTimeout(async () => {
      const toSave = s.settings.consentMemory ? s : { ...s, conversations: s.settings.consentMemory ? s.conversations : [] }
      localStorage.setItem(KEY, await encryptStr(JSON.stringify(toSave)))
    }, 250)
  }, [s])
  useEffect(() => {
    document.documentElement.lang = s.lang || 'en'
    document.documentElement.classList.toggle('large-text', s.settings.largeText)
    document.documentElement.classList.toggle('hc', s.settings.highContrast)
  }, [s.lang, s.settings.largeText, s.settings.highContrast])
  // Synchronous latest-state ref so multi-step agent flows always see fresh state.
  const update = useCallback((fn: (s: AppState) => AppState) => { const next = fn(ref.current); ref.current = next; setS(next) }, [])
  const get = useCallback(() => ref.current, [])
  const patch = useCallback((p: Partial<AppState>) => update((x) => ({ ...x, ...p })), [update])
  const log = useCallback((action: string, detail = '') => update((x) => ({ ...x, audit: [{ at: nowIso(), action, detail } as AuditEntry, ...x.audit].slice(0, 500) })), [update])
  const reset = useCallback(() => { localStorage.removeItem(KEY); update(() => ({ ...emptyState() })) }, [update])
  return <StoreCtx.Provider value={{ s, get, update, patch, log, reset }}>{children}</StoreCtx.Provider>
}
export const useStore = () => useContext(StoreCtx)
