import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/base.css'
import App from './App'

// Le carte non si trascinano via come immagini: restano oggetti della pagina.
document.addEventListener('dragstart', e => { if (e.target instanceof HTMLImageElement) e.preventDefault() })

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
