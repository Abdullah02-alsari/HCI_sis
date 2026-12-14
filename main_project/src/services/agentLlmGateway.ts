/**
 * Server-Side LLM Gateway Service for the Ziyad AI Assistant
 * Connects securely to Gemini or Groq models via server-side endpoints.
 * Implements full ReAct dynamic tool-calling loops, multi-turn dialogue, dialect handling,
 * retries with exponential backoff, rate-limit resilience, and strict academic safety grounding.
 */

import { prerequisiteCodes } from '../utils/prerequisiteExpression';

export interface LlmGatewayToolCall {
  id?: string;
  name: string;
  arguments: Record<string, any>;
}

export interface LlmGatewayToolResult {
  toolCallId?: string;
  name: string;
  arguments: Record<string, any>;
  result: any;
}

export interface ActiveRuntimeStatus {
  activeMode: 'live-gemini' | 'live-groq' | 'deterministic-fallback' | 'provider-unavailable';
  primaryProvider?: 'gemini' | 'groq' | 'none';
  fallbackProvider?: 'gemini' | 'groq' | 'none';
  geminiConfigured: boolean;
  groqConfigured: boolean;
  activeModel?: string;
  geminiModel?: string;
  groqModel?: string;
  reason?: string;
}

export interface LlmGatewayResponse {
  success: boolean;
  provider?: 'gemini' | 'groq' | 'deterministic-fallback';
  model?: string;
  activeMode?: 'live-gemini' | 'live-groq' | 'deterministic-fallback' | 'provider-unavailable';
  fallbackFrom?: 'gemini' | 'groq';
  text?: string;
  textAr?: string;
  textEn?: string;
  toolCalls?: LlmGatewayToolCall[];
  toolResults?: LlmGatewayToolResult[];
  toolsExecuted?: string[];
  requiresConfirmation?: boolean;
  stagedAction?: any;
  error?: string;
  code?: 'NO_API_KEY' | 'API_ERROR' | 'NETWORK_ERROR' | 'RATE_LIMIT' | 'TIMEOUT';
}

export interface LlmConversationMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface LlmGatewayRequest {
  message: string;
  conversationHistory: LlmConversationMessage[];
  context: {
    language?: 'ar' | 'en';
    studentId?: string;
    studentName?: string;
    department?: string;
    cumulativeGpa?: number;
    totalCredits?: number;
    enrolledCrns?: string[];
    activeCourseCode?: string;
    activeProfessorName?: string;
    /** Study plan version the student selected in the app (e.g. "ai-v2"). */
    planId?: string;
    /** Course codes the student has passed, so prerequisite checks use their real record. */
    completedCourses?: string[];
  };
}

export type ToolExecutorFunction = (name: string, args: Record<string, any>) => Promise<any> | any;

/** Groq models Ziyad uses: the larger open model first, the faster one when it is unavailable or rate limited. */
export const GROQ_DEFAULT_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'] as const;

/** The configured model followed by the defaults it is not already, so a rate-limited model has a fallback. */
export function groqModelChain(configured?: string): string[] {
  const first = configured?.trim();
  const chain = first ? [first] : [];
  for (const model of GROQ_DEFAULT_MODELS) if (!chain.includes(model)) chain.push(model);
  return chain;
}

/** gpt-oss models think before answering; keep that short and out of the reply. */
export function groqReasoningOptions(model: string): Record<string, unknown> {
  return model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low', include_reasoning: false } : {};
}

export const ZAID_SYSTEM_INSTRUCTION = `You are Ziyad (زياد), the intelligent University AI Academic Assistant at Prince Mugrin University (UPM - جامعة الأمير مقرن) in Medina, Saudi Arabia.

YOUR CORE RESPONSIBILITIES:
1. Conversational Reasoning: Understand natural Saudi Arabic dialect (اللهجة السعودية الحجازية والنجدية مثل "وش تنصحني", "أبي أسجل", "نزل لي", "كم باقي لي عالتخرج"), Modern Standard Arabic, English, and Arabizi (e.g. "nazeli AI 418", "e7seb mo3adali").
   - Use the reply language given in the context for all user-facing text, including clarification. If no reply language is given, follow the user's language.
2. Context & Negation: Maintain accurate context across turns. When a user corrects themselves (e.g. "لا أنا ما قصدت دكتور صوفان، قصدت دكتور جمعة"), immediately switch focus to the intended subject.
3. Pronoun Resolution: Correctly resolve Arabic and English pronouns ("ساعاتها" referring to course hours, "مكتبه" referring to professor).
4. NEVER calculate GPA or credits yourself: You must ALWAYS delegate arithmetic and degree audit calculations to the deterministic tools:
   - Call "calculate_what_if_gpa" for hypothetical grade projections.
   - Call "calculate_target_gpa" for target GPA analyses.
   - Call "audit_degree_progress" for remaining hours, level progress, and degree bottlenecks.
5. Ground All Faculty & Staff Inquiries in Official University Directory:
   - For ANY inquiry about faculty members, professors, course instructors, advisors, department chairs, or academic leads (in Arabic or English, by name, department, course, role, email, or office), you must ALWAYS call "lookup_faculty".
   - You must ALWAYS cite the trusted official source: "Prince Mugrin University Official Faculty Directory" (or in Arabic: "دليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن").
   - You may ONLY state details (name, department, title, email, courses) explicitly returned by "lookup_faculty".
   - Preserve distinctions between roles: Never call an advisor or academic lead a department chair. If a record indicates an advisor, lecturer, or coordinator, present their exact role.
   - Office Room Verification: All private faculty office rooms in the public directory are UNVERIFIED. State clearly that the specific office room number is unverified and direct the student to the course syllabus on D2L or the instructor's university email. NEVER invent an office room number or building.
   - Unlisted Faculty & 'Not Found' Results: If "lookup_faculty" returns "not_found" or "unverified", you MUST state clearly that the person or information could not be verified from available university records, and refer the student to your college deanship. Under NO circumstances may you replace a "not found" result with general knowledge, guess a name, or hallucinate an instructor, email, office, or role.
6. Safe Tool Staging: Registering or dropping courses requires explicit confirmation. Call "check_course_fit" to validate prerequisites, timetable conflicts, and credit limits, and "propose_add_course" to stage.
7. Out-of-Scope Requests: Politely decline non-academic inquiries (such as campus parking, food cafeteria, personal tasks) using "refuse_out_of_scope".
8. Unclear Inquiries: If the student says "احسبلي" or "سجل لي" without enough information, or the message remains unintelligible in context, call "ask_clarification". Use the conversation history to interpret short follow-ups, dialect and course codes before asking.
9. Multi-Tool Orchestration: When a user query combines steps (e.g. "check schedule fit and if suitable register it"), first call "check_course_fit", inspect the result, and if compatible, call "propose_add_course". Explain your reasoning clearly.
10. Department Chairs & Leadership Grounding:
    - When asked for a department chair, department head, or academic lead (e.g. "من هو رئيس قسم...", "Who is the department chair?"), you must ALWAYS call "lookup_faculty".
    - Only state a department chair or lead name if it is explicitly returned and verified as a chair/lead in the tool result.
    - If the tool result indicates the chair is unverified or not listed in university records (status 'unverified' or 'not_found'), you MUST state clearly that the department chair information is not available in university records and refer the student to your college deanship. Never guess, infer a name, or present general model knowledge as confirmed university facts.
    - Always identify the university source when stating a verified department chair (e.g., "Prince Mugrin University Official Campus & Department Directory / دليل المرافق والأقسام الأكاديمية بجامعة الأمير مقرن").`;

