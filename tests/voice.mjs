// Voice test-suite: TTS (device + online fallback), STT (mocked recognition), hands-free, voice in other pages.
// Usage: npm run build && node tests/voice.mjs [baseUrl]   (Chromium via Chrome + WebKit as a Safari proxy)
import { chromium, webkit } from 'playwright'
import { spawn } from 'node:child_process'
import fs from 'node:fs'

const OUT = process.env.OUT || '/workspace/uyir-release'
let base = process.argv[2]; let server
if (!base) { server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4191', '--strictPort'], { stdio: 'ignore' }); base = 'http://localhost:4191/'; await new Promise((r) => setTimeout(r, 2500)) }
const results = []
const ok = (name, cond, extra = '') => { results.push([cond ? 'PASS' : 'FAIL', name, String(extra).slice(0, 160)]); console.log(cond ? '✔' : '✘', name, String(extra).slice(0, 160)) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function mocks(cfg) {
  const W = window
  W.__speechLog = []; W.__cancelCount = 0; W.__playLog = []; W.__recStarts = 0; W.__recLangs = []; W.__transcripts = []; W.__nextError = null; W.__uttMs = cfg.uttMs || 40
  if (cfg.voices !== 'native') {
    const mk = (name, lang) => ({ name, lang, localService: true, default: false, voiceURI: name })
    const voices = cfg.voices ? [mk('Fake Tamil', 'ta-IN'), mk('Fake English (India)', 'en-IN'), mk('Fake Hindi', 'hi-IN')] : []
    let cur = null, timers = []
    const fake = {
      speaking: false, paused: false, pending: false, onvoiceschanged: null,
      getVoices: () => voices, addEventListener() {}, removeEventListener() {},
      speak(u) {
        if (!u.text.trim()) return
        W.__speechLog.push({ text: u.text, lang: u.lang, rate: u.rate, at: Date.now() })
        if (cfg.failDevice) { timers.push(setTimeout(() => u.onerror && u.onerror({ error: 'synthesis-failed' }), 30)); return }
        cur = u
        timers.push(setTimeout(() => { u.onstart && u.onstart(); timers.push(setTimeout(() => { if (cur === u) cur = null; u.onend && u.onend() }, W.__uttMs)) }, 10))
      },
      cancel() { W.__cancelCount++; timers.forEach(clearTimeout); timers = []; if (cur) { const u = cur; cur = null; u.onerror && u.onerror({ error: 'interrupted' }) } },
      pause() {}, resume() {},
    }
    Object.defineProperty(W, 'speechSynthesis', { value: fake, configurable: true })
  }
  if (!cfg.realPlay) {
    HTMLMediaElement.prototype.play = function () {
      const el = this
      if (el.src.startsWith('data:')) return Promise.resolve()
      W.__playLog.push({ src: el.src, rate: el.playbackRate })
      if (cfg.blockPlay) { const e = new Error('blocked'); e.name = 'NotAllowedError'; return Promise.reject(e) }
      setTimeout(() => el.dispatchEvent(new Event('ended')), cfg.playMs || 40)
      return Promise.resolve()
    }
  }
  if (cfg.stt === 'none') { delete W.SpeechRecognition; delete W.webkitSpeechRecognition }
  else if (cfg.stt !== 'native') {
    const res = (t, fin) => { const r = [{ transcript: t, confidence: 0.92 }]; r.isFinal = fin; return r }
    class FakeRec {
      constructor() { this.lang = ''; this.continuous = false; this.interimResults = false; this._ended = false }
      start() {
        W.__recStarts++; W.__recLangs.push(this.lang)
        const t = W.__transcripts.shift(); const err = W.__nextError; W.__nextError = null
        const end = () => { if (!this._ended) { this._ended = true; this.onend && this.onend() } }
        setTimeout(() => {
          this.onstart && this.onstart()
          if (err) { setTimeout(() => { this.onerror && this.onerror({ error: err }); end() }, 120); return }
          if (!t) { setTimeout(() => { this.onerror && this.onerror({ error: 'no-speech' }); end() }, 200); return }
          const half = t.split(' ').slice(0, Math.ceil(t.split(' ').length / 2)).join(' ')
          setTimeout(() => this.onresult && this.onresult({ resultIndex: 0, results: [res(half, false)] }), 120)
          setTimeout(() => { this.onresult && this.onresult({ resultIndex: 0, results: [res(t, true)] }); if (!this.continuous) end() }, 300)
        }, 20)
      }
      stop() { setTimeout(() => { if (!this._ended) { this._ended = true; this.onend && this.onend() } }, 10) }
      abort() { this.stop() }
    }
    W.SpeechRecognition = FakeRec; W.webkitSpeechRecognition = FakeRec
  }
}

async function newPage(browser, cfg = {}, viewport = { width: 1280, height: 860 }) {
  const ctx = await browser.newContext({ viewport })
  const p = await ctx.newPage()
  const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.errs = errs
  await p.addInitScript(mocks, { voices: true, stt: 'mock', ...cfg })
  await p.goto(base); await p.getByTestId('splash').waitFor()
  await p.getByTestId('lang-ta').waitFor({ timeout: 8000 }); await p.getByTestId('lang-ta').click(); await p.getByTestId('lang-continue').click()
  await p.getByTestId('guest').click(); await p.getByTestId('welcome-en').waitFor()
  await p.mouse.click(5, 300) // first user gesture (unlocks audio)
  return p
}
const go = async (p, hash) => { await p.goto(base + '#' + hash); await p.waitForTimeout(500) }
const log = (p) => p.evaluate(() => window.__speechLog.filter((x) => x.text.trim()))
const plays = (p) => p.evaluate(() => window.__playLog)
const vlog = (p) => p.evaluate(() => window.__voiceLog || [])
const resetLogs = (p) => p.evaluate(() => { window.__speechLog = []; window.__playLog = []; window.__voiceLog = []; window.__cancelCount = 0 })
async function waitFor(p, fn, ms = 8000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await p.evaluate(fn).catch(() => false)) return true; await sleep(100) } return false }
async function talkType(p, text, lang) {
  await go(p, '/talk'); await p.getByTestId('btn-clear').click()
  if (lang) await p.getByTestId('talk-lang').selectOption(lang)
  await resetLogs(p)
  await p.getByTestId('chat-input').fill(text); await p.getByTestId('chat-send').click()
}
async function sayByVoice(p, text) {
  await p.evaluate((t) => window.__transcripts.push(t), text)
  await p.getByTestId('mic').click()
}
const idle = (p) => waitFor(p, () => { const l = window.__voiceLog || []; return l.length > 0 && l[l.length - 1].state === 'idle' }, 15000)

