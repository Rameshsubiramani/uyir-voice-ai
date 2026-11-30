import type { LabRow } from './types'

export interface RxField { value: string; needs: boolean }
export interface RxMed { id: string; raw: string; name: RxField; strength: RxField; dosage: RxField; frequency: RxField; timing: RxField; duration: RxField; lowConfidence: boolean; confirmed: boolean; time: string }
export interface RxParse { doctor: RxField; date: RxField; meds: RxMed[]; ignoredInstructions: boolean }

const f = (v: string | undefined | null): RxField => ({ value: (v || '').trim(), needs: !v || !v.trim() })
const FREQ_WORDS: [RegExp, string][] = [[/\b([01½])\s*-\s*([01½])\s*-\s*([01½])\b/, ''], [/once\s*(a\s*)?daily|\bOD\b/i, 'Once daily'], [/twice\s*(a\s*)?daily|\bBD\b|\bBID\b/i, 'Twice daily'], [/three\s*times\s*(a\s*)?day|thrice|\bTDS\b|\bTID\b/i, 'Three times a day'], [/four\s*times|\bQID\b/i, 'Four times a day'], [/at\s*night|\bHS\b|bed\s*time/i, 'At night'], [/\bSOS\b|as\s*needed/i, 'Only when needed (SOS)']]

export function suggestedTimes(freq: string): string[] {
  const m = freq.match(/([01½])\s*-\s*([01½])\s*-\s*([01½])/)
  if (m) return [m[1] !== '0' ? '08:00' : '', m[2] !== '0' ? '13:00' : '', m[3] !== '0' ? '21:00' : ''].filter(Boolean)
  if (/once/i.test(freq)) return ['08:00']
  if (/twice/i.test(freq)) return ['08:00', '20:00']
  if (/three/i.test(freq)) return ['08:00', '14:00', '20:00']
  if (/night/i.test(freq)) return ['21:00']
  return []
}

export function parsePrescription(lines: { text: string; confidence: number }[]): RxParse {
  const all = lines.map((l) => l.text).join('\n')
  const doc = all.match(/Dr\.?\s*[A-Z][\w.\s]{2,40}?(?=,|\n|$|MBBS|MD)/)
  const date = all.match(/\b(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})\b/)
  const meds: RxMed[] = []
  for (const l of lines) {
    const t = l.text.replace(/[|]/g, ' ').trim()
    const body = t.replace(/^\d+\s*[.,)]\s*/, '').trim()
    const isMed = /^(tab|cap|syp|syr|inj|oint|drops?|tablet|capsule|syrup|medicine)\b/i.test(body) || /\b(tab|cap|syp|syr)\.?\s+[A-Z]/i.test(t) || (/^\d+\s*[.,)]\s*\S/.test(t) && /mg|ml|tablet|medicine/i.test(t))
    if (!isMed || body.length < 3) continue
    const strength = body.match(/\b\d+(\.\d+)?\s*(mg|ml|mcg|g|iu|%)\b/i)
    const name = body.replace(/^(tab|cap|syp|syr|inj|tablet|capsule|syrup)\.?\s*/i, '').split(/\s*-\s*|\s+\d/)[0]
    const dosage = body.match(/\b(\d+|one|two|half|½)\s*(tablets?|tabs?|capsules?|ml|spoons?|drops?)\b/i)
    let freq = ''
    for (const [re, label] of FREQ_WORDS) { const m = body.match(re); if (m) { freq = label || m[0].replace(/\s/g, ''); break } }
    const timing = body.match(/before\s*food|after\s*food|empty\s*stomach|with\s*food|\bAC\b|\bPC\b/i)
    const dur = body.match(/\b\d+\s*(days?|weeks?|months?)\b/i)
    const low = l.confidence < 70 || /\?|\.{3}|…/.test(body)
    const med: RxMed = {
      id: Math.random().toString(36).slice(2, 9), raw: t, name: f(name), strength: f(strength?.[0]), dosage: f(dosage?.[0]), frequency: f(freq),
      timing: f(timing?.[0]), duration: f(dur?.[0]), lowConfidence: low, confirmed: false, time: suggestedTimes(freq)[0] || '',
    }
    if (low) for (const k of ['name', 'strength', 'dosage', 'frequency', 'timing', 'duration'] as const) med[k].needs = true
    if (med.name.value.length < 2) med.name.needs = true
    meds.push(med)
  }
  return { doctor: f(doc?.[0]), date: f(date?.[1]), meds, ignoredInstructions: false }
}