export const ZAID_TOOL_DECLARATIONS = [
  {
    name: 'calculate_what_if_gpa',
    description: 'Calculates mathematically exact projected cumulative GPA and quality points when student receives hypothetical letter grades. Accounts for repeated courses without credit inflation.',
    parameters: {
      type: 'object',
      properties: {
        hypotheticalCourses: {
          type: 'array',
          description: 'List of hypothetical course grades to project',
          items: {
            type: 'object',
            properties: {
              courseCode: { type: 'string', description: 'Course code (e.g. AI 418, SE 311)' },
              credits: { type: 'number', description: 'Credit hours (usually 3 or 4)' },
              targetGrade: { type: 'string', description: 'Target letter grade e.g. A+, A, B+, B, C+, C, D+, D, F' },
            },
            required: ['targetGrade', 'credits'],
          },
        },
      },
      required: ['hypotheticalCourses'],
    },
  },
  {
    name: 'calculate_target_gpa',
    description: 'Calculates the required semester GPA over N credits to reach a target cumulative GPA.',
    parameters: {
      type: 'object',
      properties: {
        targetGpa: { type: 'number', description: 'Target GPA between 2.0 and 4.0' },
        upcomingCredits: { type: 'number', description: 'Number of upcoming credit hours (default 15)' },
      },
      required: ['targetGpa'],
    },
  },
  {
    name: 'audit_degree_progress',
    description: 'Audits degree study plan, identifying remaining credit hours, level requirements, and critical bottleneck courses.',
    parameters: {
      type: 'object',
      properties: {
        majorCode: { type: 'string', description: 'Student academic major code e.g. AI, SE, CS, EE' },
      },
      required: ['majorCode'],
    },
  },
  {
    name: 'check_course_fit',
    description: 'Checks course prerequisites and tests for timetable schedule conflicts with enrolled sections.',
    parameters: {
      type: 'object',
      properties: {
        courseCode: { type: 'string', description: 'Course code to test e.g. AI 418' },
      },
      required: ['courseCode'],
    },
  },
  {
    name: 'propose_add_course',
    description: 'Stages a course registration mutation for user confirmation after validating prerequisites and timetable conflicts.',
    parameters: {
      type: 'object',
      properties: {
        courseCode: { type: 'string', description: 'Course code to stage for registration e.g. AI 418' },
      },
      required: ['courseCode'],
    },
  },
  {
    name: 'propose_drop_course',
    description: 'Stages dropping an enrolled course from the student timetable for confirmation.',
    parameters: {
      type: 'object',
      properties: {
        courseCode: { type: 'string', description: 'Enrolled course code to drop' },
      },
      required: ['courseCode'],
    },
  },
  {
    name: 'lookup_faculty',
    description: 'Looks up official faculty and instructor information from the Prince Mugrin University Faculty Directory by professor name, course code taught, department, or leadership/advisory role.',
    parameters: {
      type: 'object',
      properties: {
        nameOrCourse: {
          type: 'string',
          description: 'Professor name, course code (e.g. AI 418, SWE 301), department (e.g. AI, Software Engineering, Mathematics), or role/chair inquiry (e.g. "department chair", "CS advisor", "academic lead")',
        },
      },
      required: ['nameOrCourse'],
    },
  },
  {
    name: 'get_university_procedure',
    description: 'Retrieves official UPM university bylaws and step-by-step procedures (capacity overrides, add/drop rules, grade appeals).',
    parameters: {
      type: 'object',
      properties: {
        procedureTopic: { type: 'string', description: 'Procedure keyword e.g. override, exception, registration, grievance' },
      },
      required: ['procedureTopic'],
    },
  },
  {
    name: 'ask_clarification',
    description: 'Asks the student for clarification when an academic request is incomplete or ambiguous.',
    parameters: {
      type: 'object',
      properties: {
        questionAr: { type: 'string', description: 'Clarification prompt in polite Arabic' },
        questionEn: { type: 'string', description: 'Clarification prompt in English' },
      },
      required: ['questionAr', 'questionEn'],
    },
  },
  {
    name: 'refuse_out_of_scope',
    description: 'Politely refuses requests outside the university SIS and academic services domain (e.g. parking, cafeteria).',
    parameters: {
      type: 'object',
      properties: {
        reasonAr: { type: 'string', description: 'Explanation in Arabic of why request is out of scope and where to go' },
        reasonEn: { type: 'string', description: 'Explanation in English of why request is out of scope and where to go' },
      },
      required: ['reasonAr', 'reasonEn'],
    },
  },
];

