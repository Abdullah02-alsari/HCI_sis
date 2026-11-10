import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react({ jsxImportSource: '@portal-i18n' }), tailwindcss()],
  resolve: {
    alias: { '@portal-i18n': fileURLToPath(new URL('./src/i18n', import.meta.url)) },
  },
  // Keep the local JSX display boundary and app on the same context instance.
  optimizeDeps: {
    exclude: ['@portal-i18n/jsx-runtime', '@portal-i18n/jsx-dev-runtime'],
    include: ['react', 'react-dom/client', 'lucide-react'],
    noDiscovery: true,
  },
  server: {
    host: '0.0.0.0',
    port: 5000,
    strictPort: true,
    allowedHosts: true,
    fs: {
      allow: ['..'],
    },
  },
})