const num = (s: string) => parseFloat(s.replace(',', '.'))
export function parseLabReport(text: string): { rows: LabRow[]; date: string; lab: string } {
  const rows: LabRow[] = []
  const date = text.match(/Date\s*[:\-]?\s*(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})/i)?.[1] || ''
  const lab = text.split('\n').map((l) => l.trim()).find((l) => /lab|diagnostic|hospital|clinic/i.test(l) && l.length < 60) || 'Lab (from document)'
  for (const line0 of text.split('\n')) {
    const line = line0.replace(/[|]/g, ' ').replace(/\s+/g, ' ').trim()
    const m = line.match(/^([A-Za-z][A-Za-z0-9 ()./,-]{1,40}?)\s+([<>]?\d+(?:[.,]\d+)?)\s*([a-zA-Zµμ%/0-9^.]+(?:\/[a-zA-Z0-9]+)?)?\s*(.*)$/)
    if (!m) continue
    const test = m[1].trim().replace(/\bHbA[lI|]c\b/i, 'HbA1c'); if (/^(date|age|patient|page|ref|reg|test|sample|phone|tel)/i.test(test)) continue
    const raw = m[2]; const value = num(raw.replace(/[<>]/, ''))
    let unit = (m[3] || '').trim(); let rest = (m[4] || '').trim()
    if (/^\d/.test(unit) && !rest) { rest = unit; unit = '' }
    let low: number | null = null, high: number | null = null, range = ''
    const r1 = rest.match(/(\d+(?:[.,]\d+)?)\s*(?:-|–|to)\s*(\d+(?:[.,]\d+)?)/)
    const r2 = rest.match(/^(<|less than|upto|up to|≤)\s*(\d+(?:[.,]\d+)?)/i)
    const r3 = rest.match(/^(>|more than|≥)\s*(\d+(?:[.,]\d+)?)/i)
    if (r1) {
      low = num(r1[1]); high = num(r1[2]); range = `${r1[1]} - ${r1[2]}`
      // OCR often drops decimal points ("4.0 - 5.6" → "40 - 56"). If the value has a decimal and the integer range is ~10x off, re-read it and ask the user to check.
      if (/[.,]/.test(raw) && !/[.,]/.test(r1[1] + r1[2]) && low >= 10 && value < low / 4 && value * 10 >= low / 2) {
        low = low / 10; high = high / 10; range = `${low} - ${high} (decimal re-read from "${r1[1]} - ${r1[2]}" – check original)`
      }
    }
    else if (r2) { high = num(r2[2]); range = `< ${r2[2]}` }
    else if (r3) { low = num(r3[2]); range = `> ${r3[2]}` }
    if (!unit && !range) continue
    const status: LabRow['status'] = !range || isNaN(value) ? 'unknown' : high !== null && value > high ? 'high' : low !== null && value < low ? 'low' : 'in'
    rows.push({ test, value: isNaN(value) ? null : value, raw, unit, range: range || 'Not printed on report', low, high, status })
  }
  return { rows, date, lab }
}

