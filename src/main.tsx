import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import './index.css'
import App from './App'
import { loadState, StoreProvider } from './lib/store'

loadState().then((initial) => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <HashRouter>
        <StoreProvider initial={initial}>
          <App />
        </StoreProvider>
      </HashRouter>
    </StrictMode>,
  )
})
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !location.hostname.match(/^(localhost|127\.)/)) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}))
}
