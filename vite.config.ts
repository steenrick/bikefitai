import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // Relative paths so the built site works on GitHub Pages and locally.
  base: './',
  plugins: [react()],
  server: { host: true, port: 5173 },
  test: { environment: 'node' },
})
