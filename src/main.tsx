import React from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/wght.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './styles/global.css'
import App from './app/App'
import { SimulationProvider } from './store/Simulation'

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <SimulationProvider>
      <App />
    </SimulationProvider>
  </React.StrictMode>
)
