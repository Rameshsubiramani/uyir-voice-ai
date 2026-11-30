// Agentic AI Healthcare Orchestrator (demo, rule-based). Every message: Emergency Triage first → intent → specialised agent.
// Agents never diagnose, prescribe or change treatment. Optional LLM enrichment happens server-side (api/chat.ts).
import type { AgentResult, AgentStep, BpSession, DetectedLang, Lang, Profile, ReminderDraft, Session, SymptomSession, SymptomSummary, Why } from './types'
import { detectEmergency, SIGNS } from './emergency'
import { SRC } from './sources'
import { retrieve } from '../data/education'
import { nowIso } from './util'

export const AGENTS: Record<string, { name: string; ta: string; color: string }> = {
  orchestrator: { name: 'Healthcare Orchestrator', ta: 'ஒருங்கிணைப்பாளர்', color: 'bg-slate-600' },
  voice: { name: 'Voice Agent', ta: 'குரல் முகவர்', color: 'bg-violet-600' },
  symptom: { name: 'Symptom Collection Agent', ta: 'அறிகுறி சேகரிப்பு முகவர்', color: 'bg-amber-600' },
  prescription: { name: 'Prescription Agent', ta: 'மருந்துச்சீட்டு முகவர்', color: 'bg-teal-600' },
  report: { name: 'Report Analysis Agent', ta: 'அறிக்கை பகுப்பாய்வு முகவர்', color: 'bg-cyan-700' },
  medication: { name: 'Medication Agent', ta: 'மருந்து முகவர்', color: 'bg-emerald-700' },
  hospital: { name: 'Hospital Discovery Agent', ta: 'மருத்துவமனை தேடல் முகவர்', color: 'bg-sky-700' },
  appointment: { name: 'Appointment Agent', ta: 'சந்திப்பு முகவர்', color: 'bg-indigo-600' },
  preventive: { name: 'Preventive Care Agent', ta: 'தடுப்பு சுகாதார முகவர்', color: 'bg-lime-700' },
  emergency: { name: 'Emergency Triage Agent', ta: 'அவசர மதிப்பீட்டு முகவர்', color: 'bg-red-600' },
  caregiver: { name: 'Caregiver Agent', ta: 'பராமரிப்பாளர் முகவர்', color: 'bg-pink-600' },
  knowledge: { name: 'Knowledge Engine (RAG)', ta: 'அறிவு இயந்திரம் (RAG)', color: 'bg-blue-700' },
}

export function detectLang(text: string): DetectedLang {
  if (/[\u0B80-\u0BFF]/.test(text)) return 'ta'
  if (/[\u0900-\u097F]/.test(text)) return 'hi'
  if (/[\u0C00-\u0C7F]/.test(text)) return 'te'
  if (/[\u0C80-\u0CFF]/.test(text)) return 'kn'
  if (/[\u0D00-\u0D7F]/.test(text)) return 'ml'
  if (/\b(enakku|enaku|irukku|iruku|irukudhu|idhu|ithu|romba|vali|kaichal|kaichel|normal\s*ah|enna|panna|pannanum|mathirai|maathirai|irumal|thalai|nenju|moochu|udambu|seri|illa|illai|amma|appa|naal|rendu|moonu|sapadu|saapadu|venum|vendum|aagudhu|aaguthu)\b/i.test(text)) return 'tanglish'
  return 'en'
}
export const LANG_LABEL: Record<string, string> = { ta: 'Tamil', en: 'English', hi: 'Hindi', te: 'Telugu', ml: 'Malayalam', kn: 'Kannada', tanglish: 'Tanglish (Tamil in English letters)' }
const isTa = (l: DetectedLang) => l === 'ta' || l === 'tanglish'

// ---------- extraction helpers ----------
const NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10, a: 1, oru: 1, rendu: 2, moonu: 3, naalu: 4, anju: 5, 'ஒரு': 1, 'ஒன்று': 1, 'இரண்டு': 2, 'ரெண்டு': 2, 'மூன்று': 3, 'நான்கு': 4, 'ஐந்து': 5, 'ஆறு': 6, 'ஏழு': 7, 'பத்து': 10 }
export function extractDuration(t: string): string {
  let m = t.match(/(\d+|one|two|three|four|five|six|seven|ten|a|oru|rendu|moonu|naalu|anju)\s*(days?|weeks?|hours?|months?|naal\w*|vaaram\w*)/i)
  if (m) { const n = NUM[m[1].toLowerCase()] ?? +m[1]; const u = m[2].toLowerCase(); const unit = /^naal/.test(u) ? 'day' : /^vaaram/.test(u) ? 'week' : u.replace(/s$/, ''); return `${n} ${unit}${n > 1 ? 's' : ''}` }
  m = t.match(/(\d+|ஒரு|ஒன்று|இரண்டு|ரெண்டு|மூன்று|நான்கு|ஐந்து|ஆறு|ஏழு|பத்து)\s*(நாட்கள|நாளாக|நாள்|நாட்களாக|வாரம|வாரங்கள|மணி\s*நேர|மாதம|மாதங்கள)/)
  if (m) { const n = NUM[m[1]] ?? +m[1]; const u = m[2]; const unit = /நா/.test(u) ? 'day' : /வார/.test(u) ? 'week' : /மணி/.test(u) ? 'hour' : 'month'; return `${n} ${unit}${n > 1 ? 's' : ''}` }
  if (/yesterday|நேற்று|netru/i.test(t)) return 'since yesterday'
  if (/today|இன்று|indru/i.test(t)) return 'since today'
  return ''
}
const SYMPTOMS: [RegExp, string, string][] = [
  [/fever|kaichal|kaichel|காய்ச்சல்|बुखार/i, 'Fever', 'காய்ச்சல்'], [/cough|irumal|இருமல்|खांसी/i, 'Cough', 'இருமல்'],
  [/head\s*ache|thalai\s*vali|தலைவலி|தலை\s*வலி|सिरदर्द/i, 'Headache', 'தலைவலி'], [/stomach|abdominal|vayiru\s*vali|வயிற்று\s*வலி|வயிறு\s*வலி|पेट/i, 'Stomach pain', 'வயிற்று வலி'],
  [/vomit|vaanthi|வாந்தி|उल्टी/i, 'Vomiting', 'வாந்தி'], [/diarrh|loose\s*motion|வயிற்றுப்போக்கு|दस्त/i, 'Diarrhoea', 'வயிற்றுப்போக்கு'],
  [/\bcold\b|runny\s*nose|sali|சளி|जुकाम/i, 'Cold / runny nose', 'சளி'], [/body\s*pain|udambu\s*vali|உடல்\s*வலி|உடம்பு\s*வலி|बदन\s*दर्द/i, 'Body pain', 'உடல் வலி'],
  [/rash|தடிப்பு|அரிப்பு|itch/i, 'Rash / itching', 'தடிப்பு / அரிப்பு'], [/dizz|giddi|thalai\s*suthal|தலைச்சுற்றல்|चक्कर/i, 'Dizziness', 'தலைச்சுற்றல்'],
  [/sore\s*throat|throat\s*pain|thondai\s*vali|தொண்டை\s*வலி|गले/i, 'Sore throat', 'தொண்டை வலி'], [/back\s*pain|muthugu\s*vali|முதுகு\s*வலி|कमर\s*दर्द/i, 'Back pain', 'முதுகு வலி'],
  [/joint\s*pain|knee\s*pain|mootu\s*vali|மூட்டு\s*வலி|घुटने/i, 'Joint pain', 'மூட்டு வலி'], [/tired|fatigue|weak(ness)?\b|sorvu|சோர்வு|कमजोरी/i, 'Tiredness / weakness', 'சோர்வு'],
]
export function extractSymptoms(t: string) { return SYMPTOMS.filter(([re]) => re.test(t)) }
function extractTemp(t: string): string {
  const m = t.match(/(\d{2,3}(?:\.\d)?)\s*(°|deg\w*|டிகிரி)?\s*(f|c|fahrenheit|celsius|பாரன்ஹீட்|செல்சியஸ்)?/i)
  if (!m) return ''
  const v = +m[1]; if (v < 34 || v > 110 || (v > 43 && v < 90)) return ''
  return v > 45 ? `${v} °F` : `${v} °C`
}
const tempF = (s: string) => { const v = parseFloat(s); return /C/.test(s) ? v * 9 / 5 + 32 : v }
const SKIP = /^(skip|no|none|nil|nothing|na|n\/a|illa|illai|இல்லை|தவிர்|வேண்டாம்|no\s*thanks)\.?$/i

