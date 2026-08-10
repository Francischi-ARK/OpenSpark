import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages project site: https://<user>.github.io/OpenSpark/
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE || (process.env.NODE_ENV === 'production' ? '/OpenSpark/' : '/'),
  server: {
    host: '0.0.0.0',
    port: 5173,
    // allow Cloudflare / localtunnel preview hosts
    allowedHosts: true,
  },
})
