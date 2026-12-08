import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import OptOut from './pages/OptOut.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {location.pathname === '/opt-out' ? <OptOut /> : <App />}
  </StrictMode>,
)