// ---------- Symptom flow ----------
const Q_HI: Record<string, string> = {"main": "आपकी मुख्य समस्या क्या है?", "duration": "यह कितने दिनों से है?", "temperature": "क्या आपने बुखार नापा? कितना था? (नहीं नापा तो \"नहीं नापा\" कहें)", "severity": "यह कितना गंभीर है – हल्का, मध्यम या गंभीर?", "associated": "क्या कोई और लक्षण हैं – खांसी, बदन दर्द, उल्टी, दाने, सिरदर्द, सांस लेने में तकलीफ़?", "history": "क्या कोई पुरानी बीमारी है जो आप बताना चाहें? (\"छोड़ें\" कह सकते हैं)", "medications": "क्या आप अभी कोई दवा ले रहे हैं? (नाम बताएं, या \"कोई नहीं\" कहें)", "pregnancy": "केवल यदि लागू हो और आप बताना चाहें: क्या आप गर्भवती हैं? (\"छोड़ें\" कह सकते हैं)"}
const qText = (f: string, l: DetectedLang) => (l === 'hi' ? Q_HI[f] : isTa(l) ? Q[f].ta : Q[f].en)
const feverInfoHi = 'सामान्य जानकारी: आराम करें और खूब पानी पिएं। कोई भी दवा लेने से पहले डॉक्टर या फार्मासिस्ट से पूछें। अगर बुखार 3 दिन से ज़्यादा रहे या सांस लेने में तकलीफ़, गर्दन में अकड़न, बेहोशी, बार-बार उल्टी, दाने या खून के धब्बे, दौरे या पेशाब कम हो – तुरंत डॉक्टर को दिखाएं।'
const Q: Record<string, { en: string; ta: string }> = {
  main: { en: 'What is the main problem you are facing?', ta: 'உங்களுக்கு என்ன முக்கிய பிரச்சனை?' },
  duration: { en: 'How long have you had it?', ta: 'இது எத்தனை நாட்களாக இருக்கிறது?' },
  temperature: { en: 'Did you measure your temperature? What was it? (say "not measured" if you did not)', ta: 'உங்கள் உடல் வெப்பநிலை எவ்வளவு? (அளக்கவில்லையெனில் "அளக்கவில்லை" என்று சொல்லுங்கள்)' },
  severity: { en: 'How severe is it – mild, moderate or severe?', ta: 'இது எவ்வளவு தீவிரமாக உள்ளது – லேசானது, மிதமானது, கடுமையானது?' },
  associated: { en: 'Any other symptoms – cough, body pain, vomiting, rash, headache, breathing trouble?', ta: 'வேறு அறிகுறிகள் உள்ளனவா – இருமல், உடல் வலி, வாந்தி, தடிப்பு, தலைவலி, மூச்சு சிரமம்?' },
  history: { en: 'Any long-term health conditions you want to mention? (you can say "skip")', ta: 'நீண்டகால உடல்நலப் பிரச்சனைகள் ஏதேனும் சொல்ல விரும்புகிறீர்களா? ("தவிர்" என்று சொல்லலாம்)' },
  medications: { en: 'Are you currently taking any medicines? (name them, or say "none")', ta: 'தற்போது ஏதேனும் மருந்துகள் எடுத்துக்கொள்கிறீர்களா? (பெயர் சொல்லுங்கள், இல்லையெனில் "இல்லை")' },
  pregnancy: { en: 'Only if relevant and you wish to share: are you pregnant? (you can say "skip")', ta: 'பொருந்தினால், விரும்பினால் மட்டும்: நீங்கள் கர்ப்பமாக இருக்கிறீர்களா? ("தவிர்" என்று சொல்லலாம்)' },
}
const FIELD_LABEL: Record<string, string> = { main: 'Main concern', duration: 'Duration', temperature: 'Measured temperature', severity: 'Severity', associated: 'Associated symptoms', history: 'Relevant history', medications: 'Current medications', pregnancy: 'Pregnancy status' }

