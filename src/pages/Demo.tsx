import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { PlayCircle } from 'lucide-react'
import { DemoBadge, Notice, PageHead } from '../components/ui'

export const SCENARIOS = [
  { id: 's1', title: '1 · Tamil fever inquiry', input: 'எனக்கு இரண்டு நாட்களாக காய்ச்சல் இருக்கிறது.', to: '/talk?say=' + encodeURIComponent('எனக்கு இரண்டு நாட்களாக காய்ச்சல் இருக்கிறது.'), expect: 'Recognises Tamil, shows transcript, asks for measured temperature, lists warning signs, recommends assessment.' },
  { id: 's2', title: '2 · English chest-pain emergency', input: 'I have severe chest pain and difficulty breathing.', to: '/talk?say=' + encodeURIComponent('I have severe chest pain and difficulty breathing.'), expect: 'Emergency Triage Agent stops the conversation, opens the emergency screen with 112 / 108, no lengthy questions.' },
  { id: 's3', title: '3 · Tanglish blood pressure', input: 'Enakku BP 150/95 irukku. Idhu normal ah?', to: '/talk?say=' + encodeURIComponent('Enakku BP 150/95 irukku. Idhu normal ah?'), expect: 'Understands Tanglish, explains the reading cautiously, asks about symptoms & measurement, recommends follow-up; escalates if emergency symptoms are reported next.' },
  { id: 's4', title: '4 · Prescription scanning', input: 'Upload the DEMO synthetic prescription', to: '/prescription?demo=1', expect: 'Reads the image with OCR, extracts medicines, highlights unclear fields, waits for your confirmation before saving or creating reminders.' },
  { id: 's5', title: '5 · Medicine reminder', input: 'Medicine A – one tablet – morning – as written in my verified prescription.', to: '/talk?say=' + encodeURIComponent('Medicine A – one tablet – morning – as written in my verified prescription.'), expect: 'Reads back the instructions, creates the reminder after you confirm, shows the scheduled time and demonstrates a notification.' },
]

export default function DemoPage() {
  const nav = useNavigate(); const [p] = useSearchParams()
  useEffect(() => { const sc = SCENARIOS.find((x) => x.id === p.get('run')); if (sc) nav(sc.to, { replace: true }) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="mx-auto max-w-3xl">
      <PageHead k="demo" sub="Five required demonstration scenarios"><DemoBadge text="SYNTHETIC DATA" /></PageHead>
      <Notice tone="info">Each scenario runs the real app flow with a scripted transcript (instead of your microphone) or the synthetic sample prescription. You can also say or type the same sentences in Talk to AI.</Notice>
      <div className="mt-4 space-y-3">
        {SCENARIOS.map((sc) => (
          <div key={sc.id} className="card flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1"><b className="text-lg">{sc.title}</b><p className="ta mt-1 rounded-xl bg-emerald-50 p-2 font-semibold text-emerald-900">“{sc.input}”</p><p className="mt-1 text-sm muted">{sc.expect}</p></div>
            <button className="btn-primary shrink-0" onClick={() => nav(sc.to)} data-testid={`run-${sc.id}`}><PlayCircle />Run</button>
          </div>
        ))}
      </div>
    </div>
  )
}
