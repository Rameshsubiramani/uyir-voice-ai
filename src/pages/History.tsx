import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { History, Search, Trash2, MessageSquare, Download } from 'lucide-react'
import { useStore } from '../lib/store'
import { download, fmtDateTime, nowIso } from '../lib/util'
import { AGENTS } from '../lib/orchestrator'
import { Empty, Notice, PageHead } from '../components/ui'

export default function HistoryPage() {
  const { s, update } = useStore(); const nav = useNavigate(); const [q, setQ] = useState('')
  const list = s.conversations.filter((c) => !q || c.messages.some((m) => m.text.toLowerCase().includes(q.toLowerCase())))
  return (
    <div>
      <PageHead k="history" icon={<History />} sub="Your conversations with the AI">
        <button className="btn-ghost btn-sm" onClick={() => download('uyir-conversations.json', JSON.stringify(s.conversations, null, 2))}><Download size={16} />Export</button>
        {s.conversations.length > 0 && <button className="btn-ghost btn-sm" onClick={() => { if (confirm('Delete all conversation history?')) update((x) => ({ ...x, conversations: [], activeConvId: null, audit: [{ at: nowIso(), action: 'All conversations deleted', detail: '' }, ...x.audit] })) }}><Trash2 size={16} />Delete all</button>}
      </PageHead>
      {!s.settings.consentMemory && <div className="mb-3"><Notice tone="warn">Health memory is off – conversations are not kept after you close the app.</Notice></div>}
      <div className="relative mb-4"><Search className="absolute left-3 top-3.5 text-slate-400" size={18} /><input className="input !pl-10" placeholder="Search conversations" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {list.length === 0 ? <Empty icon={<MessageSquare size={40} />} text="No conversations yet." /> : (
        <div className="space-y-3" data-testid="hist-list">{list.map((c) => {
          const agents = Array.from(new Set(c.messages.flatMap((m) => m.result ? [m.result.agent] : [])))
          const emergency = c.messages.some((m) => m.result?.emergency)
          return (
            <div key={c.id} className={`card !p-4 ${emergency ? '!border-red-300' : ''}`}>
              <div className="flex items-start gap-2"><div className="min-w-0 flex-1"><b className="line-clamp-1 text-lg">{c.title}</b><p className="text-sm muted">{fmtDateTime(c.startedAt)} · {c.messages.length} messages</p></div>
                <button className="btn-primary btn-sm" onClick={() => { update((x) => ({ ...x, activeConvId: c.id })); nav('/talk') }}>Open</button>
                <button aria-label="Delete" className="text-slate-400" onClick={() => update((x) => ({ ...x, conversations: x.conversations.filter((y) => y.id !== c.id), activeConvId: x.activeConvId === c.id ? null : x.activeConvId }))}><Trash2 size={18} /></button></div>
              <div className="mt-2 flex flex-wrap gap-1">{emergency && <span className="chip bg-red-600 text-white">Emergency escalation</span>}{agents.map((a) => <span key={a} className={`chip text-white ${AGENTS[a]?.color}`}>{AGENTS[a]?.name}</span>)}</div>
            </div>)
        })}</div>
      )}
    </div>
  )
}
