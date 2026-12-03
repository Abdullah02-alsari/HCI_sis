import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'

function loadLocalEnvFiles() {
  const envCandidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../.env'),
    path.resolve(process.cwd(), '../server/.env'),
    path.resolve(process.cwd(), 'server/.env'),
  ];

  for (const envPath of envCandidates) {
    if (fs.existsSync(envPath)) {
      try {
        const content = fs.readFileSync(envPath, 'utf8');
        for (const line of content.split(/\r?\n/)) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('#')) continue;
          const eqIdx = trimmed.indexOf('=');
          if (eqIdx > 0) {
            const key = trimmed.slice(0, eqIdx).trim();
            let val = trimmed.slice(eqIdx + 1).trim();
            if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
              val = val.slice(1, -1);
            }
            if (key && !process.env[key] && val) {
              process.env[key] = val;
            }
          }
        }
      } catch {}
    }
  }
}
loadLocalEnvFiles();

/**
 * Serves /api/* in development with the same handlers the production Vercel function uses
 * (src/server/apiHandlers.ts), so dev and production behave the same.
 */
function serverGatewayPlugin() {
  return {
    name: 'server-gateway-middleware',
    configureServer(server: any) {
      server.middlewares.use(async (req: any, res: any, next: (error?: unknown) => void) => {
        if (!req.url?.startsWith('/api')) return next();
        try {
          loadLocalEnvFiles();
          const api = await server.ssrLoadModule('/src/server/apiHandlers.ts');
          const handled = await api.handleNodeRequest(req, res, api.apiEnvFrom(process.env));
          if (!handled) next();
        } catch (error) {
          next(error);
        }
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), serverGatewayPlugin()],
  server: {
    host: '0.0.0.0',
    port: 5000,
    strictPort: true,
    allowedHosts: true,
    watch: {
      ignored: ['**/dist/**', '**/node_modules/**'],
    },
    fs: {
      allow: ['..'],
    },
  },
})
