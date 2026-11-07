import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// A static site: no dev proxy and no API, unlike apps/web.
export default defineConfig({
  plugins: [react()],
})
