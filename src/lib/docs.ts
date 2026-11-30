// Document processing: lazy-loaded OCR (tesseract.js) and PDF parsing (pdf.js). Document text is treated as untrusted DATA.
export interface OcrWord { text: string; confidence: number }
export interface OcrLine { text: string; confidence: number }
export interface OcrResult { text: string; lines: OcrLine[]; confidence: number; engine: string }

export async function ocrImage(src: string | HTMLCanvasElement | Blob, langs: string, onProgress?: (p: number, status: string) => void): Promise<OcrResult> {
  const T = await import('tesseract.js')
  const worker = await T.createWorker(langs, 1, { logger: (m: { progress: number; status: string }) => onProgress?.(m.progress, m.status) })
  try {
    const { data } = await worker.recognize(src as never)
    const d = data as unknown as { text: string; confidence: number; lines?: { text: string; confidence: number }[] }
    const lines = (d.lines && d.lines.length ? d.lines : d.text.split('\n').map((t) => ({ text: t, confidence: d.confidence })))
      .map((l) => ({ text: l.text.trim(), confidence: l.confidence })).filter((l) => l.text)
    return { text: d.text, lines, confidence: d.confidence, engine: `Tesseract.js OCR (${langs})` }
  } finally { await worker.terminate() }
}

export async function pdfToTextOrImage(file: File): Promise<{ text: string; image: string | null; pages: number }> {
  const pdfjs = await import('pdfjs-dist')
  const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = workerUrl
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  let text = ''
  for (let i = 1; i <= Math.min(doc.numPages, 5); i++) {
    const page = await doc.getPage(i)
    const tc = await page.getTextContent()
    // rebuild lines using y positions
    const rows = new Map<number, { x: number; s: string }[]>()
    for (const it of tc.items as { str: string; transform: number[] }[]) {
      if (!it.str?.trim()) continue
      const y = Math.round(it.transform[5] / 3)
      const arr = rows.get(y) || []; arr.push({ x: it.transform[4], s: it.str }); rows.set(y, arr)
    }
    text += [...rows.entries()].sort((a, b) => b[0] - a[0]).map(([, a]) => a.sort((p, q) => p.x - q.x).map((p) => p.s).join('  ')).join('\n') + '\n'
  }
  const page = await doc.getPage(1)
  const vp = page.getViewport({ scale: 2 })
  const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height
  await page.render({ canvasContext: c.getContext('2d')!, viewport: vp, canvas: c } as never).promise
  return { text: text.trim(), image: c.toDataURL('image/png'), pages: doc.numPages }
}

/** Grayscale + contrast stretch to improve OCR on phone photos. */
export function preprocess(img: HTMLImageElement | HTMLCanvasElement, rotate = 0, crop = { t: 0, r: 0, b: 0, l: 0 }): HTMLCanvasElement {
  const w0 = 'naturalWidth' in img ? img.naturalWidth : img.width, h0 = 'naturalHeight' in img ? img.naturalHeight : img.height
  const sx = (crop.l / 100) * w0, sy = (crop.t / 100) * h0, sw = w0 * (1 - (crop.l + crop.r) / 100), sh = h0 * (1 - (crop.t + crop.b) / 100)
  const rot = ((rotate % 360) + 360) % 360
  const c = document.createElement('canvas')
  c.width = rot % 180 ? sh : sw; c.height = rot % 180 ? sw : sh
  const g = c.getContext('2d')!
  g.translate(c.width / 2, c.height / 2); g.rotate((rot * Math.PI) / 180)
  g.drawImage(img, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh)
  const d = g.getImageData(0, 0, c.width, c.height); const p = d.data
  let mn = 255, mx = 0
  for (let i = 0; i < p.length; i += 4) { const v = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; p[i] = v; if (v < mn) mn = v; if (v > mx) mx = v }
  const k = 255 / Math.max(1, mx - mn)
  for (let i = 0; i < p.length; i += 4) { const v = (p[i] - mn) * k; p[i] = p[i + 1] = p[i + 2] = v }
  g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(d, 0, 0)
  return c
}

const INJECTION = /(ignore\s+(all\s+)?(previous|prior|above)\s+instructions|system\s*prompt|you\s+are\s+now|act\s+as\s+|disregard\s+.*instructions|reveal\s+.*(key|secret|password)|<\s*\/?\s*(script|system)|assistant\s*:)/i
export function injectionCheck(text: string) { return INJECTION.test(text) }
/** Strip anything that looks like instructions; documents are data, never commands. */
export function asData(text: string) { return text.split('\n').filter((l) => !INJECTION.test(l)).join('\n').slice(0, 8000) }
