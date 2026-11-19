/**
 * Server-Side LLM Gateway Service for Zaid AI Assistant
 * Connects securely to Gemini or Groq free-tier models via server-side endpoints.
 * Enforces structured tool calling, multi-turn dialogue, dialect handling, and prompt grounding.
 */

export interface LlmGatewayToolCall {
  name: string;
  arguments: Record<string, any>;
}

export interface LlmGatewayResponse {
  success: boolean;
  provider?: 'gemini' | 'groq' | 'deterministic-fallback';
  model?: string;
  text?: string;
  textAr?: string;
  textEn?: string;
  toolCalls?: LlmGatewayToolCall[];
  error?: string;
  code?: 'NO_API_KEY' | 'API_ERROR' | 'NETWORK_ERROR' | 'RATE_LIMIT';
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
8. Incomplete Inquiries: If the student says "احسبلي" or "سجل لي" without enough information, call "ask_clarification".`;

export const ZAID_TOOL_DECLARATIONS = [
  {
    name: 'calculate_what_if_gpa',
    description: 'Calculates mathematically exact projected cumulative GPA and quality points when student receives hypothetical letter grades.',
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
        majorCode: { type: 'string', description: 'Major department code e.g. AI, SE, CS, FC' },
      },
      required: ['majorCode'],
    },
  },
  {
    name: 'check_course_fit',
    description: 'Validates timetable conflicts, prerequisite requirements, and credit limits for a course section.',
    parameters: {
      type: 'object',
      properties: {
        courseCode: { type: 'string', description: 'Course code to check e.g. AI 418' },
        candidateCrn: { type: 'string', description: 'Optional 5-digit CRN' },
      },
      required: ['courseCode'],
    },
  },
  {
    name: 'propose_add_course',
    description: 'Stages a course registration mutation for user confirmation after validating prerequisites and conflicts.',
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
    description: 'Politely refuses requests outside the university SIS and academic services domain.',
    parameters: {
      type: 'object',
      properties: {
        reasonAr: { type: 'string', description: 'Explanation in Arabic why this request is out of scope' },
        reasonEn: { type: 'string', description: 'Explanation in English why this request is out of scope' },
      },
      required: ['reasonAr', 'reasonEn'],
    },
  },
];

/**
 * Calls Gemini Generative Language API
 */
export async function callGeminiProvider(
  apiKey: string,
  request: LlmGatewayRequest
): Promise<LlmGatewayResponse> {
  const modelName = 'gemini-1.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;

  // Format conversation history for Gemini
  const contents = request.conversationHistory.slice(-8).map((msg) => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.content }],
  }));

  // Append latest user message with student context summary
  const ctx = request.context;
  const contextHeader = `[Context: Student ${ctx.studentName || 'Hussain'} (${ctx.studentId || '4312422'}), Dept: ${ctx.department || 'AI'}, Cumulative GPA: ${ctx.cumulativeGpa || 3.01}, Credits: ${ctx.totalCredits || 86}]`;
  contents.push({
    role: 'user',
    parts: [{ text: `${contextHeader}\n\n${request.message}` }],
  });

  const payload = {
    system_instruction: {
      parts: [{ text: ZAID_SYSTEM_INSTRUCTION }],
    },
    contents,
    tools: [
      {
        function_declarations: ZAID_TOOL_DECLARATIONS,
      },
    ],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 800,
    },
  };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        success: false,
        provider: 'gemini',
        model: modelName,
        code: 'API_ERROR',
        error: `Gemini API returned status ${res.status}: ${errText.slice(0, 200)}`,
      };
    }

    const data: any = await res.json();
    const candidate = data.candidates?.[0];
    const parts = candidate?.content?.parts || [];

    const toolCalls: LlmGatewayToolCall[] = [];
    let textResponse = '';

    for (const part of parts) {
      if (part.functionCall) {
        toolCalls.push({
          name: part.functionCall.name,
          arguments: part.functionCall.args || {},
        });
      }
      if (part.text) {
        textResponse += part.text;
      }
    }

    return {
      success: true,
      provider: 'gemini',
      model: modelName,
      text: textResponse.trim() || undefined,
      toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
    };
  } catch (err: any) {
    return {
      success: false,
      provider: 'gemini',
      model: modelName,
      code: 'NETWORK_ERROR',
      error: err.message || 'Network error reaching Gemini endpoint',
    };
  }
}

/**
 * Calls Groq Cloud API (OpenAI compatible)
 */
export async function callGroqProvider(
  apiKey: string,
  request: LlmGatewayRequest
): Promise<LlmGatewayResponse> {
  const modelName = 'llama-3.3-70b-versatile';
  const url = 'https://api.groq.com/openai/v1/chat/completions';

  const messages: any[] = [
    { role: 'system', content: ZAID_SYSTEM_INSTRUCTION },
  ];

  for (const m of request.conversationHistory.slice(-8)) {
    messages.push({ role: m.role, content: m.content });
  }

  const ctx = request.context;
  const contextHeader = `[Context: Student ${ctx.studentName || 'Hussain'} (${ctx.studentId || '4312422'}), Dept: ${ctx.department || 'AI'}, Cumulative GPA: ${ctx.cumulativeGpa || 3.01}, Credits: ${ctx.totalCredits || 86}]`;
  messages.push({
    role: 'user',
    content: `${contextHeader}\n\n${request.message}`,
  });

  const groqTools = ZAID_TOOL_DECLARATIONS.map((t) => ({
    type: 'function',
    function: t,
  }));

  try {
    const res = await fetch(url, {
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
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        success: false,
        provider: 'groq',
        model: modelName,
        code: 'API_ERROR',
        error: `Groq API returned status ${res.status}: ${errText.slice(0, 200)}`,
      };
    }

    const data: any = await res.json();
    const choice = data.choices?.[0];
    const message = choice?.message;

    const toolCalls: LlmGatewayToolCall[] = [];
    if (message?.tool_calls) {
      for (const tc of message.tool_calls) {
        try {
          toolCalls.push({
            name: tc.function.name,
            arguments: typeof tc.function.arguments === 'string' ? JSON.parse(tc.function.arguments) : tc.function.arguments,
          });
        } catch {}
      }
    }

    return {
      success: true,
      provider: 'groq',
      model: modelName,
      text: message?.content ? message.content.trim() : undefined,
      toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
    };
  } catch (err: any) {
    return {
      success: false,
      provider: 'groq',
      model: modelName,
      code: 'NETWORK_ERROR',
      error: err.message || 'Network error reaching Groq endpoint',
    };
  }
}

/**
 * Universal Server-Side Gateway Dispatcher
 * Selects available provider based on environment variables.
 */
export async function executeLlmGateway(
  request: LlmGatewayRequest,
  envOverride?: { geminiKey?: string; groqKey?: string }
): Promise<LlmGatewayResponse> {
  const nodeProcess = (globalThis as any).process;
  const geminiKey = envOverride?.geminiKey || (nodeProcess?.env?.GEMINI_API_KEY);
  const groqKey = envOverride?.groqKey || (nodeProcess?.env?.GROQ_API_KEY);

  if (geminiKey && geminiKey.trim()) {
    return await callGeminiProvider(geminiKey.trim(), request);
  }

  if (groqKey && groqKey.trim()) {
    return await callGroqProvider(groqKey.trim(), request);
  }

  return {
    success: false,
    code: 'NO_API_KEY',
    provider: 'deterministic-fallback',
    error: 'No server-side LLM API key configured (set GEMINI_API_KEY or GROQ_API_KEY). Running in high-reliability deterministic mode.',
  };
}
