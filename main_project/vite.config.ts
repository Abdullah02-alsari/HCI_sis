import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import https from 'node:https'
import http from 'node:http'

function serverGatewayPlugin() {
  return {
    name: 'tts-proxy-middleware',
    configureServer(server: any) {
      server.middlewares.use('/api/tts', (req: any, res: any) => {
        try {
          const parsedUrl = new URL(req.url, 'http://localhost:5000');
          const q = parsedUrl.searchParams.get('q') || '';
          const lang = parsedUrl.searchParams.get('lang') || 'ar';

          if (!q.trim()) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end('Missing text query parameter "q"');
            return;
          }

          // Limit query length per Google TTS protocol
          const targetUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(lang)}&client=tw-ob&q=${encodeURIComponent(q.slice(0, 140))}`;
          const client = targetUrl.startsWith('https') ? https : http;

          const proxyReq = client.get(
            targetUrl,
            {
              headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                'Referer': 'https://translate.google.com/',
                'Accept': '*/*',
              },
            },
            (proxyRes) => {
              res.writeHead(proxyRes.statusCode || 200, {
                'Content-Type': proxyRes.headers['content-type'] || 'audio/mpeg',
                'Cache-Control': 'public, max-age=86400',
                'Access-Control-Allow-Origin': '*',
                'Accept-Ranges': 'bytes',
              });
              proxyRes.pipe(res);
            }
          );

          proxyReq.on('error', (err) => {
            console.warn('[TTS Proxy] Request error:', err.message);
            res.statusCode = 502;
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end(err.message);
          });
        } catch (e: any) {
          console.warn('[TTS Proxy] Exception:', e.message);
          res.statusCode = 500;
          res.end(e.message);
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