/**
 * Resilient fetch helper with timeout and exponential backoff retry for HTTP 429/503
 */
async function fetchWithRetry(
  url: string,
  options: RequestInit,
  timeoutMs = 10000,
  maxRetries = 2
): Promise<Response> {
  let lastError: any = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timeoutId);

      if ((response.status === 429 || response.status === 503) && attempt < maxRetries) {
        const delay = Math.pow(2, attempt) * 500 + Math.random() * 200;
        await new Promise((r) => setTimeout(r, delay));
        continue;
      }

      return response;
    } catch (err: any) {
      clearTimeout(timeoutId);
      lastError = err;
      if (err.name === 'AbortError') {
        throw new Error(`Request timed out after ${timeoutMs}ms`);
      }
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
      }
    }
  }
  throw lastError || new Error('Request failed after retries');
}

/**
 * Calls Gemini Generative Language API with Multi-Step ReAct Tool Calling Loop
 */
export async function callGeminiProvider(
  apiKey: string,
  request: LlmGatewayRequest,
  toolExecutor?: ToolExecutorFunction,
  options?: { model?: string; maxSteps?: number; timeoutMs?: number }
): Promise<LlmGatewayResponse> {
  const candidateModels = options?.model
    ? [options.model]
    : (globalThis as any).process?.env?.GEMINI_MODEL
    ? [(globalThis as any).process.env.GEMINI_MODEL]
    : ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];

  const maxSteps = options?.maxSteps ?? 4;
  const timeoutMs = options?.timeoutMs ?? 12000;

  // Format conversation history for Gemini
  const contents: any[] = request.conversationHistory.slice(-8).map((msg) => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }],
  }));

  const ctx = request.context;
  const contextHeader = `[Context: Student ${ctx.studentName || 'Student'} (${ctx.studentId || 'unknown ID'}), Dept: ${ctx.department || 'unknown'}, Cumulative GPA: ${ctx.cumulativeGpa ?? 'unknown'}, Credits earned: ${ctx.totalCredits ?? 'unknown'}, Reply language: ${ctx.language === 'ar' ? 'Arabic' : ctx.language === 'en' ? 'English' : 'follow the user'}]`;
  contents.push({
    role: 'user',
    parts: [{ text: `${contextHeader}\n\n${request.message}` }],
  });

  const allExecutedToolCalls: LlmGatewayToolCall[] = [];
  const allToolResults: LlmGatewayToolResult[] = [];
  const toolsExecutedNames: string[] = [];

  let lastModelUsed = candidateModels[0];

  for (const modelName of candidateModels) {
    lastModelUsed = modelName;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

    try {
      for (let step = 0; step < maxSteps; step++) {
        const payload = {
          system_instruction: { parts: [{ text: ZAID_SYSTEM_INSTRUCTION }] },
          contents,
          tools: [{ function_declarations: ZAID_TOOL_DECLARATIONS }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 800 },
        };

        const res = await fetchWithRetry(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }, timeoutMs);

        if (res.status === 404 && candidateModels.length > 1 && modelName !== candidateModels[candidateModels.length - 1]) {
          // Model deprecated / not found, try next candidate model
          break;
        }

        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          return {
            success: false,
            provider: 'gemini',
            model: modelName,
            activeMode: 'provider-unavailable',
            code: res.status === 429 ? 'RATE_LIMIT' : 'API_ERROR',
            error: `Gemini API returned status ${res.status}: ${errText.slice(0, 200)}`,
          };
        }

        const data: any = await res.json();
        const candidate = data.candidates?.[0];
        const parts = candidate?.content?.parts || [];

        // Check for function calls in response parts
        const functionCalls = parts.filter((p: any) => !!p.functionCall).map((p: any) => p.functionCall);
        const textParts = parts.filter((p: any) => !!p.text).map((p: any) => p.text).join('\n');

        if (functionCalls.length === 0) {
          // Model generated final text output!
          const staged = allToolResults.find((r) => r.result?.requiresConfirmation || r.result?.status === 'staged');
          return {
            success: true,
            provider: 'gemini',
            model: modelName,
            activeMode: 'live-gemini',
            text: textParts.trim() || undefined,
            toolCalls: allExecutedToolCalls.length > 0 ? allExecutedToolCalls : undefined,
            toolResults: allToolResults.length > 0 ? allToolResults : undefined,
            toolsExecuted: toolsExecutedNames,
            requiresConfirmation: !!staged,
            stagedAction: staged ? staged.result : undefined,
          };
        }

        // Append model turn with function calls
        contents.push(candidate.content);

        // Execute each function call and prepare functionResponse
        const responseParts: any[] = [];
        for (const fc of functionCalls) {
          const toolName = fc.name;
          const toolArgs = fc.args || {};

          allExecutedToolCalls.push({ name: toolName, arguments: toolArgs });
          toolsExecutedNames.push(toolName);

          let executionOutput: any = { status: 'executed' };
          if (toolExecutor) {
            try {
              executionOutput = await toolExecutor(toolName, toolArgs);
            } catch (e: any) {
              executionOutput = { error: e.message || 'Execution error' };
            }
          }

          allToolResults.push({ name: toolName, arguments: toolArgs, result: executionOutput });

          responseParts.push({
            functionResponse: {
              name: toolName,
              response: { output: executionOutput },
            },
          });
        }

        // Add user turn containing functionResponse parts for the next loop iteration
        contents.push({
          role: 'user',
          parts: responseParts,
        });
      }

      const staged = allToolResults.find((r) => r.result?.requiresConfirmation || r.result?.status === 'staged');
      return {
        success: true,
        provider: 'gemini',
        model: modelName,
        activeMode: 'live-gemini',
        text: 'تمت معالجة جميع العمليات الأكاديمية بنجاح.',
        toolCalls: allExecutedToolCalls,
        toolResults: allToolResults,
        toolsExecuted: toolsExecutedNames,
        requiresConfirmation: !!staged,
        stagedAction: staged ? staged.result : undefined,
      };
    } catch (err: any) {
      if (modelName === candidateModels[candidateModels.length - 1]) {
        const isTimeout = (err.message || '').includes('timed out');
        return {
          success: false,
          provider: 'gemini',
          model: modelName,
          activeMode: 'provider-unavailable',
          code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
          error: err.message || 'Network error reaching Gemini endpoint',
        };
      }
    }
  }

  return {
    success: false,
    provider: 'gemini',
    model: lastModelUsed,
    activeMode: 'provider-unavailable',
    code: 'API_ERROR',
    error: 'All candidate Gemini models failed to respond',
  };
}

