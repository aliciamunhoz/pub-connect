import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/global.css'
import App from './App.tsx'
import SessionProvider from './context/SessionProvider'
import ToastProvider from './context/ToastProvider'

/** Ponto de entrada: carrega os estilos globais e monta a app com os providers de toasts e de sessão. */
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Os toasts ficam por fora da sessão, para o login poder mostrar mensagens. */}
    <ToastProvider>
      <SessionProvider>
        <App />
      </SessionProvider>
    </ToastProvider>
  </StrictMode>,
)
