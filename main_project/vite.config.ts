import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import https from 'node:https'
import http from 'node:http'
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

function serverGatewayPlugin() {
  const loginAttempts: Record<string, number[]> = {};
  const RATE_LIMIT_MAX = 5;
  const RATE_LIMIT_WINDOW = 60000;

  return {
    name: 'server-gateway-middleware',
    configureServer(server: any) {
      // 1. Text-To-Speech Proxy Middleware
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

      // 2. SIS Login Endpoint with Rate Limiting (max 5 per minute)
      server.middlewares.use('/api/sis-login', (req: any, res: any) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end('Method Not Allowed');
          return;
        }

        const ip = req.socket?.remoteAddress || '127.0.0.1';
        const now = Date.now();
        loginAttempts[ip] = (loginAttempts[ip] || []).filter((t) => now - t < RATE_LIMIT_WINDOW);

        if (loginAttempts[ip].length >= RATE_LIMIT_MAX) {
          res.statusCode = 429;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({
            detail: 'تجاوزت الحد المسموح لمحاولات تسجيل الدخول. يرجى الانتظار دقيقة واحدة (Rate limit exceeded).'
          }));
          return;
        }

        loginAttempts[ip].push(now);

        let body = '';
        req.on('data', (chunk: any) => { body += chunk; });
        req.on('end', () => {
          try {
            const data = JSON.parse(body || '{}');
            const username = String(data.username || '').replace(/@.*$/, '').trim();
            const password = String(data.password || '');

            if (username === '4312422' && (password === 'password' || password === 'Hussain@2024' || password === '123456')) {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({
                status: 'success',
                student_id: '4312422',
                student_name: 'Hussain Omar Alsari',
                academic_standing: 'Good Standing',
                cumulative_gpa: 3.01,
                total_credits_earned: 86
              }));
            } else {
              res.statusCode = 401;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ detail: 'اسم المستخدم أو كلمة المرور غير صحيحة' }));
            }
          } catch {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ detail: 'Invalid JSON body' }));
          }
        });
      });

      // 3. Agent Gateway Status Endpoint (/api/agent/status)
      server.middlewares.use('/api/agent/status', async (_req: any, res: any) => {
        try {
          loadLocalEnvFiles();
          const geminiKey = process.env.GEMINI_API_KEY?.trim();
          const groqKey = process.env.GROQ_API_KEY?.trim();
          const geminiModel = process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
          const groqModel = process.env.GROQ_MODEL?.trim() || 'llama-3.3-70b-versatile';

          let activeMode = 'deterministic-fallback';
          let primary = 'none';
          let fallback = 'none';

          if (geminiKey && groqKey) {
            activeMode = 'live-gemini';
            primary = 'gemini';
            fallback = 'groq';
          } else if (geminiKey) {
            activeMode = 'live-gemini';
            primary = 'gemini';
          } else if (groqKey) {
            activeMode = 'live-groq';
            primary = 'groq';
          }

          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({
            status: 'online',
            service: 'Zaid AI Agent Gateway',
            institution: 'Prince Mugrin University (UPM)',
            activeMode,
            primaryProvider: primary,
            fallbackProvider: fallback,
            geminiConfigured: !!geminiKey,
            groqConfigured: !!groqKey,
            geminiModel,
            groqModel,
          }));
        } catch (e: any) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: e.message }));
        }
      });

      // 4. Server-Side Agent Chat Gateway (/api/agent/chat) with ReAct Tool Loop
      server.middlewares.use('/api/agent/chat', (req: any, res: any) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end('Method Not Allowed');
          return;
        }

        let body = '';
        req.on('data', (chunk: any) => { body += chunk; });
        req.on('end', async () => {
          loadLocalEnvFiles();
          const geminiKey = process.env.GEMINI_API_KEY?.trim();
          const groqKey = process.env.GROQ_API_KEY?.trim();

          if (!geminiKey && !groqKey) {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({
              success: false,
              code: 'NO_API_KEY',
              provider: 'deterministic-fallback',
              activeMode: 'deterministic-fallback',
              message: 'No server-side LLM API key configured (set GEMINI_API_KEY or GROQ_API_KEY). Running in high-reliability deterministic mode.'
            }));
            return;
          }

          try {
            const requestPayload = JSON.parse(body || '{}');
            const gatewayModule = await server.ssrLoadModule('/src/services/agentLlmGateway.ts');
            const ragModule = await server.ssrLoadModule('/src/services/academicRagKnowledge.ts');
            const calcModule = await server.ssrLoadModule('/src/services/academicCalculator.ts');
            const coursesModule = await server.ssrLoadModule('/src/data/coursesData.ts');
            const conflictModule = await server.ssrLoadModule('/src/utils/conflictDetector.ts');

            const toolExecutor = gatewayModule.createDefaultToolExecutor(requestPayload.context, {
              academicCalculator: calcModule.academicCalculator,
              academicRagKnowledge: ragModule.academicRagKnowledge,
              getAllCourses: coursesModule.getAllCourses,
              checkCoupledSectionConflict: conflictModule.checkCoupledSectionConflict,
              normalizeCourseCode: calcModule.normalizeCourseCode,
            });
            const result = await gatewayModule.executeLlmGateway(
              requestPayload,
              { geminiKey, groqKey },
              toolExecutor
            );

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify(result));
          } catch (err: any) {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({
              success: false,
              code: 'API_ERROR',
              provider: 'deterministic-fallback',
              activeMode: 'provider-unavailable',
              error: err.message || 'Server-side LLM gateway execution error'
            }));
          }
        });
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