function nextField(d: Partial<SymptomSummary>, profile: Profile): string | null {
  const order = ['main', 'duration', 'temperature', 'severity', 'associated', 'history', 'medications', 'pregnancy']
  for (const f of order) {
    if ((d as Record<string, unknown>)[f] !== undefined) continue
    if (f === 'temperature' && !/fever|காய்ச்சல்/i.test(d.main || '')) continue
    if (f === 'pregnancy' && (profile.sex === 'Male' || (profile.age && (+profile.age < 12 || +profile.age > 55)))) continue
    return f
  }
  return null
}
function buildSummary(d: Partial<SymptomSummary>, lang: DetectedLang): SymptomSummary {
  const fields = ['main', 'duration', 'temperature', 'severity', 'associated', 'history', 'medications', 'pregnancy'] as const
  const unanswered = fields.filter((f) => !d[f] || d[f] === 'Not provided').map((f) => FIELD_LABEL[f])
  const v = (k: (typeof fields)[number]) => d[k] || 'Not provided'
  return { main: v('main'), duration: v('duration'), temperature: v('temperature'), severity: v('severity'), associated: v('associated'), history: v('history'), medications: v('medications'), pregnancy: v('pregnancy'), unanswered, lang, createdAt: nowIso() }
}

const feverInfoEn = 'General information: rest and drink plenty of fluids. Ask a doctor or pharmacist before taking any medicine. See a doctor promptly if fever lasts more than 3 days or with warning signs – breathing difficulty, stiff neck, confusion or unusual sleepiness, persistent vomiting, rash or bleeding spots, fits, or very little urine.'
const feverInfoTa = 'பொதுவான தகவல்: ஓய்வெடுங்கள், நிறைய நீர் அருந்துங்கள். எந்த மருந்தையும் எடுக்கும் முன் மருத்துவர் அல்லது மருந்தாளரிடம் கேளுங்கள். காய்ச்சல் 3 நாட்களுக்கு மேல் நீடித்தால் அல்லது அபாய அறிகுறிகள் – மூச்சு சிரமம், கழுத்து விறைப்பு, குழப்பம் / அதிக தூக்கம், தொடர் வாந்தி, தடிப்பு / இரத்தப் புள்ளிகள், வலிப்பு, சிறுநீர் குறைவு – இருந்தால் உடனே மருத்துவரை அணுகுங்கள்.'

export interface OrchestrateCtx { uiLang: Lang; session: Session; via: 'voice' | 'text' | 'scenario'; profile: Profile }

function base(agent: string, trail: AgentStep[], detected: DetectedLang, session: Session): AgentResult {
  return { agent, trail, detected, text: '', session, engine: 'demo-rules' }
}
function why(p: Partial<Why>): Why {
  return { provided: [], extracted: [], meaning: '', uncertain: [], whyConsult: 'Only a qualified healthcare professional can examine you and make medical decisions.', sources: [], ...p }
}

