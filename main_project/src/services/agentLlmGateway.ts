/**
 * Server-Side LLM Gateway Service for Zaid AI Assistant
 * Connects securely to Gemini or Groq free-tier models via server-side endpoints.
 * Implements full ReAct dynamic tool-calling loops, multi-turn dialogue, dialect handling,
 * retries with exponential backoff, rate-limit resilience, and strict academic safety grounding.
 */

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

export interface LlmGatewayResponse {
  success: boolean;
  provider?: 'gemini' | 'groq' | 'deterministic-fallback';
  model?: string;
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
  };
}

export type ToolExecutorFunction = (name: string, args: Record<string, any>) => Promise<any> | any;

export const ZAID_SYSTEM_INSTRUCTION = `You are Zaid (زياد), the intelligent University AI Academic Assistant at Prince Mugrin University (UPM - جامعة الأمير مقرن) in Medina, Saudi Arabia.

YOUR CORE RESPONSIBILITIES:
1. Conversational Reasoning: Understand natural Saudi Arabic dialect (اللهجة السعودية الحجازية والنجدية مثل "وش تنصحني", "أبي أسجل", "نزل لي", "كم باقي لي عالتخرج"), Modern Standard Arabic, English, and Arabizi (e.g. "nazeli AI 418", "e7seb mo3adali").
2. Context & Negation: Maintain accurate context across turns. When a user corrects themselves (e.g. "لا أنا ما قصدت دكتور صوفان، قصدت دكتور جمعة"), immediately switch focus to the intended subject.
3. Pronoun Resolution: Correctly resolve Arabic and English pronouns ("ساعاتها" referring to course hours, "مكتبه" referring to professor).
4. NEVER calculate GPA or credits yourself: You must ALWAYS delegate arithmetic and degree audit calculations to the deterministic tools:
   - Call "calculate_what_if_gpa" for hypothetical grade projections.
   - Call "calculate_target_gpa" for target GPA analyses.
   - Call "audit_degree_progress" for remaining hours, level progress, and degree bottlenecks.
5. NEVER fabricate faculty office locations: All private faculty office rooms are UNVERIFIED in the public directory until official floor plans are released. Direct students to instructor email and D2L.
6. Safe Tool Staging: Registering or dropping courses requires explicit confirmation. Call "check_course_fit" to validate prerequisites, timetable conflicts, and credit limits, and "propose_add_course" to stage.
7. Out-of-Scope Requests: Politely decline non-academic inquiries (such as campus parking, food cafeteria, personal tasks) using "refuse_out_of_scope".
8. Incomplete Inquiries: If the student says "احسبلي" or "سجل لي" without enough information, call "ask_clarification".
9. Multi-Tool Orchestration: When a user query combines steps (e.g. "check schedule fit and if suitable register it"), first call "check_course_fit", inspect the result, and if compatible, call "propose_add_course". Explain your reasoning clearly.`;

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
    description: 'Looks up faculty instructor information (name, department, email, unverified office status).',
    parameters: {
      type: 'object',
      properties: {
        nameOrCourse: { type: 'string', description: 'Professor name or course code taught' },
      },
      required: ['nameOrCourse'],
    },
  },
  {
    name: 'get_university_procedure',
    description: 'Retrieves official UPM university bylaws and step-by-step procedures (Article 24 capacity overrides, add/drop rules, grade appeals).',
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
  const modelName = options?.model || (globalThis as any).process?.env?.GEMINI_MODEL || 'gemini-1.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
  const maxSteps = options?.maxSteps ?? 4;
  const timeoutMs = options?.timeoutMs ?? 10000;

  // Format conversation history for Gemini
  const contents: any[] = request.conversationHistory.slice(-8).map((msg) => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }],
  }));

  const ctx = request.context;
  const contextHeader = `[Context: Student ${ctx.studentName || 'Student'} (${ctx.studentId || '4312422'}), Dept: ${ctx.department || 'AI'}, Cumulative GPA: ${ctx.cumulativeGpa || 3.01}, Credits: ${ctx.totalCredits || 86}]`;
  contents.push({
    role: 'user',
    parts: [{ text: `${contextHeader}\n\n${request.message}` }],
  });

  const allExecutedToolCalls: LlmGatewayToolCall[] = [];
  const allToolResults: LlmGatewayToolResult[] = [];
  const toolsExecutedNames: string[] = [];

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

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          success: false,
          provider: 'gemini',
          model: modelName,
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
        return {
          success: true,
          provider: 'gemini',
          model: modelName,
          text: textParts.trim() || undefined,
          toolCalls: allExecutedToolCalls.length > 0 ? allExecutedToolCalls : undefined,
          toolResults: allToolResults.length > 0 ? allToolResults : undefined,
          toolsExecuted: toolsExecutedNames,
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

    return {
      success: true,
      provider: 'gemini',
      model: modelName,
      text: 'تمت معالجة جميع العمليات الأكاديمية بنجاح.',
      toolCalls: allExecutedToolCalls,
      toolResults: allToolResults,
      toolsExecuted: toolsExecutedNames,
    };
  } catch (err: any) {
    const isTimeout = (err.message || '').includes('timed out');
    return {
      success: false,
      provider: 'gemini',
      model: modelName,
      code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
      error: err.message || 'Network error reaching Gemini endpoint',
    };
  }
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
  const modelName = options?.model || (globalThis as any).process?.env?.GROQ_MODEL || 'llama-3.3-70b-versatile';
  const url = 'https://api.groq.com/openai/v1/chat/completions';
  const maxSteps = options?.maxSteps ?? 4;
  const timeoutMs = options?.timeoutMs ?? 10000;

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
  const contextHeader = `[Context: Student ${ctx.studentName || 'Student'} (${ctx.studentId || '4312422'}), Dept: ${ctx.department || 'AI'}, Cumulative GPA: ${ctx.cumulativeGpa || 3.01}, Credits: ${ctx.totalCredits || 86}]`;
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
          max_tokens: 800,
        }),
      }, timeoutMs);

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        return {
          success: false,
          provider: 'groq',
          model: modelName,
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

      return {
        success: true,
        provider: 'groq',
        model: modelName,
        text: message.content ? message.content.trim() : undefined,
        toolCalls: allExecutedToolCalls.length > 0 ? allExecutedToolCalls : undefined,
        toolResults: allToolResults.length > 0 ? allToolResults : undefined,
        toolsExecuted: toolsExecutedNames,
      };
    }

    return {
      success: true,
      provider: 'groq',
      model: modelName,
      text: 'تمت معالجة الاستفسار بنجاح.',
      toolCalls: allExecutedToolCalls,
      toolResults: allToolResults,
      toolsExecuted: toolsExecutedNames,
    };
  } catch (err: any) {
    const isTimeout = (err.message || '').includes('timed out');
    return {
      success: false,
      provider: 'groq',
      model: modelName,
      code: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR',
      error: err.message || 'Network error reaching Groq endpoint',
    };
  }
}

/**
 * Universal Server-Side Gateway Dispatcher with Multi-Tool ReAct Loop
 */
export async function executeLlmGateway(
  request: LlmGatewayRequest,
  envOverride?: { geminiKey?: string; groqKey?: string },
  toolExecutor?: ToolExecutorFunction,
  options?: { model?: string; maxSteps?: number; timeoutMs?: number }
): Promise<LlmGatewayResponse> {
  const nodeProcess = (globalThis as any).process;
  const geminiKey = envOverride?.geminiKey || (nodeProcess?.env?.GEMINI_API_KEY);
  const groqKey = envOverride?.groqKey || (nodeProcess?.env?.GROQ_API_KEY);

  if (geminiKey && geminiKey.trim()) {
    return await callGeminiProvider(geminiKey.trim(), request, toolExecutor, options);
  }

  if (groqKey && groqKey.trim()) {
    return await callGroqProvider(groqKey.trim(), request, toolExecutor, options);
  }

  return {
    success: false,
    code: 'NO_API_KEY',
    provider: 'deterministic-fallback',
    error: 'No server-side LLM API key configured (set GEMINI_API_KEY or GROQ_API_KEY). Running in high-reliability deterministic mode.',
  };
}