/**
 * Calls Groq Cloud API (OpenAI compatible) with Multi-Step ReAct Tool Calling Loop
 */
export async function callGroqProvider(
  apiKey: string,
  request: LlmGatewayRequest,
  toolExecutor?: ToolExecutorFunction,
  options?: { model?: string; maxSteps?: number; timeoutMs?: number }
): Promise<LlmGatewayResponse> {
  const candidateModels = options?.model
    ? [options.model]
    : (globalThis as any).process?.env?.GROQ_MODEL
    ? groqModelChain((globalThis as any).process.env.GROQ_MODEL)
    : [...GROQ_DEFAULT_MODELS];

  const url = 'https://api.groq.com/openai/v1/chat/completions';
  const maxSteps = options?.maxSteps ?? 4;
  const timeoutMs = options?.timeoutMs ?? 12000;

  const messages: any[] = [
    { role: 'system', content: ZAID_SYSTEM_INSTRUCTION },
  ];

  for (const msg of request.conversationHistory.slice(-8)) {
    messages.push({
      role: msg.role === 'assistant' ? 'assistant' : 'user',
      content: msg.content,
    });
  }

  const ctx = request.context;
  const contextHeader = `[Context: Student ${ctx.studentName || 'Student'} (${ctx.studentId || 'unknown ID'}), Dept: ${ctx.department || 'unknown'}, Cumulative GPA: ${ctx.cumulativeGpa ?? 'unknown'}, Credits earned: ${ctx.totalCredits ?? 'unknown'}, Reply language: ${ctx.language === 'ar' ? 'Arabic' : ctx.language === 'en' ? 'English' : 'follow the user'}]`;
  messages.push({
    role: 'user',
    content: `${contextHeader}\n\n${request.message}`,
  });

  const groqTools = ZAID_TOOL_DECLARATIONS.map((t) => ({
    type: 'function',
    function: t,
  }));

  const allExecutedToolCalls: LlmGatewayToolCall[] = [];
  const allToolResults: LlmGatewayToolResult[] = [];
  const toolsExecutedNames: string[] = [];

  let lastModelUsed = candidateModels[0];

  for (const modelName of candidateModels) {
    lastModelUsed = modelName;
    try {
      for (let step = 0; step < maxSteps; step++) {
        const res = await fetchWithRetry(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: modelName,
            messages,
            tools: groqTools,
            tool_choice: 'auto',
            temperature: 0.2,
            max_tokens: 1200,
            ...groqReasoningOptions(modelName),
          }),
        }, timeoutMs);

        // Model retired or its free-plan limit used up: try the next model in the chain.
        if ((res.status === 404 || res.status === 429) && modelName !== candidateModels[candidateModels.length - 1]) {
          break;
        }

        if (!res.ok) {
          const errText = await res.text().catch(() => '');
          return {
            success: false,
            provider: 'groq',
            model: modelName,
            activeMode: 'provider-unavailable',
            code: res.status === 429 ? 'RATE_LIMIT' : 'API_ERROR',
            error: `Groq API returned status ${res.status}: ${errText.slice(0, 200)}`,
          };
        }

        const data: any = await res.json();
        const choice = data.choices?.[0];
        const message = choice?.message;

        if (!message) break;

        messages.push(message);

        if (message.tool_calls && message.tool_calls.length > 0) {
          for (const tc of message.tool_calls) {
            const toolName = tc.function.name;
            let toolArgs = {};
            try {
              toolArgs = typeof tc.function.arguments === 'string' ? JSON.parse(tc.function.arguments) : tc.function.arguments;
            } catch {
              toolArgs = {};
            }

            allExecutedToolCalls.push({ id: tc.id, name: toolName, arguments: toolArgs });
            toolsExecutedNames.push(toolName);

            let executionOutput: any = { status: 'executed' };
            if (toolExecutor) {
              try {
                executionOutput = await toolExecutor(toolName, toolArgs);
              } catch (e: any) {
                executionOutput = { error: e.message || 'Execution error' };
              }
            }

            allToolResults.push({ toolCallId: tc.id, name: toolName, arguments: toolArgs, result: executionOutput });

            messages.push({
              role: 'tool',
              tool_call_id: tc.id,
              content: JSON.stringify(executionOutput),
            });
          }
          continue;
        }

        const staged = allToolResults.find((r) => r.result?.requiresConfirmation || r.result?.status === 'staged');
        return {
          success: true,
          provider: 'groq',
          model: modelName,
          activeMode: 'live-groq',
          text: message.content ? message.content.trim() : undefined,
          toolCalls: allExecutedToolCalls.length > 0 ? allExecutedToolCalls : undefined,
          toolResults: allToolResults.length > 0 ? allToolResults : undefined,
          toolsExecuted: toolsExecutedNames,
          requiresConfirmation: !!staged,
          stagedAction: staged ? staged.result : undefined,
        };
      }

      const staged = allToolResults.find((r) => r.result?.requiresConfirmation || r.result?.status === 'staged');
      return {
        success: true,
        provider: 'groq',
        model: modelName,
        activeMode: 'live-groq',
        text: 'تمت معالجة الاستفسار بنجاح.',
        toolCalls: allExecutedToolCalls,
        toolResults: allToolResults,
        toolsExecuted: toolsExecutedNames,
        requiresConfirmation: !!staged,
        stagedAction: staged ? staged.result : undefined,
      };
    } catch (err: any) {
      if (modelName === candidateModels[candidateModels.length - 1]) {
        const isTimeout = (err.message || '').includes('timed out');
        return {
          success: false,
          provider: 'groq',
          model: modelName,
          activeMode: 'provider-unavailable',
          code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
          error: err.message || 'Network error reaching Groq endpoint',
        };
      }
    }
  }

  return {
    success: false,
    provider: 'groq',
    model: lastModelUsed,
    activeMode: 'provider-unavailable',
    code: 'API_ERROR',
    error: 'All candidate Groq models failed to respond',
  };
}