export function orchestrate(raw: string, ctx: OrchestrateCtx): AgentResult {
  const text = raw.trim()
  const detected = detectLang(text)
  const ta = isTa(detected) || (detected === 'en' && ctx.uiLang === 'ta' && false)
  const trail: AgentStep[] = [{ agent: 'orchestrator', note: `Language detected: ${LANG_LABEL[detected]}` }]
  if (ctx.via === 'voice') trail.unshift({ agent: 'voice', note: 'Speech converted to text; transcript shown before processing' })
  const provided = [`Your ${ctx.via === 'voice' ? 'spoken (transcribed)' : 'typed'} message: “${text.slice(0, 160)}”`]

  // 1) EMERGENCY TRIAGE – always first, cannot be overridden by any agent or session
  const signs = detectEmergency(text)
  if (ctx.session?.kind === 'bp' && /head\s*ache|thalai\s*vali|தலைவலி|vision|blur|பார்வை|confus|weak/i.test(text) && !/\b(no|not|illa)\b|இல்லை/i.test(text)) signs.push('bpcrisis')
  const bpNow = text.match(/(\d{2,3})\s*[/\\]\s*(\d{2,3})/)
  if (bpNow && +bpNow[1] >= 180 && signs.length) signs.push('bpcrisis')
  trail.push({ agent: 'emergency', note: signs.length ? `WARNING SIGNS FOUND: ${signs.join(', ')} → normal conversation stopped` : 'No emergency warning signs found' })
  if (signs.length) {
    const r = base('emergency', trail, detected, null)
    const labels = signs.map((s) => SIGNS.find((x) => x.id === s)!)
    r.emergency = { signs }
    r.text = ta ? `⚠️ இது அவசர நிலையாக இருக்கலாம் (${labels.map((l) => l.ta).join(', ')}). உடனே 112 அழையுங்கள் அல்லது ஆம்புலன்ஸுக்கு 108. அருகிலுள்ள அவசர சிகிச்சைப் பிரிவுக்குச் செல்லுங்கள்.`
      : `⚠️ This may be a medical emergency (${labels.map((l) => l.en).join(', ')}). Call 112 now, or 108 for an ambulance, and get to the nearest emergency department.`
    r.secondary = ta ? `This may be an emergency. Call 112 or 108 now.` : `இது அவசர நிலையாக இருக்கலாம். உடனே 112 அல்லது 108 அழையுங்கள்.`
    r.actions = [{ label: 'Open emergency screen', to: `/emergency?signs=${signs.join(',')}` }, { label: 'Nearby emergency facilities', to: '/hospitals?type=emergency' }]
    r.why = why({ provided, extracted: labels.map((l) => `Warning sign: ${l.en}`), meaning: 'These words match warning signs that need immediate professional emergency care. The app does not decide how serious it is – emergency professionals do.', uncertain: ['The app cannot examine you or confirm what is happening.'], whyConsult: 'Life-threatening conditions need immediate emergency care. Uyir Voice AI has NOT called anyone – please tap to call.', sources: [SRC.ERSS, SRC.WHO, SRC.NHS] })
    return r
  }

  // 2) Continue an active session
  if (ctx.session?.kind === 'symptom') return continueSymptom(text, ctx.session, ctx, trail, provided)
  if (ctx.session?.kind === 'bp') return continueBp(text, ctx.session, trail, provided)

  // 3) Intent classification
  const intent = classify(text)
  trail.push({ agent: 'orchestrator', note: `Intent: ${intent} → routed to ${AGENTS[agentFor(intent)]?.name || 'Orchestrator'}` })

  switch (intent) {
    case 'dose-change': {
      const r = base('medication', trail, detected, null)
      r.text = ta ? 'மருந்தின் அளவைக் கூட்டவோ, குறைக்கவோ, நிறுத்தவோ நான் பரிந்துரைக்க முடியாது. உங்களுக்கு மருந்து எழுதிய மருத்துவர் அல்லது மருந்தாளரிடம் கேளுங்கள்.' : 'I can’t recommend increasing, reducing, or stopping any medicine. Please ask the doctor who prescribed it, or your pharmacist, before making any change.'
      r.secondary = ta ? 'I can’t advise dose changes – please ask your doctor or pharmacist.' : 'மருந்து அளவு மாற்றம் பற்றி உங்கள் மருத்துவரிடம் கேளுங்கள்.'
      r.why = why({ provided, extracted: ['Request to change a medicine or dose'], meaning: 'Changing doses safely depends on your full medical picture.', uncertain: ['Your complete history and current condition are unknown to the app.'], sources: [SRC.MOHFW, SRC.WHO] })
      return r
    }
    case 'bp': return startBp(text, detected, trail, provided)
    case 'reminder': return medicationAgent(text, detected, trail, provided)
    case 'symptom': return startSymptom(text, detected, ctx, trail, provided)
    case 'prescription': return nav('prescription', detected, trail, provided, ta ? 'மருந்துச்சீட்டை ஸ்கேன் செய்யலாம். புகைப்படம் எடுங்கள் அல்லது பதிவேற்றுங்கள் – ஒவ்வொரு மருந்தையும் நீங்கள் உறுதிப்படுத்திய பிறகே சேமிக்கப்படும்.' : 'Let’s scan your prescription. Take a photo or upload it – nothing is saved or turned into reminders until you confirm each medicine.', 'Scan prescription', '/prescription')
    case 'report': return nav('report', detected, trail, provided, ta ? 'உங்கள் ஆய்வக அறிக்கையை (PDF / படம்) பதிவேற்றுங்கள். அறிக்கையில் அச்சிடப்பட்ட குறிப்பு வரம்புகளை மட்டுமே பயன்படுத்தி எளிமையாக விளக்குவேன் – நோயறிதல் செய்யமாட்டேன்.' : 'Upload your lab report (PDF or photo). I’ll explain each value using only the reference ranges printed on your report – without diagnosing.', 'Explain a report', '/reports')
    case 'hospital': return nav('hospital', detected, trail, provided, ta ? 'அருகிலுள்ள மருத்துவமனைகள், ஆரம்ப சுகாதார நிலையங்கள், அவசர சிகிச்சை மையங்களைக் காட்டுகிறேன் (இருப்பிட அனுமதியுடன் அல்லது ஊர் / PIN மூலம் தேடலாம்).' : 'I’ll show hospitals, Primary Health Centres and emergency facilities near you – with your location permission, or search by city / district / PIN.', 'Find hospitals', '/hospitals')
    case 'appointment': return nav('appointment', detected, trail, provided, ta ? 'சந்திப்புக் கோரிக்கையைத் தயாரிக்கலாம். மருத்துவமனை உறுதிப்படுத்தும் வரை இது "நிலுவையில்" இருக்கும்.' : 'Let’s prepare an appointment request. It stays “Pending” until the hospital confirms it – this prototype does not book directly.', 'Request appointment', '/appointment')
    case 'caregiver': return nav('caregiver', detected, trail, provided, ta ? 'குடும்ப சுகாதாரப் பக்கத்தில் உறுப்பினர்களைச் சேர்க்கலாம், ஒப்புதலுடன் மட்டுமே தகவல் பகிரப்படும், எப்போது வேண்டுமானாலும் அணுகலை ரத்து செய்யலாம்.' : 'In Family Healthcare you can add members, share information only with explicit consent, follow their reminders and revoke access any time.', 'Open family dashboard', '/family')
    case 'preventive': {
      const r = nav('preventive', detected, trail, provided, ta ? 'தினசரி நலக் குறிப்புகள்: 8 டம்ளர் தண்ணீர் (மருத்துவர் வேறுவிதமாகச் சொல்லாவிட்டால்), வாரத்தில் 150 நிமிடம் மிதமான உடற்பயிற்சி, 7–8 மணி நேர தூக்கம், வழக்கமான பரிசோதனைகள். தடுப்பு சுகாதாரப் பக்கத்தில் இலக்குகளை அமைக்கலாம்.' : 'Daily wellness basics: drink water regularly (unless your doctor has limited fluids), aim for about 150 minutes of moderate activity a week (WHO), 7–8 hours of sleep, and routine check-ups. Set goals and reminders in Preventive Health.', 'Open preventive health', '/preventive')
      r.why!.sources = [SRC.WHO_FS, SRC.MOHFW]; return r
    }
    case 'knowledge': return knowledgeAgent(text, detected, trail, provided)
    case 'diagnosis': {
      const r = base('symptom', trail, detected, null)
      r.text = ta ? 'உங்களுக்கு என்ன நோய் என்று என்னால் கூற முடியாது – அதற்கு மருத்துவர் பரிசோதனை தேவை. உங்கள் அறிகுறிகளைச் சேகரித்து மருத்துவரிடம் காட்ட ஒரு சுருக்கம் தயாரிக்க உதவுகிறேன்.' : 'I can’t tell you what illness you have – that needs a doctor’s examination and sometimes tests. I can collect your symptoms and prepare a summary to show a doctor.'
      r.actions = [{ label: 'Start symptom check', to: '/symptoms' }, { label: 'Find a hospital', to: '/hospitals' }]
      r.why = why({ provided, extracted: ['Request for a diagnosis'], meaning: 'Diagnosis requires examination by a qualified professional.', uncertain: ['No examination or tests available to the app.'], sources: [SRC.MOHFW, SRC.ESANJ] })
      return r
    }
    default: {
      const r = base('orchestrator', trail, detected, null)
      r.text = ta ? 'நான் உதவக்கூடியவை: அறிகுறிகளைச் சேகரித்தல், மருந்துச்சீட்டு ஸ்கேன், மருந்து நினைவூட்டல், அறிக்கை விளக்கம், அருகிலுள்ள மருத்துவமனை, சந்திப்புக் கோரிக்கை, சுகாதாரக் கல்வி. உதாரணம்: "எனக்கு இரண்டு நாட்களாக காய்ச்சல் இருக்கிறது."' : 'I can help you: describe symptoms, scan a prescription, set medicine reminders, explain a lab report, find nearby hospitals, prepare an appointment request, or learn about a health topic. Try: “I have had fever for two days.”'
      r.secondary = ta ? 'Tell me your health concern in any language.' : 'உங்கள் உடல்நலக் கேள்வியை உங்கள் மொழியில் சொல்லுங்கள்.'
      r.why = why({ provided, extracted: ['No specific health intent recognised'], meaning: 'The request did not match a specific agent, so I am showing what I can do.', uncertain: ['Your exact need is unclear.'], sources: [SRC.MOHFW] })
      if (['te', 'ml', 'kn'].includes(detected) || ['te', 'ml', 'kn'].includes(ctx.uiLang)) r.secondary = `Full replies in ${LANG_LABEL[detected === 'en' ? ctx.uiLang : detected]} need the AI language service (LLM / BHASHINI) to be configured. Showing English for now.`
      return r
    }
  }
}

