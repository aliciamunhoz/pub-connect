import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/global.css'
import App from './App.tsx'
import LanguageProvider from './context/LanguageProvider'
import SessionProvider from './context/SessionProvider'
import ToastProvider from './context/ToastProvider'

/** Ponto de entrada: carrega os estilos globais e monta a app com os providers de toasts, sessão e idioma. */
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* Os toasts ficam por fora da sessão, para o login poder mostrar mensagens. */}
    <ToastProvider>
      <SessionProvider>
        {/* O idioma fica dentro da sessão porque depende do utilizador com sessão iniciada. */}
        <LanguageProvider>
          <App />
        </LanguageProvider>
      </SessionProvider>
    </ToastProvider>
  </StrictMode>,
)
