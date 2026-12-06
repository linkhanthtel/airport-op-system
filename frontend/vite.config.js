import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The world map shapes (about 750 kB, loaded only with the map) are the one large chunk.
  build: { chunkSizeWarningLimit: 800 },
  server: {
    port: 5173,
    // Dev proxy: REST and the live-updates WebSocket go to FastAPI.
    proxy: { '/api': { target: 'http://localhost:8000', ws: true } },
  },
})