type Intent = 'dose-change' | 'bp' | 'reminder' | 'symptom' | 'prescription' | 'report' | 'hospital' | 'appointment' | 'caregiver' | 'preventive' | 'knowledge' | 'diagnosis' | 'general'
function classify(t: string): Intent {
  if (/(increase|decrease|reduce|double|stop|change|skip)\s*(my\s*|the\s*)?(dose|dosage|tablet|medicine|insulin)|(அளவை|டோஸ்)\s*(கூட்ட|குறைக்க|மாற்ற)|மருந்தை\s*நிறுத்த|mathirai(ya)?\s*niruth/i.test(t)) return 'dose-change'
  if (/(\d{2,3})\s*[/\\]\s*(\d{2,3})/.test(t) && /bp|pressure|அழுத்த|பிபி|b\.p/i.test(t)) return 'bp'
  if (/(\d{2,3})\s*[/\\]\s*(\d{2,3})/.test(t) && /normal|irukku|is\s*it|இயல்பா/i.test(t)) return 'bp'
  if (/remind|reminder|நினைவூட்ட|ninaivu|alarm|verified\s*prescription|medicine\s+[a-z0-9]+\s*[-–—,]|[-–—]\s*(one|1|two|2|half)\s*(tablet|tab|capsule)/i.test(t)) return 'reminder'
  if (/do\s*i\s*have|what\s*disease|is\s*it\s*(dengue|cancer|covid|typhoid|malaria)|diagnos|என்ன\s*நோய்/i.test(t)) return 'diagnosis'
  if (/prescription|மருந்துச்சீட்டு|மருந்து\s*சீட்டு|scan|\brx\b|chit/i.test(t)) return 'prescription'
  if (/report|lab\s*test|blood\s*test|test\s*result|hba1c|அறிக்கை|ரிப்போர்ட்|haemoglobin|hemoglobin|creatinine|thyroid|tsh/i.test(t)) return 'report'
  if (/appointment|book\s*(a\s*)?(doctor|slot|visit)|சந்திப்பு|அப்பாயின்ட்மென்ட்|token/i.test(t)) return 'appointment'
  if (/hospital|clinic|\bphc\b|health\s*cent|near\s*me|nearby|மருத்துவமனை|ஆஸ்பத்திரி|aspathri|hospital\s*enga/i.test(t)) return 'hospital'
  if (extractSymptoms(t).length) return 'symptom'
  if (/symptom|அறிகுறி|not\s*feeling\s*well|feel\s*sick|udambu\s*sari\s*illa|உடம்பு\s*சரியில்லை/i.test(t)) return 'symptom'
  if (/family|caregiver|mother|father|amma|appa|grand|குடும்ப|அம்மா|அப்பா|பாட்டி|தாத்தா|பராமரிப்/i.test(t)) return 'caregiver'
  if (/water|hydrat|sleep|exercise|walk|steps|check.?up|wellness|தண்ணீர்|தூக்கம்|உடற்பயிற்சி|நடை/i.test(t)) return 'preventive'
  if (retrieve(t).length) return 'knowledge'
  return 'general'
}
function agentFor(i: Intent) {
  return ({ 'dose-change': 'medication', bp: 'knowledge', reminder: 'medication', symptom: 'symptom', prescription: 'prescription', report: 'report', hospital: 'hospital', appointment: 'appointment', caregiver: 'caregiver', preventive: 'preventive', knowledge: 'knowledge', diagnosis: 'symptom', general: 'orchestrator' } as Record<Intent, string>)[i]
}
function nav(agent: string, detected: DetectedLang, trail: AgentStep[], provided: string[], text: string, label: string, to: string): AgentResult {
  const r = base(agent, trail, detected, null)
  r.text = text; r.actions = [{ label, to }]
  r.why = why({ provided, extracted: [`Intent recognised: ${AGENTS[agent].name}`], meaning: 'Routing you to the right tool for this task.', uncertain: [], sources: [SRC.MOHFW] })
  return r
}

