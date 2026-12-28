import { createRoot } from 'react-dom/client'
import type { StudioApi } from '../../shared/types'
import { App } from './App'
import './styles.css'

declare global { interface Window { studio: StudioApi } }

createRoot(document.getElementById('root')!).render(<App />)
