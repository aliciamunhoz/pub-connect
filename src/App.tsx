import { BrowserRouter } from 'react-router-dom'
import SavedSummaryProvider from './context/SavedSummaryProvider'
import AppRoutes from './routes'

function App() {
  return (
    <BrowserRouter>
      <SavedSummaryProvider>
        <AppRoutes />
      </SavedSummaryProvider>
    </BrowserRouter>
  )
}

export default App
