import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Knowledge Explorer — dev server
// - binds 0.0.0.0 so the sandboxed live preview can reach it
// - accepts any Host header (preview is served through a proxy domain)
// - proxies /api to the FastAPI backend
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})
