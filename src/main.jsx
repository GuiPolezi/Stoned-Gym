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
// Templates de design (/templates): só em desenvolvimento ou numa build com VITE_TEMPLATES=1.
// Na build de produção a condição é falsa em tempo de build e o código sai do bundle.
if ((import.meta.env.DEV || import.meta.env.VITE_TEMPLATES === '1') && /^(\/templates|#\/templates)/.test(location.pathname.startsWith('/templates') ? location.pathname : location.hash)) {
  import('./templates/index.jsx').then(({ default: Templates }) => root.render(<Templates />))
} else {
  root.render(<App />)
}