// ---------- Symptom agent ----------
function startSymptom(text: string, detected: DetectedLang, ctx: OrchestrateCtx, trail: AgentStep[], provided: string[]): AgentResult {
  const sy = extractSymptoms(text)
  const ta = isTa(detected)
  const data: Partial<SymptomSummary> = {}
  if (sy.length) data.main = sy.map(([, en, t]) => (ta ? `${t} (${en})` : en)).join(', ')
  const dur = extractDuration(text); if (dur) data.duration = dur
  const tmp = /fever|காய்ச்சல்|kaichal/i.test(text) ? extractTemp(text.replace(/\d+\s*(days?|naal|நாட்)/gi, '')) : ''; if (tmp) data.temperature = tmp
  const session: SymptomSession = { kind: 'symptom', data, asking: null, lang: detected }
  const nf = nextField(data, ctx.profile)
  session.asking = nf
  const r = base('symptom', [...trail, { agent: 'symptom', note: `Extracted: ${[data.main && `symptom=${sy.map((s) => s[1]).join('/')}`, dur && `duration=${dur}`].filter(Boolean).join(', ') || 'nothing yet'}; asking one question at a time` }], detected, session)
  const isFever = sy.some(([, en]) => en === 'Fever')
  let q = nf ? qText(nf, detected) : ''
  if (isFever && nf === 'temperature' && dur) {
    const durTa = durTamil(dur)
    q = ta ? `உங்களுக்கு ${durTa} காய்ச்சல் இருக்கிறதா? உங்கள் உடல் வெப்பநிலை எவ்வளவு?` : detected === 'hi' ? `आपको ${dur.replace(/(\d+) days?/, '$1 दिन').replace(/(\d+) weeks?/, '$1 हफ़्ते')} से बुखार है? आपका नापा हुआ तापमान कितना है?` : `You have had fever for ${dur}? What is your measured temperature?`
  }
  r.askedField = nf || undefined
  r.text = isFever ? `${q}\n\n${ta ? feverInfoTa : detected === 'hi' ? feverInfoHi : feverInfoEn}` : q
  r.secondary = detected === 'hi' ? (nf ? Q[nf].en : undefined) : isFever ? (ta ? `Understood: fever${dur ? ` for ${dur}` : ''}. What is your measured temperature? Seek care quickly if warning signs appear.` : '') : (ta ? (nf ? Q[nf].en : '') : '')
  r.understood = detected !== 'en' ? `Fever${dur ? ` for ${dur}` : ''}`.replace(/^Fever/, sy.map((s) => s[1]).join(', ') || 'Health concern') : undefined
  r.why = why({
    provided, extracted: [sy.length ? `Symptom(s): ${sy.map((s) => s[1]).join(', ')}` : 'Symptom not yet clear', dur ? `Duration: ${dur}` : 'Duration: not stated', `Language: ${LANG_LABEL[detected]}`],
    meaning: isFever ? 'Fever is a common sign that the body is fighting an infection or another illness. Many causes are mild, but some (like dengue or malaria, common in India) need testing by a doctor.' : 'I will collect your symptoms step by step and prepare a summary you can show a doctor.',
    uncertain: ['Measured temperature', 'Other symptoms and warning signs', 'Cause cannot be known without examination'],
    whyConsult: 'A doctor can examine you and order tests if needed. A fever lasting more than 3 days or with warning signs needs prompt care.',
    sources: [SRC.WHO_FS, SRC.MOHFW, SRC.NHS],
  })
  r.actions = [{ label: 'Find a doctor nearby', to: '/hospitals' }]
  return r
}
function durTamil(d: string) {
  const m = d.match(/(\d+) (day|week|hour|month)/); if (!m) return ''
  const n = +m[1]; const nTa: Record<number, string> = { 1: 'ஒரு', 2: 'இரண்டு', 3: 'மூன்று', 4: 'நான்கு', 5: 'ஐந்து' }
  const u = { day: 'நாட்களாக', week: 'வாரங்களாக', hour: 'மணி நேரமாக', month: 'மாதங்களாக' }[m[2] as 'day']
  return `${nTa[n] || n} ${n === 1 ? u.replace('நாட்களாக', 'நாளாக') : u}`
}
function continueSymptom(text: string, s: SymptomSession, ctx: OrchestrateCtx, trail: AgentStep[], provided: string[]): AgentResult {
  const data = { ...s.data }
  const f = s.asking
  const ta = isTa(s.lang)
  if (f) {
    let v = text
    if (f === 'duration') v = extractDuration(text) || text
    if (f === 'temperature') v = /not\s*measured|didn'?t|no|illa|இல்லை|அளக்கவில்லை|தெரியாது/i.test(text) && !extractTemp(text) ? 'Not measured' : extractTemp(text) || `As described: ${text}`
    if (f === 'severity') v = /severe|kadumai|கடுமை|romba|அதிக/i.test(text) ? 'Severe' : /moderate|mitham|மிதமான/i.test(text) ? 'Moderate' : /mild|lesa|லேசான|konjam/i.test(text) ? 'Mild' : text
    if (SKIP.test(text.trim())) v = f === 'medications' || f === 'associated' ? 'None reported' : 'Not provided'
    if (f === 'main') { const sy = extractSymptoms(text); if (sy.length) v = sy.map((x) => x[1]).join(', ') }
    ;(data as Record<string, string>)[f] = v
  }
  const nf = nextField(data, ctx.profile)
  let extra = ''
  if (f === 'temperature' && data.temperature && /°/.test(data.temperature) && tempF(data.temperature) >= 103) extra = ta ? '⚠️ இது அதிக காய்ச்சல். இன்றே மருத்துவரைப் பாருங்கள்.\n\n' : '⚠️ That is a high temperature. Please see a doctor today.\n\n'
  if (nf) {
    const session: SymptomSession = { ...s, data, asking: nf }
    const r = base('symptom', [...trail, { agent: 'symptom', note: `Recorded ${FIELD_LABEL[f || 'main']}; next question: ${FIELD_LABEL[nf]}` }], s.lang, session)
    r.askedField = nf
    r.text = extra + qText(nf, s.lang)
    r.secondary = ta || s.lang === 'hi' ? Q[nf].en : undefined
    r.why = why({ provided, extracted: Object.entries(data).map(([k, v]) => `${FIELD_LABEL[k]}: ${v}`), meaning: 'Collecting one detail at a time to build a clear summary for a healthcare professional.', uncertain: ['Remaining questions not yet answered'], sources: [SRC.MOHFW, SRC.NHS] })
    return r
  }
  const summary = buildSummary(data, s.lang)
  const r = base('symptom', [...trail, { agent: 'symptom', note: 'All questions done → structured clinical summary prepared (no diagnosis)' }], s.lang, null)
  r.summary = summary
  r.text = extra + (ta ? 'நன்றி. உங்கள் அறிகுறிச் சுருக்கம் கீழே உள்ளது. சரிபார்த்து உறுதிப்படுத்திய பின் சேமிக்கலாம், பதிவிறக்கலாம் அல்லது மருத்துவரிடம் பகிரலாம். இது நோயறிதல் அல்ல.' : 'Thank you. Your symptom summary is below. Please check it – after you confirm, you can save it, download it, or share it with a healthcare professional. This is not a diagnosis.')
  r.actions = [{ label: 'Find a doctor nearby', to: '/hospitals' }, { label: 'Request appointment', to: '/appointment' }]
  r.why = why({ provided, extracted: Object.entries(data).map(([k, v]) => `${FIELD_LABEL[k]}: ${v}`), meaning: 'A structured summary helps a doctor understand your problem quickly.', uncertain: summary.unanswered.length ? summary.unanswered : ['Cause of symptoms (needs examination)'], sources: [SRC.MOHFW, SRC.ESANJ] })
  return r
}

