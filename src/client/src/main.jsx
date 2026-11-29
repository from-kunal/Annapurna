import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { store } from './app/store'
import './index.css'

/**
 * Start MSW before React mounts so the very first render already has data.
 * Flip VITE_USE_MOCK=false in .env to talk to the real Express server.
 */
async function enableMocking() {
  // Mock is ON unless explicitly disabled, so a fresh clone works with no .env.
  if (import.meta.env.VITE_USE_MOCK === 'false') return
  const { worker } = await import('./api/mock/browser')
  await worker.start({
    onUnhandledRequest: 'bypass',
    serviceWorker: { url: '/mockServiceWorker.js' },
    quiet: false,
  })
}

enableMocking().then(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <Provider store={store}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </Provider>
    </StrictMode>,
  )
})
