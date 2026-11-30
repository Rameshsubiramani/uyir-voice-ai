import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vite'
import { GET as ttsGET } from './api/tts.ts'
import { GET as healthGET } from './api/health.ts'

// Serve the zero-key serverless functions during `vite dev` / `vite preview` so voice works locally too.
const localApi = (): Plugin => {
  const mw = async (req: { url?: string; method?: string }, res: { statusCode: number; setHeader: (k: string, v: string) => void; end: (b?: Buffer | string) => void }, next: () => void) => {
    const path = (req.url || '').split('?')[0]
    const fn = path.endsWith('/api/tts') ? ttsGET : path.endsWith('/api/health') ? healthGET : null
    if (!fn || req.method !== 'GET') return next()
    const r = await fn(new Request('http://localhost' + req.url))
    res.statusCode = r.status
    r.headers.forEach((v, k) => res.setHeader(k, v))
    res.end(Buffer.from(await r.arrayBuffer()))
  }
  return { name: 'uyir-local-api', configureServer: (s) => { s.middlewares.use(mw) }, configurePreviewServer: (s) => { s.middlewares.use(mw) } }
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), localApi()],
  build: { chunkSizeWarningLimit: 2500 },
})
