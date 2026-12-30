import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import { queryClient } from './lib/queryClient'
import { registerServiceWorker } from './lib/pwa'

// Il gioco completo richiede il backend: finché non c'è si pubblica la sola consultazione.
const gioco = import.meta.env.VITE_MODO === 'gioco'
const App = gioco ? lazy(() => import('./App.tsx')) : lazy(() => import('./consultazione/index.tsx'))
if (gioco) registerServiceWorker()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense fallback={null}><App /></Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
