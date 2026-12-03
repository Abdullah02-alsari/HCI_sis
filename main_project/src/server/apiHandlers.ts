/**
 * Server-side API for the SIS portal, written once and used in two places:
 *  - development: the Vite dev-server middleware in vite.config.ts
 *  - production: the Vercel function built by scripts/build-vercel-output.mjs
 *
 * Routes:
 *   POST /api/sis-login      demo-account sign-in (or forwarded to the Python SIS bridge)
 *   GET  /api/agent/status   which language-model provider is configured
 *   POST /api/agent/chat     Ziyad language-model gateway with tool calling
 *   POST /api/stt            speech to text (Groq Whisper)           } see ziyadSpeech.ts
 *   POST /api/translate      translation for Ziyad's 8 languages     }
 *   GET|POST /api/tts        Ziyad's voice (Azure Speech or Edge)    }
 */
import { DEMO_PASSWORD, findDemoStudent } from '../data/demoAccounts';
import type { StudentUser } from '../types/auth';
import { handleStt, handleTranslate, handleTts } from './ziyadSpeech';

export interface ApiRequest {
  method: string;
  /** Path such as "/api/agent/chat" (no query string). */
  path: string;
  query: URLSearchParams;
  body: string;
  ip: string;
}

export interface ApiEnv {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  GROQ_API_KEY?: string;
  GROQ_MODEL?: string;
  /** Optional base URL of server/sis_backend.py (e.g. http://127.0.0.1:8000) for non-demo accounts. */
  SIS_BACKEND_URL?: string;
  /** Optional Azure Speech (free F0 tier works) for Ziyad's voice; without it the Edge read-aloud voices are used. */
  FISH_API_KEY?: string;
  FISH_MODEL?: string;
  ZIYAD_FISH_VOICE_ID?: string;
  AZURE_SPEECH_KEY?: string;
  AZURE_SPEECH_REGION?: string;
  /** Set to "off" to disable the Edge read-aloud voices (the browser's own voices are used instead). */
  ZIYAD_EDGE_TTS?: string;
}

export interface ApiResponse {
  status: number;
  headers: Record<string, string>;
  body: string | Uint8Array;
}

const json = (status: number, data: unknown, headers: Record<string, string> = {}): ApiResponse => ({
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  body: JSON.stringify(data),
});

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 60_000;
const loginAttempts = new Map<string, number[]>();

/** Successful sign-in payload. `user` is what the browser reads; the flat fields match sis_backend.py. */
export function loginSuccessBody(user: StudentUser) {
  return {
    status: 'success',
    user,
    student_id: user.id,
    student_name: user.name,
    department: user.department,
    academic_standing: user.standing,
  };
}