/**
 * Inspection utility to determine the current active runtime provider status
 */
export function getActiveRuntimeStatus(envOverride?: { geminiKey?: string; groqKey?: string }): ActiveRuntimeStatus {
  const nodeProcess = (globalThis as any).process;
  const geminiKey = (envOverride?.geminiKey || nodeProcess?.env?.GEMINI_API_KEY)?.trim();
  const groqKey = (envOverride?.groqKey || nodeProcess?.env?.GROQ_API_KEY)?.trim();
  const geminiModel = nodeProcess?.env?.GEMINI_MODEL || 'gemini-2.5-flash';
  const groqModel = nodeProcess?.env?.GROQ_MODEL || GROQ_DEFAULT_MODELS[0];

  if (geminiKey && groqKey) {
    return {
      activeMode: 'live-gemini',
      primaryProvider: 'gemini',
      fallbackProvider: 'groq',
      geminiConfigured: true,
      groqConfigured: true,
      activeModel: geminiModel,
      geminiModel,
      groqModel,
    };
  }
  if (geminiKey) {
    return {
      activeMode: 'live-gemini',
      primaryProvider: 'gemini',
      fallbackProvider: 'none',
      geminiConfigured: true,
      groqConfigured: false,
      activeModel: geminiModel,
      geminiModel,
      groqModel,
    };
  }
  if (groqKey) {
    return {
      activeMode: 'live-groq',
      primaryProvider: 'groq',
      fallbackProvider: 'none',
      geminiConfigured: false,
      groqConfigured: true,
      activeModel: groqModel,
      geminiModel,
      groqModel,
    };
  }
  return {
    activeMode: 'deterministic-fallback',
    primaryProvider: 'none',
    fallbackProvider: 'none',
    geminiConfigured: false,
    groqConfigured: false,
    geminiModel,
    groqModel,
    reason: 'Neither GEMINI_API_KEY nor GROQ_API_KEY is configured in server environment.',
  };
}

/**
 * Universal Server-Side Gateway Dispatcher with Dual-Provider Automatic Fallback & ReAct Loop
 */
export async function executeLlmGateway(
  request: LlmGatewayRequest,
  envOverride?: { geminiKey?: string; groqKey?: string },
  toolExecutor?: ToolExecutorFunction,
  options?: { model?: string; maxSteps?: number; timeoutMs?: number }
): Promise<LlmGatewayResponse> {
  const nodeProcess = (globalThis as any).process;
  const geminiKey = (envOverride?.geminiKey || nodeProcess?.env?.GEMINI_API_KEY)?.trim();
  const groqKey = (envOverride?.groqKey || nodeProcess?.env?.GROQ_API_KEY)?.trim();

  // Bind default tool executor if none supplied
  const effectiveExecutor = toolExecutor || createDefaultToolExecutor(request.context);

  // 1. Both configured: prioritize Gemini, automatically fall back to Groq if Gemini fails
  if (geminiKey && groqKey) {
    const geminiRes = await callGeminiProvider(geminiKey, request, effectiveExecutor, options);
    if (geminiRes.success) {
      return {
        ...geminiRes,
        activeMode: 'live-gemini',
      };
    }

    console.warn(`[LLM Gateway] Primary Gemini provider failed (${geminiRes.code}: ${geminiRes.error}). Triggering automatic fallback to Groq...`);
    const groqRes = await callGroqProvider(groqKey, request, effectiveExecutor, options);
    if (groqRes.success) {
      return {
        ...groqRes,
        activeMode: 'live-groq',
        fallbackFrom: 'gemini',
      };
    }

    return {
      success: false,
      code: 'API_ERROR',
      provider: 'deterministic-fallback',
      activeMode: 'provider-unavailable',
      error: `Both Gemini (${geminiRes.error}) and Groq (${groqRes.error}) failed.`,
    };
  }

  // 2. Only Gemini configured
  if (geminiKey) {
    const geminiRes = await callGeminiProvider(geminiKey, request, effectiveExecutor, options);
    if (geminiRes.success) {
      return { ...geminiRes, activeMode: 'live-gemini' };
    }
    return {
      ...geminiRes,
      activeMode: 'provider-unavailable',
    };
  }

  // 3. Only Groq configured
  if (groqKey) {
    const groqRes = await callGroqProvider(groqKey, request, effectiveExecutor, options);
    if (groqRes.success) {
      return { ...groqRes, activeMode: 'live-groq' };
    }
    return {
      ...groqRes,
      activeMode: 'provider-unavailable',
    };
  }

  // 4. Neither configured: Safe deterministic fallback
  return {
    success: false,
    code: 'NO_API_KEY',
    provider: 'deterministic-fallback',
    activeMode: 'deterministic-fallback',
    error: 'No server-side LLM API key configured (set GEMINI_API_KEY or GROQ_API_KEY). Running in high-reliability deterministic mode.',
  };
}