export interface TestInfo { en: string; ta: string; hi: string; q: string[] }
export const LAB_INFO: Record<string, TestInfo> = {
  haemoglobin: { en: 'Haemoglobin carries oxygen in your blood. Values below the printed range may mean anaemia; a doctor finds the cause.', ta: 'ஹீமோகுளோபின் இரத்தத்தில் ஆக்சிஜனைக் கொண்டு செல்கிறது. அச்சிடப்பட்ட வரம்பை விடக் குறைவாக இருந்தால் இரத்தசோகையாக இருக்கலாம்; காரணத்தை மருத்துவர் கண்டறிவார்.', hi: 'हीमोग्लोबिन खून में ऑक्सीजन ले जाता है। छपी सीमा से कम होने पर खून की कमी हो सकती है; कारण डॉक्टर बताएंगे।', q: ['Do I need iron or other tests to find the cause?', 'Should I change my diet?'] },
  glucose: { en: 'Blood glucose is the sugar level in your blood at the time of the test (fasting = after 8+ hours without food).', ta: 'இரத்த குளுக்கோஸ் என்பது பரிசோதனை நேரத்தில் இரத்தத்தில் உள்ள சர்க்கரை அளவு (வெறும் வயிறு = 8+ மணி நேரம் சாப்பிடாமல்).', hi: 'ब्लड ग्लूकोज़ जाँच के समय खून में शुगर का स्तर है (फास्टिंग = 8+ घंटे बिना खाए)।', q: ['Does this need a repeat test or HbA1c?', 'What lifestyle changes would help me?'] },
  hba1c: { en: 'HbA1c shows your average blood sugar over about the last 3 months.', ta: 'HbA1c கடந்த சுமார் 3 மாதங்களின் சராசரி இரத்த சர்க்கரை அளவைக் காட்டுகிறது.', hi: 'HbA1c पिछले लगभग 3 महीनों की औसत ब्लड शुगर दिखाता है।', q: ['What does my HbA1c mean for me?', 'How often should I repeat it?'] },
  cholesterol: { en: 'Cholesterol is a fat in the blood; high levels over time can affect heart health.', ta: 'கொலஸ்ட்ரால் இரத்தத்தில் உள்ள ஒரு கொழுப்பு; நீண்ட காலம் அதிகமாக இருந்தால் இதயத்தைப் பாதிக்கலாம்.', hi: 'कोलेस्ट्रॉल खून में एक वसा है; लंबे समय तक अधिक रहने से दिल पर असर हो सकता है।', q: ['Do I need a full lipid profile?', 'What is my overall heart risk according to you?'] },
  creatinine: { en: 'Creatinine is a waste product cleared by the kidneys; it helps doctors check kidney function.', ta: 'கிரியேட்டினின் சிறுநீரகங்களால் வெளியேற்றப்படும் கழிவுப்பொருள்; சிறுநீரகச் செயல்பாட்டை அறிய உதவும்.', hi: 'क्रिएटिनिन किडनी द्वारा साफ़ किया जाने वाला अपशिष्ट है; इससे किडनी की कार्यक्षमता देखी जाती है।', q: ['Is my kidney function normal for my age?'] },
  tsh: { en: 'TSH controls the thyroid gland; it is used to check thyroid function.', ta: 'TSH தைராய்டு சுரப்பியைக் கட்டுப்படுத்துகிறது; தைராய்டு செயல்பாட்டைப் பார்க்கப் பயன்படுகிறது.', hi: 'TSH थायरॉयड ग्रंथि को नियंत्रित करता है; इससे थायरॉयड की जाँच होती है।', q: ['Do I need more thyroid tests?'] },
  vitamin: { en: 'Vitamin D helps bones and muscles. Low levels are common in India.', ta: 'வைட்டமின் D எலும்பு, தசைகளுக்கு உதவுகிறது. இந்தியாவில் குறைவு பொதுவானது.', hi: 'विटामिन D हड्डियों और मांसपेशियों के लिए ज़रूरी है। भारत में कमी आम है।', q: ['Do I need a supplement, and at what dose? (only your doctor should decide)'] },
}
export function labInfo(test: string): TestInfo {
  const k = test.toLowerCase()
  const key = /h(a)?emoglobin|\bhb\b/.test(k) ? 'haemoglobin' : /hba[1l]c|a1c/.test(k) ? 'hba1c' : /glucose|sugar|fbs|ppbs/.test(k) ? 'glucose' : /cholesterol|ldl|hdl|triglycer/.test(k) ? 'cholesterol' : /creatinine/.test(k) ? 'creatinine' : /tsh|thyroid/.test(k) ? 'tsh' : /vitamin/.test(k) ? 'vitamin' : ''
  return LAB_INFO[key] || { en: 'This test is not in the app’s explanation library yet. Please ask your doctor what it measures.', ta: 'இந்தப் பரிசோதனைக்கான விளக்கம் இன்னும் இல்லை. மருத்துவரிடம் கேளுங்கள்.', hi: 'इस जाँच की व्याख्या अभी उपलब्ध नहीं है। कृपया डॉक्टर से पूछें।', q: ['What does this test measure and what does my value mean?'] }
}
