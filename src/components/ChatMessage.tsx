import { speak } from '../lib/speech'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, BellRing, Check, Download, Phone, Printer, Save, Share2, Volume2 } from 'lucide-react'
import type { ChatMsg, SymptomSummary } from '../lib/types'
import { AgentTrail, WhyPanel, toast } from './ui'
import { LANG_LABEL } from '../lib/orchestrator'
import { SIGNS } from '../lib/emergency'
import { askPermission, notify } from '../lib/notify'
import { summaryText, useChat } from '../lib/useChat'
import { download, fmtDateTime } from '../lib/util'

export function printText(title: string, body: string) {
  const w = window.open('', '_blank', 'width=800,height=900'); if (!w) return toast('Allow pop-ups to print / save as PDF', 'warn')
  w.document.write(`<html><head><title>${title}</title><style>body{font-family:'Noto Sans','Noto Sans Tamil',sans-serif;padding:32px;white-space:pre-wrap;line-height:1.6}</style></head><body>${body.replace(/</g, '&lt;')}</body></html>`)
  w.document.close(); setTimeout(() => w.print(), 300)
}
export async function shareText(title: string, text: string) {
  if (navigator.share) { try { await navigator.share({ title, text }); return } catch { /* cancelled */ } }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener')
}

export function SummaryCard({ sum, onSave }: { sum: SymptomSummary; onSave: () => void }) {
  const [ok, setOk] = useState(false); const [saved, setSaved] = useState(false)
  const rows: [string, string][] = [['Main concern', sum.main], ['Duration', sum.duration], ['Measured temperature', sum.temperature], ['Severity', sum.severity], ['Associated symptoms', sum.associated], ['Relevant history', sum.history], ['Current medications', sum.medications], ['Pregnancy status', sum.pregnancy]]
  return (
    <div className="mt-3 rounded-2xl border-2 border-amber-200 bg-amber-50/60 p-3" data-testid="summary-card">
      <div className="mb-2 font-extrabold text-amber-900">Structured symptom summary · அறிகுறிச் சுருக்கம்</div>
      <table className="w-full text-sm"><tbody>{rows.map(([k, v]) => <tr key={k} className="border-b border-amber-100 last:border-0"><td className="py-1 pr-2 font-semibold text-slate-700">{k}</td><td className="py-1">{v}</td></tr>)}</tbody></table>
      <p className="mt-2 text-sm"><b>Unanswered questions:</b> {sum.unanswered.length ? sum.unanswered.join(', ') : 'None'}</p>
      <p className="mt-1 text-xs text-amber-800">Not a diagnosis. Information entered by you; organised by the AI.</p>
      <label className="mt-3 flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="h-5 w-5 accent-emerald-600" checked={ok} onChange={(e) => setOk(e.target.checked)} data-testid="summary-confirm" />I have checked this summary and it is correct / சரிபார்த்தேன்</label>
      <div className="mt-2 flex flex-wrap gap-2">
        <button disabled={!ok || saved} className="btn-primary btn-sm" data-testid="summary-save" onClick={() => { onSave(); setSaved(true); toast('Saved to your health timeline') }}><Save size={16} />{saved ? 'Saved' : 'Save to records'}</button>
        <button disabled={!ok} className="btn-ghost btn-sm" onClick={() => download('symptom-summary.txt', summaryText(sum), 'text/plain')}><Download size={16} />Download</button>
        <button disabled={!ok} className="btn-ghost btn-sm" onClick={() => printText('Symptom summary', summaryText(sum))}><Printer size={16} />PDF / Print</button>
        <button disabled={!ok} className="btn-ghost btn-sm" onClick={() => shareText('Symptom summary', summaryText(sum))}><Share2 size={16} />Share with doctor</button>
      </div>
    </div>
  )
}

