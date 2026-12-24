import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/inter/wght.css'
import { App } from './app/App'
import './shared/styles/base.css'
import './shared/styles/theme.css'
import './features/design/design.css'
import './features/design/v3.css'
import './features/design/mobile.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode><BrowserRouter><App /></BrowserRouter></StrictMode>,
)
