import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { BookOpen, Volume2, Square, ExternalLink } from 'lucide-react'
import { TOPICS } from '../data/education'
import { speak, stopSpeaking, unlockAudio } from '../lib/speech'
import { useStore } from '../lib/store'
import { Notice, PageHead } from '../components/ui'

export default function EducationPage() {
  const { s } = useStore(); const loc = useLocation()
  const [open, setOpen] = useState<string>(loc.hash.replace('#', '') || '')
  const [playing, setPlaying] = useState('')
  const [lang, setLang] = useState<'ta' | 'en'>(s.lang === 'en' ? 'en' : 'ta')
  useEffect(() => { if (open) document.getElementById(`t-${open}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => stopSpeaking(), [])
  return (
    <div>
      <PageHead k="education" icon={<BookOpen />} sub="Multilingual health education library">
        <div className="flex rounded-xl bg-white p-1 text-sm font-semibold ring-1 ring-emerald-100">{(['ta', 'en'] as const).map((l) => <button key={l} onClick={() => setLang(l)} className={`rounded-lg px-3 py-1 ${lang === l ? 'bg-brand text-white' : ''}`}>{l === 'ta' ? 'தமிழ்' : 'English'}</button>)}</div>
      </PageHead>
      <Notice tone="info">Short, simple summaries prepared for this prototype from the public guidance of the organisations listed under each topic (links go to their official sites). They are not personal medical advice, and they still need review by a qualified clinician before real-world use. Social-media health claims are never presented as facts. Available offline once loaded.</Notice>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {TOPICS.map((t) => (
          <div key={t.id} id={`t-${t.id}`} className={`card !p-4 ${open === t.id ? 'ring-4 ring-emerald-200' : ''}`} data-testid="edu-topic">
            <button className="flex w-full items-center gap-3 text-left" onClick={() => setOpen(open === t.id ? '' : t.id)}>
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-emerald-50 text-3xl" aria-hidden>{t.icon}</span>
              <span><span className="ta block text-lg font-extrabold">{lang === 'ta' ? t.ta : t.en}</span><span className="block text-sm muted">{lang === 'ta' ? t.en : t.ta}</span></span>
            </button>
            {open === t.id && (
              <div className="mt-3 fade-in">
                <ul className={`ml-5 list-disc space-y-1.5 text-[16px] ${lang === 'ta' ? 'ta' : ''}`}>{(lang === 'ta' ? t.pointsTa : t.pointsEn).map((x) => <li key={x}>{x}</li>)}</ul>
                <div className="mt-3 flex gap-2">
                  {playing === t.id ? <button className="btn-ghost btn-sm" data-testid="edu-stop" onClick={() => { stopSpeaking(); setPlaying('') }}><Square size={16} />Stop</button>
                    : <button className="btn-blue btn-sm" data-testid="edu-listen" onClick={() => { unlockAudio(); setPlaying(t.id); speak((lang === 'ta' ? t.ta + '. ' + t.pointsTa.join(' ') : t.en + '. ' + t.pointsEn.join(' ')), lang === 'ta' ? 'ta-IN' : 'en-IN', { rate: s.settings.speechRate, onEnd: () => setPlaying('') }) }}><Volume2 size={16} />Listen · கேளுங்கள்</button>}
                </div>
                <div className="mt-3 text-xs muted"><b>Based on public guidance from:</b> {t.sources.map((x, i) => <a key={x.url} href={x.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-sky-700 underline">{x.name}<ExternalLink size={10} />{i < t.sources.length - 1 ? ', ' : ''}</a>)}<br /><b>Review status:</b> {t.prepared}</div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