export default function ChatMessage({ m, onSpeak }: { m: ChatMsg; onSpeak?: (t: string) => void }) {
  const nav = useNavigate(); const { confirmReminder, saveSummary } = useChat()
  const r = m.result
  const [time, setTime] = useState(r?.reminderDraft?.time || '08:00'); const [done, setDone] = useState(false)
  if (m.role === 'user') return (
    <div className="flex justify-end fade-in"><div className="max-w-[85%] rounded-3xl rounded-br-md bg-med px-4 py-3 text-white shadow" data-testid="msg-user">
      <p className="whitespace-pre-wrap text-[16px]">{m.text}</p>
      <p className="mt-1 text-right text-[11px] text-sky-100">{m.via === 'voice' ? '🎤 voice (transcribed)' : m.via === 'scenario' ? '🎬 demo transcript' : '⌨ typed'} · {fmtDateTime(m.at)}</p>
    </div></div>
  )
  const em = r?.emergency
  return (
    <div className="flex fade-in">
      <div className={`w-full max-w-[95%] rounded-3xl rounded-bl-md border-2 px-4 py-3 shadow-sm ${em ? 'border-red-400 bg-red-50' : r?.urgent ? 'border-amber-300 bg-amber-50' : 'border-emerald-100 bg-white'}`} data-testid={em ? 'msg-emergency' : 'msg-ai'}>
        {em && <div className="mb-2 flex items-center gap-2 text-lg font-extrabold text-red-700"><AlertTriangle />EMERGENCY · அவசரம்</div>}
        {r && r.detected !== 'en' && <p className="mb-1 text-xs font-semibold text-violet-700" data-testid="detected-lang">Detected: {LANG_LABEL[r.detected]}{r.understood ? ` · Understood as: ${r.understood}` : ''}</p>}
        <p className="whitespace-pre-wrap text-[16px] leading-relaxed" data-testid="ai-text">{m.text}</p>
        {r?.tanglish && <p className="mt-2 rounded-xl bg-violet-50 p-2 text-[15px] text-violet-900" data-testid="tanglish">{r.tanglish}</p>}
        {r?.secondary && <p className="mt-2 border-t border-dashed border-slate-200 pt-2 text-[15px] text-slate-600">{r.secondary}</p>}
        {em && (
          <div className="mt-3 space-y-2">
            <a href="tel:112" className="btn-danger w-full text-xl" data-testid="call-112"><Phone />Call 112 · 112 அழை</a>
            <div className="grid grid-cols-2 gap-2"><a href="tel:108" className="btn-danger btn-sm"><Phone size={16} />Ambulance 108</a><button className="btn-ghost btn-sm" onClick={() => nav('/hospitals?type=emergency')}>Nearby emergency</button></div>
            <ul className="ml-5 list-disc text-sm text-red-900">{em.signs.flatMap((sid) => SIGNS.find((x) => x.id === sid)?.stepsEn || []).slice(0, 5).map((t, i) => <li key={i}>{t}</li>)}</ul>
            <p className="text-xs font-semibold text-red-800">Uyir Voice AI has not called anyone. Please tap to call.</p>
          </div>
        )}
        {r?.reminderDraft && (
          <div className="mt-3 rounded-2xl border-2 border-emerald-200 bg-emerald-50 p-3" data-testid="reminder-draft">
            <div className="font-bold">Confirm reminder · நினைவூட்டல் உறுதி</div>
            <ul className="mt-1 text-sm"><li><b>Medicine:</b> {r.reminderDraft.name}</li><li><b>Dosage:</b> {r.reminderDraft.dosage} <i className="text-slate-500">(as stated by you)</i></li><li><b>When:</b> {r.reminderDraft.timeLabel || r.reminderDraft.frequency}</li><li><b>Food instruction:</b> {r.reminderDraft.timing || 'Not specified – none added'}</li></ul>
            <label className="mt-2 block text-sm font-semibold">Reminder time <input type="time" className="input mt-1 !min-h-10 !py-1" value={time} onChange={(e) => setTime(e.target.value)} data-testid="draft-time" /></label>
            <button disabled={done} className="btn-primary btn-sm mt-2 w-full" data-testid="confirm-reminder" onClick={() => { confirmReminder(r.reminderDraft!, time); setDone(true) }}><Check size={16} />{done ? 'Reminder created' : 'Confirm & create reminder / உறுதிசெய்'}</button>
          </div>
        )}
        {r?.summary && <SummaryCard sum={r.summary} onSave={() => saveSummary(r.summary!)} />}
        {r?.actions && r.actions.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">{r.actions.map((a) => a.to === '#test-notification'
            ? <button key={a.label} className="btn-blue btn-sm" data-testid="test-notification" onClick={async () => { const p = await askPermission(); toast(p === 'granted' ? 'Test notification in 5 seconds…' : 'Browser notifications are blocked/unsupported – showing in-app notification', 'info'); setTimeout(() => { const med = r.text.match(/created: ([^–]+)/)?.[1]?.trim() || 'Your medicine'; notify('Medicine reminder (test)', `${med} – this is how reminders appear`); speak(`மருந்து நினைவூட்டல். ${med}. Medicine reminder: ${med}.`, 'ta-IN') }, 5000) }}><BellRing size={16} />{a.label}</button>
            : <button key={a.label} className="btn-ghost btn-sm" onClick={() => nav(a.to)}>{a.label} →</button>)}</div>
        )}
        {r && <AgentTrail trail={r.trail} engine={r.engine} />}
        {r?.why && <WhyPanel why={r.why} trail={r.trail} />}
        <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400"><span>{fmtDateTime(m.at)} · AI-generated</span>{onSpeak && <button className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-slate-600 hover:bg-slate-100" onClick={() => onSpeak(m.text)} aria-label="Play this reply"><Volume2 size={14} />Play</button>}</div>
      </div>
    </div>
  )
}
