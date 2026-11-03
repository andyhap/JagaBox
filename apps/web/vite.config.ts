import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // The empty prefix reads a name without VITE_, which Vite never exposes to browser code.
  const { API_PROXY_TARGET } = loadEnv(mode, import.meta.dirname, '')

  return {
    plugins: [react()],
    // Keeps the browser on one origin in development, as the reverse proxy does in production.
    server: {
      proxy: {
        '/api': { target: API_PROXY_TARGET || 'http://127.0.0.1:3000', changeOrigin: true },
      },
    },
  }
})
