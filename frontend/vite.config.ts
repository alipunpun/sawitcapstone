import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const BACKEND_HTTP = 'http://127.0.0.1:3000'
const BACKEND_WS = 'ws://127.0.0.1:3000'

const proxyConfig = {
  // Proxy REST API
  '/api': {
    target: BACKEND_HTTP,
    changeOrigin: true,
  },
  // Proxy WebSocket detection & viewer
  '/ws/detection': {
    target: BACKEND_WS,
    ws: true,
    changeOrigin: true,
  },
  '/ws/view': {
    target: BACKEND_WS,
    ws: true,
    changeOrigin: true,
  },
  // Proxy WebSocket stream (untuk simulator dari browser)
  '/ws/stream': {
    target: BACKEND_WS,
    ws: true,
    changeOrigin: true,
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: proxyConfig,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    proxy: proxyConfig,
  },
})
