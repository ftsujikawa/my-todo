import { defineConfig, mergeConfig } from 'vite'
import base from './vite.config.ts'

export default mergeConfig(base, defineConfig({
  define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify('/api') },
  server: { port: 8101, proxy: { '/api': { target: 'http://127.0.0.1:3101' } } },
}))
