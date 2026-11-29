import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({ base: '/world/', plugins: [react()], build: { outDir: '../world', emptyOutDir: true, assetsInlineLimit: 0, chunkSizeWarningLimit: 1500 } })
