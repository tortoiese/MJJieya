import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// VITE_API_MODE=real 이면 /api 를 로컬 Spring 백엔드(8080)로 프록시한다. 기본은 mock.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': { target: 'http://localhost:8080', changeOrigin: true } },
  },
})