async function chromiumSuite(browser, tag) {
  // ---------- device voices ----------
  const p = await newPage(browser)
  await talkType(p, 'எனக்கு இரண்டு நாட்களாக காய்ச்சல் இருக்கிறது.')
  await idle(p)
  let L = await log(p)
  ok(`${tag} Tamil reply spoken with ta-IN device voice`, L.some((u) => u.lang === 'ta-IN' && /[\u0B80-\u0BFF]/.test(u.text)), `${L.length} utterances; first: ${L[0]?.lang} ${L[0]?.text}`)
  ok(`${tag} Long reply chunked (≤160 chars each, >1 chunk)`, L.length > 1 && L.every((u) => u.text.length <= 160), L.map((u) => u.text.length).join(','))
  ok(`${tag} Mixed text: Latin chunks use en-IN, Tamil chunks ta-IN`, L.every((u) => (/[\u0B80-\u0BFF]/.test(u.text) ? u.lang === 'ta-IN' : u.lang === 'en-IN' || u.lang === 'ta-IN')))
  const V = await vlog(p)
  ok(`${tag} Visible status shown while speaking (device voice)`, V.some((v) => v.state === 'speaking' && v.engine === 'device'))
  ok(`${tag} No URL / emoji read aloud`, L.every((u) => !/https?:|[\u{1F300}-\u{1FAFF}]/u.test(u.text)))

  await talkType(p, 'Tell me about diabetes', 'en'); await idle(p)
  L = await log(p); ok(`${tag} English reply spoken en-IN`, L.length > 0 && L.every((u) => u.lang === 'en-IN'), L[0]?.text)

  await talkType(p, 'मुझे दो दिन से बुखार है', 'hi'); await idle(p)
  L = await log(p); ok(`${tag} Hindi symptom question spoken hi-IN`, L.some((u) => u.lang === 'hi-IN' && /[\u0900-\u097F]/.test(u.text)), L.map((u) => u.lang).join(','))

  for (const [l, tl] of [['te', 'te'], ['ml', 'ml'], ['kn', 'kn']]) {
    await p.getByTestId('talk-lang').selectOption(l); await resetLogs(p); await p.getByTestId('test-voice').click(); await idle(p)
    const P = await plays(p); ok(`${tag} ${l}: no device voice → online voice tl=${tl}`, P.some((x) => x.src.includes('tl=' + tl)) && (await log(p)).length === 0)
  }
  await p.getByTestId('talk-lang').selectOption('hi'); await resetLogs(p); await p.getByTestId('test-voice').click(); await idle(p)
  ok(`${tag} Hindi test voice uses hi-IN device voice`, (await log(p)).some((u) => u.lang === 'hi-IN'))
  // Speed
  await p.evaluate(() => { const el = document.querySelector('[data-testid="speech-rate"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '1.3'); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })) })
  await resetLogs(p); await p.getByTestId('btn-speaker').click(); await idle(p)
  L = await log(p); ok(`${tag} Speed 1.3× applied to speech`, L.length > 0 && L.every((u) => Math.abs(u.rate - 1.3) < 0.01), L[0]?.rate)
  // Repeat
  await resetLogs(p); await p.getByTestId('btn-repeat').click(); await idle(p)
  ok(`${tag} Repeat speaks the last reply again`, (await log(p)).length > 0)
  // Stop
  await p.evaluate(() => { window.__uttMs = 2500 }); await resetLogs(p)
  await p.getByTestId('btn-speaker').click(); await p.getByTestId('voice-status').waitFor({ timeout: 3000 })
  await p.waitForTimeout(400); await p.getByTestId('btn-stop-voice').click(); const n1 = (await log(p)).length; await p.waitForTimeout(3000)
  const n2 = (await log(p)).length
  ok(`${tag} Stop cancels speech and no further chunks play`, n1 === n2 && (await p.evaluate(() => window.__cancelCount)) > 0 && !(await p.getByTestId('voice-status').isVisible().catch(() => false)), `${n1}→${n2}`)
  // Interrupt with mic
  await resetLogs(p); await p.getByTestId('btn-speaker').click(); await p.waitForTimeout(400)
  const starts0 = await p.evaluate(() => window.__recStarts)
  await sayByVoice(p, 'Find a hospital near me'); await p.waitForTimeout(300)
  ok(`${tag} Pressing the mic interrupts speech and starts listening`, (await p.evaluate(() => window.__cancelCount)) > 0 && (await p.evaluate(() => window.__recStarts)) === starts0 + 1)
  await p.evaluate(() => { window.__uttMs = 40 })
  await waitFor(p, () => document.querySelectorAll('[data-testid="msg-user"]').length > 0 && [...document.querySelectorAll('[data-testid="msg-user"]')].pop().innerText.includes('hospital'), 8000)
  await idle(p)

  // ---------- STT: 5 demo scenarios through the voice path ----------
  await p.evaluate(() => { const el = document.querySelector('[data-testid="speech-rate"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, '0.9'); el.dispatchEvent(new Event('input', { bubbles: true })) })
  const SC = [
    ['S1', 'ta', 'எனக்கு இரண்டு நாட்களாக காய்ச்சல் இருக்கிறது.', /வெப்பநிலை|temperature/i],
    ['S3', 'en', 'Enakku BP 150/95 irukku. Idhu normal ah?', /150\/95/],
    ['S4', 'en', 'I want to scan my prescription', /prescription|மருந்துச்சீட்டு/i],
    ['S5', 'en', 'Medicine A – one tablet – morning – as written in my verified prescription.', /Medicine A/i],
  ]
  for (const [id, lang, text, expect] of SC) {
    await go(p, '/talk'); await p.getByTestId('btn-clear').click(); await p.getByTestId('talk-lang').selectOption(lang)
    await resetLogs(p)
    await sayByVoice(p, text)
    const live = await p.getByTestId('live-transcript').waitFor({ timeout: 3000 }).then(() => true).catch(() => false)
    const got = await waitFor(p, () => document.querySelector('[data-testid="msg-ai"],[data-testid="msg-emergency"]'), 9000)
    const user = await p.getByTestId('msg-user').last().innerText().catch(() => '')
    const ai = await p.locator('[data-testid="msg-ai"]').last().innerText().catch(() => '')
    await idle(p)
    const spoken = await log(p)
    ok(`${tag} ${id} via voice: live transcript → message → spoken reply`, live && got && user.includes(text.slice(0, 12)) && /voice \(transcribed\)/.test(user) && expect.test(ai) && spoken.length > 0, `live=${live} got=${got} lang=${await p.evaluate(() => window.__recLangs.at(-1))} spoken=${spoken.length} ai=${ai.slice(0, 60)}`)
  }
  // S2 emergency by voice → emergency screen reads steps aloud
  await go(p, '/talk'); await p.getByTestId('btn-clear').click(); await p.getByTestId('talk-lang').selectOption('en'); await resetLogs(p)
  await sayByVoice(p, 'I have severe chest pain and difficulty breathing.')
  const em = await p.getByTestId('emergency-screen').waitFor({ timeout: 9000 }).then(() => true).catch(() => false)
  await waitFor(p, () => window.__speechLog.some((u) => /112/.test(u.text)), 6000)
  L = await log(p)
  ok(`${tag} S2 via voice: emergency screen opens and 112 steps are read aloud`, em && L.some((u) => /112/.test(u.text)), L.slice(0, 2).map((u) => u.lang + ':' + u.text).join(' | '))
  await p.getByTestId('emergency-read').click(); await p.waitForTimeout(200)
  ok(`${tag} Emergency "Read steps aloud" button works`, /Read steps|Stop/.test(await p.getByTestId('emergency-read').innerText()))

  // Editable transcript
  await go(p, '/talk'); await p.getByTestId('btn-clear').click(); await p.getByTestId('auto-send').uncheck()
  await sayByVoice(p, 'I have a headache')
  await p.getByTestId('transcript-box').waitFor({ timeout: 6000 })
  const draft = await p.getByTestId('transcript-edit').inputValue()
  await p.getByTestId('transcript-edit').fill(draft + ' since morning'); await p.getByTestId('transcript-send').click()
  await waitFor(p, () => [...document.querySelectorAll('[data-testid="msg-user"]')].some((x) => x.innerText.includes('since morning')), 6000)
  ok(`${tag} Transcript editable before sending`, draft === 'I have a headache' && (await p.getByTestId('msg-user').last().innerText()).includes('since morning'), draft)
  await p.getByTestId('auto-send').check(); await idle(p)

  // Errors
  for (const [code, re] of [['not-allowed', /Microphone permission|மைக்ரோஃபோன்/], ['network', /internet|இணைய/], ['language-not-supported', /cannot recognise/]]) {
    await p.evaluate((c) => { window.__nextError = c }, code); await p.getByTestId('mic').click()
    const shown = await p.getByTestId('voice-note').waitFor({ timeout: 3000 }).then(() => true).catch(() => false)
    const txt = shown ? await p.getByTestId('voice-note').innerText() : ''
    ok(`${tag} STT error "${code}" shows clear Tamil+English message`, shown && re.test(txt) && /[\u0B80-\u0BFF]/.test(txt), txt.slice(0, 80))
  }
  await p.getByTestId('mic').click()
  ok(`${tag} No speech → "voice not heard clearly" prompt`, await p.getByTestId('unclear').waitFor({ timeout: 4000 }).then(() => true).catch(() => false))

  // Hands-free
  await go(p, '/talk'); await p.getByTestId('btn-clear').click(); await p.getByTestId('talk-lang').selectOption('en'); await p.getByTestId('auto-listen').check()
  const s0 = await p.evaluate(() => window.__recStarts)
  await p.evaluate(() => { window.__transcripts.push('Enakku BP 150/95 irukku. Idhu normal ah?', 'Tell me about diabetes') })
  await p.getByTestId('mic').click()
  await waitFor(p, () => document.querySelectorAll('[data-testid="msg-user"]').length >= 2, 15000)
  ok(`${tag} Hands-free: after spoken reply it listens again (2 turns from 1 tap)`, (await p.getByTestId('msg-user').count()) >= 2 && (await p.evaluate(() => window.__recStarts)) - s0 >= 2)
  await p.getByTestId('auto-listen').uncheck(); await p.waitForTimeout(2500); await p.evaluate(() => { window.__transcripts = [] }); await idle(p)

  // Forced online engine
  await p.getByTestId('tts-engine').selectOption('online'); await resetLogs(p)
  await p.getByTestId('btn-speaker').click(); await idle(p)
  ok(`${tag} "Online voice" setting uses /api/tts even when device voices exist`, (await plays(p)).length > 0 && (await log(p)).length === 0)
  await p.getByTestId('tts-engine').selectOption('auto')

  // Symptoms by voice
  await go(p, '/symptoms'); await resetLogs(p)
  await p.evaluate(() => window.__transcripts.push('I have fever'))
  await p.getByTestId('sym-mic').click()
  await waitFor(p, () => document.querySelector('[data-testid="msg-ai"]'), 9000); await idle(p)
  ok(`${tag} Symptom checker: answer by voice and question read aloud`, (await p.getByTestId('msg-user').count()) > 0 && (await log(p)).length > 0, (await log(p))[0]?.text)
  // Education
  await go(p, '/education'); await p.getByTestId('edu-topic').first().locator('button').first().click(); await resetLogs(p)
  await p.getByTestId('edu-listen').click(); await idle(p)
  L = await log(p); ok(`${tag} Education library "Listen" speaks Tamil topic`, L.some((u) => u.lang === 'ta-IN'))
  // Test notification voice
  await go(p, '/talk'); await p.getByTestId('btn-clear').click(); await p.getByTestId('chat-input').fill('Medicine A – one tablet – morning – as written in my verified prescription.'); await p.getByTestId('chat-send').click()
  await p.getByTestId('confirm-reminder').click({ timeout: 6000 }).catch(() => {})
  const tn = p.getByTestId('test-notification')
  if (await tn.isVisible({ timeout: 4000 }).catch(() => false)) { await idle(p); await resetLogs(p); await tn.click(); await waitFor(p, () => window.__speechLog.some((u) => /நினைவூட்டல்/.test(u.text)), 8000) }
  ok(`${tag} Medicine reminder notification is spoken`, (await log(p)).some((u) => /நினைவூட்டல்/.test(u.text)))
  ok(`${tag} No page errors`, p.errs.length === 0, p.errs.join(' | '))
  await p.context().close()

  // ---------- no device voice → online voice ----------
  const q = await newPage(browser, { voices: false })
  await talkType(q, 'எனக்கு இரண்டு நாட்களாக காய்ச்சல் இருக்கிறது.', 'ta'); await idle(q)
  const P = await plays(q)
  ok(`${tag} No Tamil voice installed → automatic online voice`, P.length > 1 && P.some((x) => /api\/tts\?tl=ta/.test(x.src)), `${P.length} audio chunks`)
  const info = await q.getByTestId('voice-info').innerText()
  ok(`${tag} Voice info explains fallback`, /online voice/i.test(info), info)
  const fetched = P[0] ? await q.evaluate(async (src) => { const r = await fetch(src); const b = await r.arrayBuffer(); return { type: r.headers.get('content-type'), size: b.byteLength } }, P[0].src) : {}
  ok(`${tag} /api/tts chunk returns audio/mpeg > 1 KB`, fetched.type === 'audio/mpeg' && fetched.size > 1024, JSON.stringify(fetched))
  ok(`${tag} Online status visible`, (await vlog(q)).some((v) => v.engine === 'online'))
  await q.context().close()

  // device voice errors → falls back to online
  const f = await newPage(browser, { failDevice: true })
  await talkType(f, 'Tell me about diabetes', 'en'); await idle(f)
  ok(`${tag} Device voice failure → falls back to online voice`, (await plays(f)).length > 0)
  await f.context().close()

  // online unreachable → visible error (never silent)
  const e = await newPage(browser, { voices: false })
  await e.evaluate(() => { HTMLMediaElement.prototype.play = function () { const el = this; if (el.src.startsWith('data:')) return Promise.resolve(); window.__playLog.push({ src: el.src }); setTimeout(() => el.dispatchEvent(new Event('error')), 30); return Promise.resolve() } })
  await talkType(e, 'எனக்கு தலைவலி இருக்கிறது', 'ta')
  const st = await e.locator('[data-testid="voice-status"][data-state="error"]').waitFor({ timeout: 10000 }).then(() => true).catch(() => false)
  ok(`${tag} Playback failure shows a visible error`, st, st ? await e.getByTestId('voice-status').innerText() : '')
  await e.context().close()

  // autoplay blocked → visible "tap to play"
  const b = await newPage(browser, { voices: false, blockPlay: true })
  await talkType(b, 'Tell me about diabetes', 'en')
  ok(`${tag} Autoplay blocked → visible tap-to-play prompt`, await b.locator('[data-testid="voice-status"][data-state="blocked"]').waitFor({ timeout: 8000 }).then(() => true).catch(() => false))
  await b.context().close()

  // No speech recognition (e.g. Firefox) → clear notice
  const n = await newPage(browser, { stt: 'none' })
  await go(n, '/talk')
  ok(`${tag} No speech recognition → clear notice (type / use Chrome-Edge-Safari)`, await n.getByTestId('stt-unsupported').isVisible())
  await n.context().close()
}

async function realAudio(browser) {
  const p = await newPage(browser, { voices: false, realPlay: true })
  await go(p, '/talk'); await p.getByTestId('talk-lang').selectOption('ta'); await resetLogs(p)
  const t0 = Date.now(); await p.getByTestId('test-voice').click()
  await waitFor(p, () => (window.__voiceLog || []).some((v) => v.state === 'speaking' || v.state === 'loading'), 5000)
  await idle(p)
  const V = await vlog(p)
  ok('[Chrome] Real audio: online Tamil voice played to the end without error', !V.some((v) => v.state === 'error' || v.state === 'blocked') && Date.now() - t0 > 1500, `${Date.now() - t0} ms, states=${V.map((v) => v.state).join('>')}`)
  await p.context().close()
}

async function webkitSuite(browser) {
  const tag = '[WebKit]'
  const p = await newPage(browser, {}, { width: 390, height: 844 })
  await talkType(p, 'எனக்கு இரண்டு நாட்களாக காய்ச்சல் இருக்கிறது.'); await idle(p)
  const L = await log(p)
  ok(`${tag} Tamil reply spoken (device voice)`, L.some((u) => u.lang === 'ta-IN'), L.length)
  await go(p, '/talk'); await p.getByTestId('btn-clear').click(); await resetLogs(p)
  await sayByVoice(p, 'Enakku BP 150/95 irukku. Idhu normal ah?')
  await waitFor(p, () => document.querySelector('[data-testid="msg-ai"]'), 9000); await idle(p)
  ok(`${tag} Voice input (webkitSpeechRecognition) → reply spoken`, (await p.getByTestId('msg-user').last().innerText()).includes('150/95') && (await log(p)).length > 0)
  await go(p, '/talk'); await p.getByTestId('btn-clear').click(); await p.getByTestId('talk-lang').selectOption('en'); await resetLogs(p)
  await sayByVoice(p, 'I have severe chest pain and difficulty breathing.')
  await p.getByTestId('emergency-screen').waitFor({ timeout: 9000 })
  ok(`${tag} Emergency by voice → steps read aloud`, await waitFor(p, () => window.__speechLog.some((u) => /112/.test(u.text)), 6000))
  ok(`${tag} No page errors`, p.errs.length === 0, p.errs.join(' | '))
  await p.context().close()
  const q = await newPage(browser, { voices: false }, { width: 390, height: 844 })
  await talkType(q, 'எனக்கு இரண்டு நாட்களாக காய்ச்சல் இருக்கிறது.', 'ta'); await idle(q)
  ok(`${tag} No Tamil voice (typical iPhone) → online voice chunks`, (await plays(q)).some((x) => /tl=ta/.test(x.src)))
  await q.context().close()
}

try {
  const exe = ['/usr/bin/google-chrome', '/usr/bin/chromium'].find((x) => fs.existsSync(x))
  const ch = await chromium.launch({ executablePath: exe, args: ['--autoplay-policy=no-user-gesture-required'] })
  await chromiumSuite(ch, '[Chrome]')
  await realAudio(ch)
  const sp = await newPage(ch, { voices: false, playMs: 5000 }, { width: 390, height: 844 })
  await go(sp, '/talk'); await sp.getByTestId('chat-input').fill('எனக்கு இரண்டு நாட்களாக காய்ச்சல் இருக்கிறது.'); await sp.getByTestId('chat-send').click()
  await sp.locator('[data-testid="voice-status"][data-state="speaking"]').waitFor({ timeout: 8000 }).catch(() => {}); await sp.waitForTimeout(600)
  await sp.screenshot({ path: `${OUT}/screens/11-mobile-talk-speaking.png` })
  await sp.getByTestId('btn-stop-voice').click(); await sp.getByTestId('btn-clear').click(); await sp.waitForTimeout(500)
  await sp.screenshot({ path: `${OUT}/screens/12-mobile-talk-voice.png`, fullPage: true })
  await sp.context().close()
  await ch.close()
  try { const wk = await webkit.launch(); await webkitSuite(wk); await wk.close() } catch (e) { ok('[WebKit] suite ran', false, e.message) }
} catch (e) { ok('voice suite crashed', false, e.stack) }
finally {
  server?.kill()
  const pass = results.filter((r) => r[0] === 'PASS').length
  fs.writeFileSync(`${OUT}/voice-test-results${process.argv[2] ? '-live' : ''}.txt`, results.map((r) => r.join(' | ')).join('\n') + `\n\n${pass}/${results.length} passed · ${new Date().toString()}\n`)
  console.log(`\n${pass}/${results.length} passed`)
  process.exit(pass === results.length ? 0 : 1)
}