async function handleLogin(req: ApiRequest, env: ApiEnv): Promise<ApiResponse> {
  if (req.method !== 'POST') return json(405, { detail: 'Method Not Allowed' });

  const now = Date.now();
  const recent = (loginAttempts.get(req.ip) ?? []).filter(t => now - t < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    loginAttempts.set(req.ip, recent);
    return json(429, { detail: 'تجاوزت الحد المسموح لمحاولات تسجيل الدخول. يرجى الانتظار دقيقة واحدة (Rate limit exceeded).' });
  }
  recent.push(now);
  loginAttempts.set(req.ip, recent);

  let data: { username?: unknown; password?: unknown };
  try {
    data = JSON.parse(req.body || '{}');
  } catch {
    return json(400, { detail: 'Invalid JSON body' });
  }
  const username = String(data.username ?? '').trim();
  const password = String(data.password ?? '');
  if (!username || !password) return json(400, { detail: 'يرجى إدخال الرقم الجامعي وكلمة المرور (Enter your student ID and password).' });

  const demo = findDemoStudent(username);
  if (demo) {
    return password === DEMO_PASSWORD
      ? json(200, loginSuccessBody(demo))
      : json(401, { detail: 'اسم المستخدم أو كلمة المرور غير صحيحة (Invalid student ID or password).' });
  }

  const bridge = env.SIS_BACKEND_URL?.trim().replace(/\/+$/, '');
  if (bridge) {
    try {
      const res = await fetch(`${bridge}/api/sis-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
        signal: AbortSignal.timeout(12_000),
      });
      return { status: res.status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, body: await res.text() };
    } catch (error) {
      return json(503, { code: 'BRIDGE_UNAVAILABLE', detail: `SIS bridge unreachable: ${error instanceof Error ? error.message : String(error)}` });
    }
  }

  // This server cannot verify non-demo university accounts; the browser falls back to its local-profile rules.
  return json(404, {
    code: 'ACCOUNT_NOT_VERIFIABLE',
    detail: 'This server can only verify the demo accounts. Upload your transcript to use a local profile.',
  });
}

function providerStatus(env: ApiEnv) {
  const geminiKey = env.GEMINI_API_KEY?.trim();
  const groqKey = env.GROQ_API_KEY?.trim();
  const geminiModel = env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash';
  const groqModel = env.GROQ_MODEL?.trim() || 'openai/gpt-oss-120b';
  const primary = geminiKey ? 'gemini' : groqKey ? 'groq' : 'none';
  return {
    status: 'online',
    service: 'Ziyad AI Agent Gateway',
    institution: 'Prince Mugrin University (UPM)',
    activeMode: geminiKey ? 'live-gemini' : groqKey ? 'live-groq' : 'deterministic-fallback',
    primaryProvider: primary,
    fallbackProvider: geminiKey && groqKey ? 'groq' : 'none',
    geminiConfigured: !!geminiKey,
    groqConfigured: !!groqKey,
    geminiModel,
    groqModel,
    speechToText: groqKey ? 'groq-whisper' : 'browser',
    voice: env.FISH_API_KEY?.trim() ? 'fish' : env.AZURE_SPEECH_KEY?.trim() && env.AZURE_SPEECH_REGION?.trim() ? 'azure' : env.ZIYAD_EDGE_TTS === 'off' ? 'browser' : 'edge',
    languages: ['ar', 'en', 'ur', 'id', 'tr', 'bn', 'fa', 'fr', 'ja', 'ko', 'es', 'ru', 'zh', 'hi'],
  };
}

async function handleAgentChat(req: ApiRequest, env: ApiEnv): Promise<ApiResponse> {
  if (req.method !== 'POST') return json(405, { detail: 'Method Not Allowed' });
  const geminiKey = env.GEMINI_API_KEY?.trim();
  const groqKey = env.GROQ_API_KEY?.trim();
  if (!geminiKey && !groqKey) {
    return json(200, {
      success: false,
      code: 'NO_API_KEY',
      provider: 'deterministic-fallback',
      activeMode: 'deterministic-fallback',
      message: 'No server-side LLM API key configured (set GEMINI_API_KEY or GROQ_API_KEY). Running in high-reliability deterministic mode.',
    });
  }
  try {
    const requestPayload = JSON.parse(req.body || '{}');
    // Loaded on demand so sign-in, status and TTS do not pull in the course catalog.
    const [gateway, rag, calc, courses, conflicts] = await Promise.all([
      import('../services/agentLlmGateway'),
      import('../services/academicRagKnowledge'),
      import('../services/academicCalculator'),
      import('../data/coursesData'),
      import('../utils/conflictDetector'),
    ]);
    const toolExecutor = gateway.createDefaultToolExecutor(requestPayload.context, {
      academicCalculator: calc.academicCalculator,
      academicRagKnowledge: rag.academicRagKnowledge,
      getAllCourses: courses.getAllCourses,
      checkCoupledSectionConflict: conflicts.checkCoupledSectionConflict,
      normalizeCourseCode: calc.normalizeCourseCode,
    });
    const result = await gateway.executeLlmGateway(requestPayload, { geminiKey, groqKey }, toolExecutor);
    return json(200, result);
  } catch (error) {
    return json(200, {
      success: false,
      code: 'API_ERROR',
      provider: 'deterministic-fallback',
      activeMode: 'provider-unavailable',
      error: error instanceof Error ? error.message : 'Server-side LLM gateway execution error',
    });
  }
}

/** Handles one API request; returns null when the path is not an API route. */
export async function handleApiRequest(req: ApiRequest, env: ApiEnv): Promise<ApiResponse | null> {
  const path = req.path.replace(/\/+$/, '');
  switch (path) {
    case '/api/sis-login':
      return handleLogin(req, env);
    case '/api/agent/status':
      return json(200, providerStatus(env));
    case '/api/agent/chat':
      return handleAgentChat(req, env);
    case '/api/tts':
      return handleTts(req, env);
    case '/api/stt':
      return handleStt(req, env);
    case '/api/translate':
      return handleTranslate(req, env);
    default:
      return path.startsWith('/api/') || path === '/api' ? json(404, { detail: `Unknown API route ${path}` }) : null;
  }
}

/** Minimal Node request/response shapes (avoids a dependency on @types/node in the app build). */
interface NodeRequestLike {
  method?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
  on(event: 'data', listener: (chunk: Uint8Array | string) => void): unknown;
  on(event: 'end', listener: () => void): unknown;
  on(event: 'error', listener: (error: Error) => void): unknown;
}
interface NodeResponseLike {
  statusCode: number;
  setHeader(name: string, value: string): unknown;
  end(body?: string | Uint8Array): unknown;
}

function readBody(req: NodeRequestLike): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Uint8Array[] = [];
    const encoder = new TextEncoder();
    req.on('data', chunk => chunks.push(typeof chunk === 'string' ? encoder.encode(chunk) : chunk));
    req.on('end', () => {
      const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
      const merged = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.length; }
      resolve(new TextDecoder().decode(merged));
    });
    req.on('error', reject);
  });
}

/**
 * Node (req, res) adapter shared by the Vite middleware and the Vercel function.
 * A rewritten request (/api?__path=agent/chat, as the Vercel route sends it) is handled as /api/agent/chat.
 */
export async function handleNodeRequest(req: NodeRequestLike, res: NodeResponseLike, env: ApiEnv): Promise<boolean> {
  const url = new URL(req.url || '/', 'http://localhost');
  const rewritten = url.searchParams.get('__path');
  url.searchParams.delete('__path');
  const path = rewritten !== null ? `/api/${rewritten.replace(/^\/+/, '')}` : url.pathname;
  if (!path.startsWith('/api')) return false;

  const forwarded = req.headers['x-forwarded-for'];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded)?.split(',')[0].trim() || req.socket?.remoteAddress || 'unknown';
  const body = req.method === 'POST' ? await readBody(req) : '';
  const result = await handleApiRequest({ method: req.method || 'GET', path, query: url.searchParams, body, ip }, env);
  if (!result) return false;
  res.statusCode = result.status;
  for (const [name, value] of Object.entries(result.headers)) res.setHeader(name, value);
  res.end(result.body);
  return true;
}

/** Reads the API settings from an environment object such as process.env. */
export function apiEnvFrom(source: Record<string, string | undefined>): ApiEnv {
  return {
    GEMINI_API_KEY: source.GEMINI_API_KEY,
    GEMINI_MODEL: source.GEMINI_MODEL,
    GROQ_API_KEY: source.GROQ_API_KEY,
    GROQ_MODEL: source.GROQ_MODEL,
    SIS_BACKEND_URL: source.SIS_BACKEND_URL,
    FISH_API_KEY: source.FISH_API_KEY,
    FISH_MODEL: source.FISH_MODEL,
    ZIYAD_FISH_VOICE_ID: source.ZIYAD_FISH_VOICE_ID,
    AZURE_SPEECH_KEY: source.AZURE_SPEECH_KEY,
    AZURE_SPEECH_REGION: source.AZURE_SPEECH_REGION,
    ZIYAD_EDGE_TTS: source.ZIYAD_EDGE_TTS,
  };
}
