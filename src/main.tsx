import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { Toaster } from 'sonner'
import './index.css'
import './styles/theme-v2.css'
import App from './App.tsx'
import { AppProvider } from '@/context/AppContext'
import { useIsMobile } from '@/hooks/use-mobile'

function AppToaster() {
  const isMobile = useIsMobile()
  return <Toaster position={isMobile ? 'top-right' : 'bottom-right'} offset={24} mobileOffset={{ top: 140, left: 16, right: 16 }} closeButton toastOptions={{ className: 'ark-toast' }} />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AppProvider>
        <App />
        <AppToaster />
      </AppProvider>
    </BrowserRouter>
  </StrictMode>,
)