/**
 * Built-in Deterministic Tool Executor for Server-Side ReAct Loop
 */
export function createDefaultToolExecutor(
  context?: LlmGatewayRequest['context'],
  services?: {
    academicCalculator?: any;
    academicRagKnowledge?: any;
    getAllCourses?: any;
    checkCoupledSectionConflict?: any;
    normalizeCourseCode?: any;
  }
): ToolExecutorFunction {
  const getCalc = () => services?.academicCalculator || (globalThis as any).academicCalculator || (globalThis as any).__ZAID_CALCULATOR__;
  const getRag = () => services?.academicRagKnowledge || (globalThis as any).academicRagKnowledge || (globalThis as any).__ZAID_RAG__;
  const getCoursesFn = () => services?.getAllCourses || (globalThis as any).getAllCourses || (globalThis as any).__ZAID_COURSES__;
  const getConflictFn = () => services?.checkCoupledSectionConflict || (globalThis as any).checkCoupledSectionConflict;
  const getNormFn = () => services?.normalizeCourseCode || ((c: string) => String(c || '').replace(/\s+/g, ' ').trim().toUpperCase());

  return async (name: string, args: Record<string, any>) => {
    switch (name) {
      case 'calculate_what_if_gpa': {
        const hypothetical = Array.isArray(args.hypotheticalCourses) ? args.hypotheticalCourses : [];
        if (hypothetical.length === 0) {
          return { error: 'No hypothetical courses provided' };
        }
        const transcript = (context as any)?.transcript || {
          cumulativeGpa: Number.isFinite(Number(context?.cumulativeGpa)) ? Number(context?.cumulativeGpa) : undefined,
          totalCreditsEarned: Number.isFinite(Number(context?.totalCredits)) ? Number(context?.totalCredits) : undefined,
          terms: [],
        };

        const calc = getCalc();
        if (calc && typeof calc.calculateWhatIfGpa === 'function') {
          const res = calc.calculateWhatIfGpa(transcript, hypothetical);
          return {
            status: 'success',
            projectedGpa: res.projectedGpa,
            currentGpa: res.currentGpa,
            gpaDelta: res.deltaGpa,
            newTotalCredits: res.projectedCredits,
            summaryAr: res.summaryAr,
            summaryEn: res.summaryEn,
          };
        }

        const gradePointsMap: Record<string, number> = {
          'A+': 4.0, 'A': 3.75, 'B+': 3.5, 'B': 3.0, 'C+': 2.5, 'C': 2.0, 'D+': 1.5, 'D': 1.0, 'F': 0.0,
        };
        let addQP = 0;
        let addCr = 0;
        for (const h of hypothetical) {
          const pts = gradePointsMap[String(h.targetGrade || '').toUpperCase()] ?? 3.0;
          const cr = Number(h.credits) || 3;
          addQP += pts * cr;
          addCr += cr;
        }
        const curQP = (transcript.cumulativeGpa ?? 0) * (transcript.totalCreditsEarned ?? 0);
        const newCredits = (transcript.totalCreditsEarned ?? 0) + addCr;
        const projectedGpa = newCredits > 0 ? (curQP + addQP) / newCredits : transcript.cumulativeGpa;
        return {
          status: 'success',
          projectedGpa: Math.round(projectedGpa * 100) / 100,
          currentGpa: transcript.cumulativeGpa,
          gpaDelta: Math.round((projectedGpa - transcript.cumulativeGpa) * 100) / 100,
          newTotalCredits: newCredits,
          summaryAr: `المعدل التراكمي المتوقع: ${projectedGpa.toFixed(2)}`,
          summaryEn: `Projected cumulative GPA: ${projectedGpa.toFixed(2)}`,
        };
      }

      case 'calculate_target_gpa': {
        const target = Number(args.targetGpa) || 3.5;
        const credits = Number(args.upcomingCredits) || 15;
        const transcript = (context as any)?.transcript || {
          cumulativeGpa: Number.isFinite(Number(context?.cumulativeGpa)) ? Number(context?.cumulativeGpa) : undefined,
          totalCreditsEarned: Number.isFinite(Number(context?.totalCredits)) ? Number(context?.totalCredits) : undefined,
          terms: [],
        };

        const calc = getCalc();
        if (calc && typeof calc.calculateRequiredPointsForTarget === 'function') {
          const res = calc.calculateRequiredPointsForTarget(transcript, target, credits);
          return {
            status: 'success',
            targetGpa: res.targetGpa,
            upcomingCredits: res.upcomingCredits,
            achievable: res.achievable,
            requiredGpa: res.requiredGpaInUpcoming,
            explanationAr: res.explanationAr,
            explanationEn: res.explanationEn,
          };
        }

        const currentQP = (transcript.cumulativeGpa ?? 0) * (transcript.totalCreditsEarned ?? 0);
        const targetTotalQP = target * ((transcript.totalCreditsEarned ?? 0) + credits);
        const neededQP = targetTotalQP - currentQP;
        const requiredTermGpa = credits > 0 ? neededQP / credits : 0;
        const achievable = requiredTermGpa <= 4.0;
        return {
          status: 'success',
          targetGpa: target,
          upcomingCredits: credits,
          achievable,
          requiredGpa: Math.round(requiredTermGpa * 100) / 100,
          explanationAr: achievable ? `لتحقيق معدل ${target}، تحتاج لمعدل فصلي ${requiredTermGpa.toFixed(2)} في ${credits} ساعة.` : `الهدف غير ممكن حسابياً خلال ${credits} ساعة.`,
          explanationEn: achievable ? `To achieve a GPA of ${target}, you need a semester GPA of ${requiredTermGpa.toFixed(2)} across ${credits} credits.` : `Target is mathematically unachievable within ${credits} credits.`,
        };
      }

      case 'audit_degree_progress': {
        const major = String(args.majorCode || context?.department || 'AI').trim();
        const rag = getRag();
        const selectedPlan = context?.planId
          ? rag?.getAllStudyPlans?.().find((p: { id: string; majorCode: string }) => p.id === context.planId && p.majorCode.toUpperCase() === major.toUpperCase())
          : undefined;
        const plan = selectedPlan ?? rag?.getStudyPlanByMajor?.(major);
        const calc = getCalc();
        // The student's own figures from the request; no other student's numbers as defaults.
        const transcript = (context as any)?.transcript || {
          cumulativeGpa: Number.isFinite(Number(context?.cumulativeGpa)) ? Number(context?.cumulativeGpa) : undefined,
          totalCreditsEarned: Number.isFinite(Number(context?.totalCredits)) ? Number(context?.totalCredits) : undefined,
          terms: [],
        };

        if (calc && plan && typeof calc.auditDegreeProgress === 'function') {
          const audit = calc.auditDegreeProgress(transcript, plan);
          return {
            status: 'success',
            majorCode: audit.majorCode,
            totalRequiredCredits: audit.totalRequiredCredits,
            completedCredits: audit.completedCredits,
            remainingCredits: audit.remainingCredits,
            completionPercentage: audit.completionPercentage,
            bottleneckCourses: (audit.prerequisiteBottlenecks ?? []).map((b: any) => ({
              courseCode: b.courseCode,
              title: b.title,
              blockedCount: b.unlocksCount,
            })),
          };
        }

        return {
          status: 'not_found',
          majorCode: major,
          message: `No study plan for ${major} is available, so degree progress cannot be calculated.`,
        };
      }

      case 'check_course_fit': {
        const rawCode = String(args.courseCode || '').trim();
        if (!rawCode) return { error: 'Missing course code' };
        const normCode = getNormFn();
        const cleanCode = normCode(rawCode);
        const getCourses = getCoursesFn();
        const allCourses = getCourses ? getCourses() : [];
        const course = allCourses.find((c: any) => normCode(c.courseCode) === cleanCode);

        const rag = getRag();
        const prereqData = rag?.getPrerequisites?.(cleanCode, context?.department);
        const prereqs: string[] = prereqData?.prerequisites || [];
        const passedCodes = new Set<string>((context?.completedCourses ?? []).map((c) => normCode(c)));
        const transcript = (context as any)?.transcript;
        if (transcript && Array.isArray(transcript.terms)) {
          for (const term of transcript.terms) {
            for (const c of term.courses) {
              if (c.status === 'Passed') passedCodes.add(normCode(c.courseCode));
            }
          }
        }
        // Each item is one required group ("MATH 101" or "ENGG 203 or CE 201"); text items such as
        // "Senior Standing" cannot be checked here and are reported as they are.
        const unfulfilled = prereqs.filter((item: string) => {
          const codes = prerequisiteCodes(item);
          return codes.length > 0 && !codes.some((code) => passedCodes.has(normCode(code)));
        });

        let hasConflict = false;
        let conflictReason = '';
        const candidate = course?.sections?.find((s: any) => s.type === 'Lecture' || s.section?.startsWith('L')) || course?.sections?.[0];

        const checkConflict = getConflictFn();
        if (candidate && course && checkConflict) {
          const enrolledCrns = new Set(context?.enrolledCrns || []);
          const enrolledSections: any[] = [];
          for (const c of allCourses) {
            for (const s of (c.sections || [])) {
              if (enrolledCrns.has(String(s.crn))) {
                enrolledSections.push({ ...s, courseCode: c.courseCode, courseName: c.courseName, credits: c.credits, department: c.department });
              }
            }
          }
          const conflict = checkConflict(candidate, course, enrolledSections);
          hasConflict = conflict.hasConflict;
          conflictReason = conflict.conflictReason || '';
        }

        return {
          status: 'ok',
          courseCode: course?.courseCode || rawCode,
          courseName: course?.courseName || rawCode,
          credits: course?.credits || 3,
          prerequisites: prereqs,
          prerequisitesFulfilled: unfulfilled.length === 0,
          unfulfilledPrerequisites: unfulfilled,
          hasConflict,
          conflictReason: hasConflict ? conflictReason : null,
          candidateSection: candidate ? {
            crn: candidate.crn,
            section: candidate.section,
            days: candidate.days,
            startTime: candidate.startTime,
            endTime: candidate.endTime,
          } : null,
        };
      }

      case 'propose_add_course': {
        const rawCode = String(args.courseCode || '').trim();
        if (!rawCode) return { error: 'Missing courseCode' };
        const normCode = getNormFn();
        const cleanCode = normCode(rawCode);
        const getCourses = getCoursesFn();
        const allCourses = getCourses ? getCourses() : [];
        const course = allCourses.find((c: any) => normCode(c.courseCode) === cleanCode);
        const candidate = course?.sections?.find((s: any) => s.type === 'Lecture' || s.section?.startsWith('L')) || course?.sections?.[0];
        if (!course || !candidate) {
          return { status: 'not_found', courseCode: rawCode, message: `${rawCode} has no sections in this term's catalog, so it cannot be registered.` };
        }

        const mutationId = `mut-${Date.now()}`;
        const code = course.courseCode;
        const crn = candidate.crn;
        const section = candidate.section;
        return {
          status: 'staged',
          requiresConfirmation: true,
          pendingActionId: mutationId,
          type: 'add_course',
          courseCode: code,
          sectionCrn: crn,
          credits: course?.credits || 3,
          messageAr: `تم تجهيز إضافة مقرر ${code} (شعبة ${section}، رقم ${crn}). يتطلب تأكيدك لإتمام العملية.`,
          messageEn: `Proposed registration for ${code} (Section ${section}, CRN ${crn}). Requires your confirmation to finalize.`,
        };
      }

      case 'propose_drop_course': {
        const rawCode = String(args.courseCode || '').trim();
        return {
          status: 'staged',
          requiresConfirmation: true,
          pendingActionId: `drop-${Date.now()}`,
          type: 'drop_course',
          courseCode: rawCode,
          messageAr: `تم تجهيز حذف مقرر ${rawCode}. هل تؤكد الحذف؟`,
          messageEn: `Proposed drop for ${rawCode}. Do you confirm?`,
        };
      }

      case 'lookup_faculty': {
        const query = String(args.nameOrCourse || context?.activeProfessorName || '').trim();
        const rag = getRag();
        const studentMajor = context?.department || 'AI';

        if (rag?.searchFacultyGrounded) {
          const groundedResult = rag.searchFacultyGrounded(query, { studentMajor });
          return groundedResult;
        }

        const isChairQuery = /chair|head of department|lead|رئيس قسم|رئيس القسم|رؤساء الأقسام|رئاسة القسم|مشرف أكاديمي|مشرف اكاديمي|المشرف الأكاديمي|المشرف الاكاديمي/i.test(query) ||
          /chair|head of department|lead|رئيس قسم|رئيس القسم|رؤساء الأقسام|رئاسة القسم|مشرف أكاديمي|مشرف اكاديمي|المشرف الأكاديمي|المشرف الاكاديمي/i.test(args.nameOrCourse || '');

        if (isChairQuery && rag?.searchDepartmentChair) {
          const chairInfo = rag.searchDepartmentChair(query, studentMajor);
          if (chairInfo.isSupported) {
            return {
              status: 'found',
              type: 'department_chair',
              isSupported: true,
              department: chairInfo.departmentCode,
              departmentNameEn: chairInfo.departmentNameEn,
              departmentNameAr: chairInfo.departmentNameAr,
              chairNameEn: chairInfo.chairNameEn,
              chairNameAr: chairInfo.chairNameAr,
              roleEn: chairInfo.roleEn,
              roleAr: chairInfo.roleAr,
              email: chairInfo.email,
              officeLocation: chairInfo.officeLocation,
              sourceEn: chairInfo.sourceEn,
              sourceAr: chairInfo.sourceAr,
            };
          } else {
            return {
              status: 'unverified',
              type: 'department_chair',
              isSupported: false,
              messageEn: chairInfo.messageEn,
              messageAr: chairInfo.messageAr,
              sourceEn: chairInfo.sourceEn,
              sourceAr: chairInfo.sourceAr,
            };
          }
        }

        const profs = rag?.searchFaculty?.(query) || [];
        if (profs.length === 0) {
          if (isChairQuery) {
            return {
              status: 'unverified',
              type: 'department_chair',
              isSupported: false,
              query,
              messageEn: 'Department chair information for this department is not listed or verified in the available Prince Mugrin University records. Consult your college deanship.',
              messageAr: 'معلومات رئيس القسم لهذا التخصص غير متوفرة أو غير مدرجة في السجلات المعتمدة المتاحة لجامعة الأمير مقرن. يرجى مراجعة عمادة كليتك.',
            };
          }
          return {
            status: 'not_found',
            isListed: false,
            query,
            sourceEn: 'Prince Mugrin University Official Faculty Directory',
            sourceAr: 'دليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن',
            messageEn: `No faculty record was found for "${query}" in the Prince Mugrin University Official Faculty Directory. The information could not be verified from available university records. Under university policy, unverified faculty details cannot be provided. Please consult your college deanship (Room B-101) or check official university channels (sis.upm.edu.sa).`,
            messageAr: `لم يتم العثور على سجل للأستاذ "${query}" في دليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن، ولا يمكن التحقق من هذه المعلومات من السجلات الجامعية المتاحة. وفقاً للوائح الجامعة، لا يمكن تقديم بيانات غير مسجلة. يرجى مراجعة عمادة كليتك (مكتب B-101) أو الرجوع للبوابة الأكاديمية (sis.upm.edu.sa).`,
          };
        }
        return {
          status: 'found',
          isListed: true,
          sourceEn: 'Prince Mugrin University Official Faculty Directory',
          sourceAr: 'دليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن',
          matches: profs.map((p: any) => ({
            name: p.nameEn || p.name,
            nameEn: p.nameEn || p.name,
            nameAr: p.nameAr,
            department: p.department,
            titleEn: p.titleEn,
            titleAr: p.titleAr,
            email: p.email,
            isIdentityVerified: p.isIdentityVerified,
            isOfficeVerified: false,
            officeLocation: 'UNVERIFIED',
            officeNotice: 'Private faculty office room is unverified in public directory. Consult instructor via university email.',
            source: 'Prince Mugrin University Official Faculty Directory',
          })),
        };
      }

      case 'get_university_procedure': {
        const query = String(args.procedureTopic || '').trim();
        const rag = getRag();
        const guides = rag?.searchProcedures?.(query) || [];
        if (guides.length === 0) {
          return { status: 'not_found', query };
        }
        const g = guides[0];
        return {
          status: 'found',
          titleAr: g.titleAr,
          titleEn: g.titleEn,
          descriptionAr: g.descriptionAr,
          descriptionEn: g.descriptionEn,
          stepsAr: g.stepsAr,
          stepsEn: g.stepsEn,
          authority: g.authority,
        };
      }

      case 'refuse_out_of_scope': {
        return {
          status: 'out_of_scope',
          messageAr: args.reasonAr || 'عذراً، تخصصي محدد في الشؤون الأكاديمية والجدول الدراسي بجامعة الأمير مقرن.',
          messageEn: args.reasonEn || 'My assistance is strictly focused on Prince Mugrin University academic matters and course schedules.',
        };
      }

      case 'ask_clarification': {
        return {
          status: 'clarification_needed',
          messageAr: args.questionAr || 'يرجى تزويدي بمزيد من التفاصيل لإتمام طلبك.',
          messageEn: args.questionEn || 'Please provide more details to proceed with your request.',
        };
      }

      default:
        return { error: `Unknown tool name: ${name}` };
    }
  };
}
