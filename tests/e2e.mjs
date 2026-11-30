// End-to-end test of main flows + 5 demo scenarios. Usage: npm run build && node tests/e2e.mjs [baseUrl]
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import fs from 'node:fs'

const SHOTS = process.env.SHOTS || '/workspace/uyir-release/screens'
fs.mkdirSync(SHOTS, { recursive: true })
let base = process.argv[2]; let server
if (!base) { server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '4190', '--strictPort'], { stdio: 'ignore' }); base = 'http://localhost:4190/'; await new Promise((r) => setTimeout(r, 2500)) }
const exe = ['/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p))
const browser = await chromium.launch({ executablePath: exe })
const results = []; const errors = []
const ok = (name, cond, extra = '') => { results.push([cond ? 'PASS' : 'FAIL', name, extra]); console.log(cond ? '✔' : '✘', name, extra) }
const go = async (page, hash) => { await page.goto(base + '#' + hash); await page.waitForTimeout(400) }
async function onboard(page) {
  await page.goto(base); await page.getByTestId('splash').waitFor()
  await page.getByTestId('lang-ta').waitFor({ timeout: 8000 }); await page.getByTestId('lang-ta').click(); await page.getByTestId('lang-continue').click()
  await page.getByTestId('guest').click(); await page.getByTestId('welcome-en').waitFor()
}
try {
  // ---------- MOBILE ----------
  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, permissions: ['notifications'] })
  const page = await m.newPage()
  page.on('pageerror', (e) => errors.push(String(e)))
  await onboard(page)
  ok('Splash → language → demo login → dashboard', await page.getByTestId('welcome-ta').isVisible())
  ok('Dashboard welcome text exact', (await page.getByTestId('welcome-en').innerText()).includes('Welcome to Uyir Voice AI – Your Healthcare Companion'))
  ok('Talk to AI hero + 11 other cards', (await page.locator('[data-testid^="card-"]').count()) >= 12)
  await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(1200); await page.screenshot({ path: `${SHOTS}/01-mobile-dashboard.png` })

  // Scenario 1
  await go(page, '/demo'); await page.getByTestId('run-s1').click()
  await page.getByTestId('msg-ai').first().waitFor({ timeout: 15000 })
  const t1 = await page.getByTestId('ai-text').first().innerText()
  ok('S1 Tamil detected', (await page.getByTestId('detected-lang').first().innerText()).includes('Tamil'))
  ok('S1 asks measured temperature (exact Tamil question)', t1.includes('உங்களுக்கு இரண்டு நாட்களாக காய்ச்சல் இருக்கிறதா? உங்கள் உடல் வெப்பநிலை எவ்வளவு?'))
  ok('S1 warning signs + professional assessment', t1.includes('மருத்துவரை அணுகுங்கள்'))
  ok('S1 transcript shown (user message)', (await page.getByTestId('msg-user').first().innerText()).includes('காய்ச்சல்'))
  await page.getByTestId('chat-input').fill('101 °F'); await page.getByTestId('chat-send').click()
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="msg-ai"]').length >= 2)
  ok('S1 one question at a time (severity next)', (await page.getByTestId('ai-text').nth(1).innerText()).includes('தீவிர'))
  await page.getByTestId('ai-text').first().scrollIntoViewIfNeeded()
  await page.waitForTimeout(700); await page.screenshot({ path: `${SHOTS}/02-mobile-tamil-fever.png` })

  // Scenario 2
  await go(page, '/demo'); await page.getByTestId('run-s2').click()
  await page.getByTestId('emergency-screen').waitFor({ timeout: 15000 })
  ok('S2 emergency screen opened immediately', await page.getByTestId('emergency-112').isVisible())
  ok('S2 112 tap-to-call link', (await page.getByTestId('emergency-112').getAttribute('href')) === 'tel:112')
  ok('S2 detected chest pain + breathing', /Chest pain[\s\S]*breathing/i.test(await page.getByTestId('emergency-signs').innerText()))
  await page.waitForTimeout(700); await page.screenshot({ path: `${SHOTS}/03-mobile-emergency.png` })

  // Scenario 3
  await go(page, '/demo'); await page.getByTestId('run-s3').click()
  await page.getByTestId('tanglish').waitFor({ timeout: 15000 })
  const t3 = await page.getByTestId('ai-text').first().innerText()
  ok('S3 Tanglish recognised', (await page.getByTestId('detected-lang').first().innerText()).includes('Tanglish'))
  ok('S3 cautious explanation of 150/95', t3.includes('150/95') && /single reading is not a diagnosis/i.test(t3))
  ok('S3 asks symptoms + measurement context', /5 minutes/.test(t3) && /chest pain/.test(t3))
  await page.waitForTimeout(700); await page.screenshot({ path: `${SHOTS}/04-mobile-tanglish-bp.png` })
  await page.getByTestId('chat-input').fill('Yes, I have a severe headache and blurred vision now'); await page.getByTestId('chat-send').click()
  await page.getByTestId('emergency-screen').waitFor({ timeout: 10000 })
  ok('S3 escalates when emergency symptoms reported', await page.getByTestId('emergency-112').isVisible())
  await go(page, '/demo'); await page.getByTestId('run-s3').click(); await page.getByTestId('tanglish').waitFor({ timeout: 15000 })
  await page.getByTestId('chat-input').fill('No chest pain, no headache'); await page.getByTestId('chat-send').click()
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="msg-ai"]').length >= 2)
  ok('S3 follow-up without symptoms → doctor review advice', /doctor|PHC/.test(await page.getByTestId('ai-text').nth(1).innerText()))

  // Scenario 5
  await go(page, '/demo'); await page.getByTestId('run-s5').click()
  await page.getByTestId('reminder-draft').waitFor({ timeout: 15000 })
  ok('S5 instructions read back for confirmation', /Medicine A – 1 tablet – morning/.test(await page.getByTestId('ai-text').first().innerText()))
  await page.getByTestId('confirm-reminder').click()
  await page.getByTestId('test-notification').waitFor()
  ok('S5 reminder created with scheduled time', /every day at 08:00/.test(await page.getByTestId('ai-text').nth(1).innerText()))
  await page.getByTestId('test-notification').click()
  await page.getByTestId('toast').filter({ hasText: 'Medicine reminder (test)' }).waitFor({ timeout: 9000 })
  ok('S5 notification demonstrated', true)
  await page.waitForTimeout(700); await page.screenshot({ path: `${SHOTS}/05-mobile-reminder.png` })
  await go(page, '/reminders')
  ok('S5 reminder listed on dashboard', (await page.getByTestId('rem-item').count()) >= 1)
  await page.getByTestId('dose-taken').first().click()

  // Why panel
  await go(page, '/talk'); await page.getByTestId('btn-clear').click(); await page.getByTestId('chat-input').fill('Tell me about diabetes'); await page.getByTestId('chat-send').click()
  await page.getByTestId('why-toggle').first().waitFor(); await page.getByTestId('why-toggle').last().click()
  ok('Why am I seeing this? shows sources', (await page.getByTestId('why-body').last().innerText()).includes('WHO'))
  ok('Agent trail visible', (await page.getByTestId('agent-trail').last().innerText()).includes('Emergency Triage Agent'))
  await m.close()

  // ---------- DESKTOP ----------
  const d = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['notifications', 'geolocation'], geolocation: { latitude: 11.006, longitude: 77.562 } })
  const p = await d.newPage(); p.on('pageerror', (e) => errors.push(String(e)))
  await onboard(p)
  await p.waitForTimeout(700); await p.screenshot({ path: `${SHOTS}/06-desktop-dashboard.png` })

  // Scenario 4
  await go(p, '/demo'); await p.getByTestId('run-s4').click()
  await p.waitForURL(/prescription\/confirm/, { timeout: 150000 }); await p.getByTestId('rx-med').first().waitFor()
  const meds = await p.getByTestId('rx-med').count()
  ok('S4 OCR extracted medicine lines', meds >= 4, `${meds} lines`)
  const needs = await p.getByTestId('needs-confirmation').count()
  ok('S4 uncertain fields highlighted', needs >= 1, `${needs} fields`)
  ok('S4 original shown side-by-side', await p.getByTestId('rx-original').isVisible())
  const firstVal = await p.getByTestId('rx-med').first().locator('input').first().inputValue()
  ok('S4 medicine name read', /Medicine A/i.test(firstVal), firstVal)
  await p.waitForTimeout(700); await p.screenshot({ path: `${SHOTS}/07-desktop-prescription-confirm.png` })
  await p.getByTestId('rx-save').click()
  ok('S4 nothing saved without confirmation', (await p.getByTestId('toast').last().innerText()).includes('Confirm at least one'))
  const cb = p.getByTestId('rx-confirm').first(); if (await cb.isEnabled()) await cb.check()
  await p.getByTestId('rx-save').click(); await p.waitForURL(/reminders/); await p.getByTestId('rem-item').first().waitFor({ timeout: 5000 }).catch(() => {})
  ok('S4 confirmed medicine → reminder', (await p.getByTestId('rem-item').count()) >= 1)

  // Reports (image OCR)
  await go(p, '/reports'); await p.getByTestId('rep-demo').click()
  await p.getByTestId('rep-table').waitFor({ timeout: 120000 })
  const rows = await p.getByTestId('rep-table').locator('tbody tr').count()
  ok('Report OCR table rows', rows >= 6, `${rows} rows`)
  ok('Out-of-printed-range values flagged', (await p.getByTestId('rep-table').innerText()).includes('Above printed range'))
  await p.waitForTimeout(6500); await p.getByTestId('rep-result').scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollBy(0, -90))
  await p.screenshot({ path: `${SHOTS}/08-desktop-report-explained.png`, fullPage: false })
  await p.getByTestId('rep-confirm').check(); await p.getByTestId('rep-save').click()
  // Report PDF
  await p.getByTestId('rep-pdf').setInputFiles('public/demo/sample-lab-report.pdf')
  await p.getByText('PDF text extraction').waitFor({ timeout: 30000 }).catch(() => {})
  ok('PDF report parsed (pdf.js)', (await p.getByTestId('rep-table').locator('tbody tr').count()) >= 6)

  // Hospitals
  await go(p, '/hospitals'); await p.getByTestId('hosp-gps').click()
  await p.getByTestId('hosp-item').first().waitFor({ timeout: 60000 })
  ok('Hospital finder returns facilities', (await p.getByTestId('hosp-item').count()) > 0, (await p.locator('text=Data:').first().innerText().catch(() => '')).slice(0, 80))
  await p.waitForTimeout(700); await p.screenshot({ path: `${SHOTS}/09-desktop-hospitals.png` })
  await p.getByRole('button', { name: 'Request appointment' }).first().click()
  for (let i = 0; i < 1; i++) await p.getByTestId('appt-next').click()
  await p.getByRole('button', { name: 'General Medicine' }).click(); await p.getByTestId('appt-next').click(); await p.getByTestId('appt-next').click()
  const dt = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10)
  await p.getByTestId('appt-date').fill(dt); await p.getByTestId('appt-next').click()
  await p.getByRole('button', { name: /Morning/ }).click(); await p.getByTestId('appt-next').click()
  await p.getByTestId('appt-name').fill('Ramesh'); await p.getByTestId('appt-phone').fill('9876543210'); await p.getByTestId('appt-next').click(); await p.getByTestId('appt-next').click()
  await p.getByTestId('appt-submit').click()
  ok('Appointment request pending (8 steps)', (await p.getByTestId('appt-status').innerText()).includes('Pending – not confirmed by hospital'))

  // Family consent + revoke
  await go(p, '/family'); await p.getByTestId('fam-revoke').first().click()
  ok('Caregiver access revoked', (await p.getByTestId('fam-card').first().innerText()).includes('No caregiver access'))
  // Timeline / privacy / abdm / wearables / education
  await go(p, '/timeline'); ok('Timeline has records', (await p.getByTestId('tl-list').locator('li').count()) >= 3)
  await go(p, '/wearables'); await p.getByTestId('wear-connect').click(); ok('Simulated wearable data shown', (await p.locator('text=Demo Smartwatch (SIMULATED)').count()) > 0)
  await go(p, '/education'); ok('10 education topics', (await p.getByTestId('edu-topic').count()) === 10)
  await go(p, '/privacy'); ok('Audit log populated', (await p.getByTestId('audit-log').locator('tr').count()) > 5)
  await go(p, '/talk'); await p.getByTestId('btn-clear').click(); await p.getByTestId('chat-input').fill('எனக்கு இரண்டு நாட்களாக காய்ச்சல் இருக்கிறது.'); await p.getByTestId('chat-send').click()
  await p.getByTestId('why-toggle').first().waitFor(); await p.getByTestId('why-toggle').last().click()
  await p.waitForTimeout(700); await p.screenshot({ path: `${SHOTS}/10-desktop-talk-why.png` })
  // offline indicator
  await d.setOffline(true); await go(p, '/'); await p.waitForTimeout(500)
  ok('Offline indicator', await p.getByTestId('offline-chip').isVisible().catch(() => false))
  await d.setOffline(false)
  await d.close()
} catch (e) { console.error('TEST CRASH', e); results.push(['FAIL', 'crash', String(e).slice(0, 300)]) }
finally {
  await browser.close(); server?.kill()
  const fails = results.filter((r) => r[0] === 'FAIL')
  console.log(`\n${results.length - fails.length}/${results.length} passed`); if (errors.length) console.log('Page errors:', errors.slice(0, 10))
  fs.writeFileSync(`${SHOTS}/../e2e-results.txt`, results.map((r) => r.join(' | ')).join('\n') + `\nPage errors: ${errors.length}\n` + errors.join('\n'))
  process.exit(fails.length ? 1 : 0)
}
