import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { Toaster } from 'sonner'
import './index.css'
import App from './App.tsx'
import { AppProvider } from '@/context/AppContext'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AppProvider>
        <App />
        <Toaster position="bottom-right" offset={24} mobileOffset={{ bottom: 80, left: 16, right: 16 }} closeButton toastOptions={{ className: 'ark-toast' }} />
      </AppProvider>
    </BrowserRouter>
  </StrictMode>,
)
