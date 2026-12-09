import { createRoot } from 'react-dom/client'
import '@fontsource/unbounded/latin-500.css'
import '@fontsource/unbounded/latin-700.css'
import '@fontsource/unbounded/latin-900.css'
import '@fontsource/manrope/latin-400.css'
import '@fontsource/manrope/latin-600.css'
import '@fontsource/manrope/latin-800.css'
import '@fontsource/jetbrains-mono/latin-500.css'
import './styles.css'
import App from './App'
import { initTheme } from './lib/theme'

initTheme()

const root = createRoot(document.getElementById('root'))

root.render(<App />)
