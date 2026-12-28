import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin, type Connect } from 'vite'

/** Every page address of the panel serves admin.html (dev and preview; Render does it with a rewrite). */
function adminEntry(): Plugin {
  const rewrite: Connect.NextHandleFunction = (request, _response, next) => {
    const path = (request.url ?? '/').split('?')[0]
    if (request.headers.accept?.includes('text/html') && !path.includes('.')) request.url = '/admin.html'
    next()
  }
  return {
    name: 'admin-entry',
    configureServer: (server) => void server.middlewares.use(rewrite),
    configurePreviewServer: (server) => void server.middlewares.use(rewrite),
  }
}

/** The admin panel (admin.premuri.app): its own entry and output, none of the site's public files. */
export default defineConfig({
  plugins: [react(), adminEntry()],
  appType: 'mpa',
  publicDir: false,
  build: { outDir: 'dist-admin', rollupOptions: { input: 'admin.html' } },
})