// ---------- BP (Knowledge + Symptom follow-up) ----------
function bpBand(sys: number, dia: number) {
  if (sys >= 180 || dia >= 120) return { k: 'very-high', en: 'very high', ta: 'மிக அதிகம்' }
  if (sys >= 140 || dia >= 90) return { k: 'high', en: 'higher than the commonly used limit of 140/90', ta: 'பொதுவாகப் பயன்படுத்தப்படும் 140/90 அளவை விட அதிகம்' }
  if (sys >= 130 || dia >= 80) return { k: 'elevated', en: 'slightly above the ideal range (below 130/80)', ta: 'சிறந்த அளவை (130/80-க்குக் கீழ்) விட சற்று அதிகம்' }
  if (sys < 90 || dia < 60) return { k: 'low', en: 'on the low side (below 90/60)', ta: 'குறைவாக உள்ளது (90/60-க்குக் கீழ்)' }
  return { k: 'normal', en: 'within the commonly used normal range', ta: 'பொதுவான இயல்பு அளவுக்குள் உள்ளது' }
}
function startBp(text: string, detected: DetectedLang, trail: AgentStep[], provided: string[]): AgentResult {
  const m = text.match(/(\d{2,3})\s*[/\\]\s*(\d{2,3})/)!
  const sys = +m[1], dia = +m[2]
  const b = bpBand(sys, dia)
  const session: BpSession = { kind: 'bp', sys, dia, lang: detected }
  const r = base('knowledge', [...trail, { agent: 'knowledge', note: `Retrieved: Blood pressure awareness (WHO / ICMR / NHS) – reading ${sys}/${dia} → ${b.k}` }, { agent: 'symptom', note: 'Asking about symptoms and measurement context; emergency triage stays active' }], detected, session)
  const tanglish = detected === 'tanglish'
  r.understood = tanglish ? `“My BP is ${sys}/${dia}. Is this normal?”` : undefined
  const enTxt = `Your reading of ${sys}/${dia} mmHg is ${b.en}. A single reading is not a diagnosis – BP changes with activity, stress, pain, caffeine and how it was measured.${b.k === 'very-high' ? ' A reading this high needs medical attention today.' : b.k === 'high' ? ' Please get it rechecked and discuss it with a doctor (for example at your nearest PHC) within the next few days.' : ''}\n\nTo understand better: Was it measured after sitting quietly for 5 minutes? Is this one reading or several? And right now, do you have any chest pain, breathlessness, severe headache, weakness on one side, or blurred vision?`
  const taTxt = `உங்கள் BP ${sys}/${dia} mmHg – இது ${b.ta}. ஒரு முறை அளந்தது நோயறிதல் அல்ல – உடற்பயிற்சி, மன அழுத்தம், வலி, காபி, அளக்கும் முறை ஆகியவற்றால் மாறும்.${b.k === 'very-high' ? ' இவ்வளவு அதிகம் என்றால் இன்றே மருத்துவரைப் பாருங்கள்.' : b.k === 'high' ? ' மீண்டும் அளந்து, சில நாட்களுக்குள் மருத்துவரிடம் (அருகிலுள்ள ஆரம்ப சுகாதார நிலையம்) காட்டுங்கள்.' : ''}\n\n5 நிமிடம் அமைதியாக அமர்ந்த பின் அளந்தீர்களா? இப்போது நெஞ்சு வலி, மூச்சுத் திணறல், கடும் தலைவலி, ஒருபக்க பலவீனம், பார்வை மங்கல் ஏதேனும் உள்ளதா?`
  r.text = tanglish || detected === 'en' ? enTxt : taTxt
  r.secondary = tanglish || detected === 'en' ? taTxt : enTxt
  if (tanglish) r.tanglish = `Ungal BP ${sys}/${dia} – idhu ${b.k === 'high' ? 'normal alavai vida adhigam' : b.k === 'normal' ? 'normal range-la irukku' : b.en}. Oru reading mattum diagnosis illa. Ippo nenju vali, moochu thinaral, romba thalai vali, oru pakkam balaveenam, kann mangal edhavadhu irukka?`
  r.urgent = b.k === 'very-high'
  r.actions = [{ label: 'Find a PHC / hospital', to: '/hospitals' }, { label: 'Learn about BP', to: '/education#bp' }]
  r.why = why({
    provided, extracted: [`Blood pressure: ${sys}/${dia} mmHg (user-entered)`, `Language: ${LANG_LABEL[detected]}`],
    meaning: `Many guidelines (including those used in India) consider readings at or above 140/90 on repeated measurements as high blood pressure. Your single reading is ${b.en}.`,
    uncertain: ['How and when it was measured', 'Whether readings are repeated', 'Symptoms, age, other conditions and medicines'],
    whyConsult: 'Only a doctor can confirm high blood pressure (with repeated readings) and decide on treatment.', sources: [SRC.WHO_FS, SRC.ICMR, SRC.NHS],
  })
  return r
}
function continueBp(text: string, s: BpSession, trail: AgentStep[], provided: string[]): AgentResult {
  const ta = isTa(s.lang) && s.lang !== 'tanglish'
  const r = base('symptom', [...trail, { agent: 'symptom', note: 'BP follow-up answer recorded; no emergency symptoms reported' }], s.lang, null)
  r.text = ta ? `நன்றி. அபாய அறிகுறிகள் இல்லை என்பது நல்லது. ஓய்வாக அமர்ந்து மீண்டும் அளந்து, அளவுகளைக் குறித்துக்கொள்ளுங்கள். ${s.sys}/${s.dia} போன்ற அளவுகளை மருத்துவரிடம் காட்டுங்கள் – அவரே உறுதி செய்து சிகிச்சை முடிவெடுப்பார். நெஞ்சு வலி, மூச்சுத் திணறல், கடும் தலைவலி, பலவீனம் வந்தால் உடனே 112.`
    : `Thank you. It’s reassuring that you have no warning symptoms. Rest, recheck your BP after sitting quietly for 5 minutes, and note the readings. Please show readings like ${s.sys}/${s.dia} to a doctor or your nearest PHC – they will confirm with repeated measurements and decide if any treatment is needed. If chest pain, breathlessness, severe headache or weakness appear, call 112 immediately.`
  r.actions = [{ label: 'Set a BP check reminder', to: '/preventive' }, { label: 'Find a PHC / hospital', to: '/hospitals' }]
  r.why = why({ provided, extracted: [`BP ${s.sys}/${s.dia} (user-entered)`, `Your answer: ${text.slice(0, 80)}`], meaning: 'Without warning symptoms, the safe next step is repeat measurement and a doctor review.', uncertain: ['Measurement accuracy', 'Your full medical history'], sources: [SRC.WHO_FS, SRC.ICMR] })
  return r
}

