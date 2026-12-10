import { BrowserRouter } from 'react-router-dom'
import SavedSummaryProvider from './context/SavedSummaryProvider'
import AppRoutes from './routes'

/** Raiz da app: o router envolve as rotas e o modal global de confirmação com resumo. */
function App() {
  return (
    <BrowserRouter>
      {/* Dentro do router, para os links do modal de confirmação funcionarem. */}
      <SavedSummaryProvider>
        <AppRoutes />
      </SavedSummaryProvider>
    </BrowserRouter>
  )
}

export default App
