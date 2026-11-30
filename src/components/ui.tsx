import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ChevronDown, ExternalLink, FlaskConical, Info } from 'lucide-react'
import { useStore } from '../lib/store'
import { enOf, tr } from '../lib/i18n'
import { AGENTS } from '../lib/orchestrator'
import type { AgentStep, Why } from '../lib/types'

export function Logo({ size = 40 }: { size?: number }) { return <img src="./logo.svg" width={size} height={size} alt="Uyir Voice AI logo" className="rounded-xl" /> }

export function PageHead({ k, title, sub, icon, children, back = true }: { k?: string; title?: string; sub?: string; icon?: ReactNode; children?: ReactNode; back?: boolean }) {
  const { s } = useStore(); const nav = useNavigate()
  const primary = title || (k ? tr(s.lang, k) : '')
  const secondary = k && s.lang !== 'en' ? enOf(k) : sub
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3">
      {back && <button aria-label="Back" onClick={() => nav(-1)} className="grid h-11 w-11 place-items-center rounded-2xl border-2 border-emerald-100 bg-white text-emerald-800 no-print"><ArrowLeft /></button>}
      {icon && <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-emerald-500 to-sky-600 text-white">{icon}</div>}
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-extrabold leading-tight text-emerald-950 sm:text-3xl">{primary}</h1>
        {(secondary || sub) && <p className="text-sm font-medium text-slate-500">{secondary}{secondary && sub && secondary !== sub ? ' · ' + sub : ''}</p>}
      </div>
      {children}
    </div>
  )
}
export function DemoBadge({ text = 'DEMO DATA' }: { text?: string }) { return <span className="chip bg-amber-100 text-amber-800 ring-1 ring-amber-300"><FlaskConical size={12} />{text}</span> }
export function SimBadge({ text = 'SIMULATED' }: { text?: string }) { return <span className="chip bg-violet-100 text-violet-800 ring-1 ring-violet-300">⚙ {text}</span> }
export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'danger' | 'ok'; children: ReactNode }) {
  const c = { info: 'bg-sky-50 border-sky-200 text-sky-900', warn: 'bg-amber-50 border-amber-200 text-amber-900', danger: 'bg-red-50 border-red-300 text-red-900', ok: 'bg-emerald-50 border-emerald-200 text-emerald-900' }[tone]
  return <div className={`flex gap-2 rounded-2xl border-2 p-3 text-sm ${c}`}><Info size={18} className="mt-0.5 shrink-0" /><div className="min-w-0">{children}</div></div>
}
export function Toggle({ on, onChange, label, sub, testid }: { on: boolean; onChange: (v: boolean) => void; label: string; sub?: string; testid?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border-2 border-emerald-50 bg-white p-3">
      <span><span className="block font-semibold">{label}</span>{sub && <span className="block text-sm muted">{sub}</span>}</span>
      <button type="button" role="switch" aria-checked={on} data-testid={testid} onClick={() => onChange(!on)} className={`relative h-8 w-14 shrink-0 rounded-full transition ${on ? 'bg-brand' : 'bg-slate-300'}`}>
        <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition ${on ? 'left-7' : 'left-1'}`} />
      </button>
    </label>
  )
}
export function AgentTrail({ trail, engine }: { trail: AgentStep[]; engine?: string }) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5" data-testid="agent-trail">
      {trail.map((t, i) => (
        <span key={i} title={t.note} className={`chip text-white ${AGENTS[t.agent]?.color || 'bg-slate-500'}`}>{AGENTS[t.agent]?.name || t.agent}</span>
      ))}
      {engine && <span className="chip bg-slate-100 text-slate-600">{engine === 'llm' ? 'AI: server LLM' : 'Demo rule-based orchestrator'}</span>}
    </div>
  )
}
export function WhyPanel({ why, trail }: { why: Why; trail?: AgentStep[] }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="mt-3 rounded-2xl border border-sky-100 bg-sky-50/60">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-semibold text-sky-900" aria-expanded={open} data-testid="why-toggle">
        <span>Why am I seeing this? · இது ஏன்?</span><ChevronDown size={18} className={open ? 'rotate-180 transition' : 'transition'} />
      </button>
      {open && (
        <div className="space-y-2 px-3 pb-3 text-sm text-slate-700 fade-in" data-testid="why-body">
          <Row h="What information was provided?" items={why.provided} />
          <Row h="What information was extracted?" items={why.extracted} />
          {why.meaning && <div><b className="text-slate-900">What does it mean in simple language?</b><p>{why.meaning}</p></div>}
          <Row h="What is uncertain or missing?" items={why.uncertain.length ? why.uncertain : ['Nothing specific noted']} />
          <div><b className="text-slate-900">Why is professional consultation recommended?</b><p>{why.whyConsult}</p></div>
          <div><b className="text-slate-900">Which trusted source supports the explanation?</b>
            <ul className="mt-1 space-y-1">{why.sources.map((s) => <li key={s.url}><a className="inline-flex items-center gap-1 text-sky-700 underline" href={s.url} target="_blank" rel="noreferrer">{s.name}<ExternalLink size={12} /></a></li>)}</ul>
            <p className="mt-1 text-xs muted">General organisation pages are linked; the app never invents article citations. Library content prepared Nov 2026 for this prototype and still needs clinical review.</p>
          </div>
          {trail && <div><b className="text-slate-900">Agent trace</b><ol className="ml-4 list-decimal">{trail.map((t, i) => <li key={i}><b>{AGENTS[t.agent]?.name || t.agent}:</b> {t.note}</li>)}</ol></div>}
          <p className="text-xs muted">Labels: <b>Extracted</b> = read from your document · <b>Provided</b> = entered/spoken by you · <b>Meaning</b> = generated by the AI.</p>
        </div>
      )}
    </div>
  )
}
function Row({ h, items }: { h: string; items: string[] }) { return <div><b className="text-slate-900">{h}</b><ul className="ml-4 list-disc">{items.map((x, i) => <li key={i}>{x}</li>)}</ul></div> }
export function Empty({ icon, text, children }: { icon: ReactNode; text: string; children?: ReactNode }) {
  return <div className="card flex flex-col items-center gap-3 py-10 text-center text-slate-500"><div className="text-emerald-500">{icon}</div><p>{text}</p>{children}</div>
}
// Simple global toast
export function toast(msg: string, kind: 'ok' | 'info' | 'warn' = 'ok') { window.dispatchEvent(new CustomEvent('uyir-toast', { detail: { msg, kind } })) }
