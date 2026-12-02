import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

export default defineConfig(({ mode }) => {
  // Build dos templates de design (npm run build:templates): chunks separados, saída em dist-templates/.
  // Abra /templates (ou #/templates num host sem fallback de SPA).
  if (mode === 'templates') {
    return {
      plugins: [react()],
      define: { 'import.meta.env.VITE_TEMPLATES': JSON.stringify('1') },
      build: { outDir: 'dist-templates', chunkSizeWarningLimit: 1500 },
    }
  }
  // Build em arquivo único (index.html autocontido) — ideal para publicar como artifact.
  return {
    plugins: [react(), viteSingleFile()],
    build: { assetsInlineLimit: 100000000, chunkSizeWarningLimit: 4000 },
  }
})