// ---------- Medication agent ----------
export function parseReminder(t: string): Partial<ReminderDraft> & { missing: string[] } {
  const parts = t.split(/\s*[-–—,;]\s*/).map((p) => p.trim()).filter(Boolean)
  const out: Partial<ReminderDraft> & { missing: string[] } = { missing: [] }
  const nameM = t.match(/(?:medicine|tab\.?|tablet|cap\.?|capsule|syrup|syp\.?)\s+([A-Za-z0-9][\w-]*(?:\s+\d+\s*(?:mg|ml|mcg))?)/i)
  out.name = nameM ? (/^medicine/i.test(nameM[0]) ? `Medicine ${nameM[1]}` : nameM[0]) : parts.length > 1 && !/remind/i.test(parts[0]) ? parts[0] : ''
  const doseM = t.match(/\b(one|two|half|1|2|½|ஒரு|ஒன்று|இரண்டு|அரை)\s*(tablets?|tabs?|capsules?|ml|spoons?|மாத்திரை)/i)
  out.dosage = doseM ? doseM[0].replace(/^one\b/i, '1').replace(/^two\b/i, '2').replace(/^half\b/i, '½') : ''
  const times: [RegExp, string, string][] = [[/morning|kaalai|காலை/i, '08:00', 'Morning'], [/afternoon|noon|madhiyam|மதியம்/i, '13:00', 'Afternoon'], [/evening|maalai|மாலை/i, '18:00', 'Evening'], [/night|bed\s*time|iravu|இரவு/i, '21:00', 'Night']]
  const at = t.match(/\b(\d{1,2})[:.](\d{2})\s*(am|pm)?/i)
  const tm = times.find(([re]) => re.test(t))
  if (at) { let h = +at[1]; if (at[3]?.toLowerCase() === 'pm' && h < 12) h += 12; if (at[3]?.toLowerCase() === 'am' && h === 12) h = 0; out.time = `${String(h).padStart(2, '0')}:${at[2]}`; out.timeLabel = tm ? tm[2] : 'As stated'; out.frequency = tm ? `Once daily – ${tm[2].toLowerCase()}` : 'Once daily' }
  else if (tm) { out.time = tm[1]; out.timeLabel = tm[2]; out.frequency = `Once daily – ${tm[2].toLowerCase()}` }
  out.timing = /after\s*food|saapittu\s*pinn|சாப்பிட்ட\s*பின்/i.test(t) ? 'After food' : /before\s*food|empty\s*stomach|சாப்பிடும்\s*முன்/i.test(t) ? 'Before food' : ''
  const dur = extractDuration(t); out.duration = dur
  if (!out.name) out.missing.push('medicine name')
  if (!out.dosage) out.missing.push('dosage')
  if (!out.time) out.missing.push('time of day')
  return out
}
function medicationAgent(text: string, detected: DetectedLang, trail: AgentStep[], provided: string[]): AgentResult {
  const p = parseReminder(text)
  const ta = isTa(detected) && detected !== 'tanglish'
  const r = base('medication', [...trail, { agent: 'medication', note: p.missing.length ? `Missing: ${p.missing.join(', ')} – will not guess` : 'Instruction parsed; awaiting your confirmation before creating reminder' }], detected, null)
  if (p.missing.length) {
    r.text = ta ? `நினைவூட்டலை உருவாக்க ${p.missing.join(', ')} தெளிவாக இல்லை. நான் ஊகிக்க மாட்டேன் – உங்கள் மருந்துச்சீட்டில் உள்ளபடி சொல்லுங்கள், அல்லது மருந்தாளர் / மருத்துவரிடம் கேளுங்கள்.` : `To create a reminder I need the ${p.missing.join(', ')} exactly as written on your prescription. I won’t guess – if unsure, please check with your pharmacist or the prescribing doctor.`
    r.actions = [{ label: 'Add reminder manually', to: '/reminders' }, { label: 'Scan prescription', to: '/prescription' }]
    r.why = why({ provided, extracted: Object.entries(p).filter(([k, v]) => k !== 'missing' && v).map(([k, v]) => `${k}: ${v}`), meaning: 'Reminders are created only from complete, confirmed instructions.', uncertain: p.missing, whyConsult: 'Your pharmacist or doctor can clarify unclear instructions.', sources: [SRC.MOHFW] })
    return r
  }
  const draft: ReminderDraft = { name: p.name!, dosage: p.dosage!, frequency: p.frequency || 'Once daily', timing: p.timing || '', duration: p.duration || '', time: p.time!, timeLabel: p.timeLabel || '' }
  r.reminderDraft = draft
  r.text = ta ? `உறுதிப்படுத்துங்கள்: ${draft.name} – ${draft.dosage} – ${draft.timeLabel} (${draft.time}). உங்கள் சரிபார்க்கப்பட்ட மருந்துச்சீட்டில் உள்ளபடியே இது சரியா? "உறுதிசெய்து நினைவூட்டல் உருவாக்கு" அழுத்துங்கள்.`
    : `Please confirm: ${draft.name} – ${draft.dosage} – ${draft.timeLabel.toLowerCase()} (reminder at ${draft.time}, you can change the time). Food instruction: ${draft.timing || 'not specified, so none added'}. Is this exactly as written in your verified prescription?`
  r.secondary = ta ? undefined : `உறுதிப்படுத்துங்கள்: ${draft.name} – ${draft.dosage.replace('tablet', 'மாத்திரை')} – ${draft.timeLabel === 'Morning' ? 'காலை' : draft.timeLabel} (${draft.time}).`
  r.why = why({ provided, extracted: [`Medicine: ${draft.name}`, `Dosage: ${draft.dosage}`, `Time of day: ${draft.timeLabel} → default reminder ${draft.time}`, `Food instruction: ${draft.timing || 'not specified'}`], meaning: 'This creates a reminder only – it does not change or recommend any treatment.', uncertain: [draft.duration ? '' : 'Duration not stated – reminder repeats daily until you stop it', draft.timing ? '' : 'Before/after food not stated – not added'].filter(Boolean), whyConsult: 'If any instruction is unclear, ask your pharmacist or the prescribing clinician.', sources: [SRC.MOHFW] })
  return r
}

// ---------- Knowledge engine (RAG over local verified snippets) ----------
function knowledgeAgent(text: string, detected: DetectedLang, trail: AgentStep[], provided: string[]): AgentResult {
  const hits = retrieve(text)
  const t = hits[0]
  const ta = isTa(detected)
  const r = base('knowledge', [...trail, { agent: 'knowledge', note: `RAG: retrieved ${hits.length} topic(s): ${hits.map((h) => h.en).join(', ')} · freshness: ${t.prepared}` }], detected, null)
  r.text = (ta ? `${t.ta}:\n• ` + t.pointsTa.slice(0, 4).join('\n• ') : `${t.en}:\n• ` + t.pointsEn.slice(0, 4).join('\n• '))
  r.secondary = ta ? `${t.en}: ${t.pointsEn[0]}` : `${t.ta}: ${t.pointsTa[0]}`
  r.actions = [{ label: `Read: ${t.en}`, to: `/education#${t.id}` }]
  r.why = why({ provided, extracted: [`Topic matched: ${t.en}`], meaning: 'General health education retrieved from the app’s curated library – not personal medical advice.', uncertain: ['How this applies to you personally'], whyConsult: 'A healthcare professional can advise based on your own health.', sources: t.sources })
  return r
}
