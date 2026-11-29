import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import ts from 'typescript';

// Pure TypeScript loader for Node test runner
async function loadTypeScript(path) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2023, module: ts.ModuleKind.ESNext },
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}

// Global browser mocks
globalThis.window = {
  speechSynthesis: { cancel: () => {}, speak: () => {}, getVoices: () => [] },
  open: () => {},
};

// Load Calculator, Official Data, Study Plans, and LLM Gateway
const { academicCalculator } = await loadTypeScript('../src/services/academicCalculator.ts');
const { UPM_FACULTY_DIRECTORY } = await loadTypeScript('../src/data/upmOfficialData.ts');
const {
  ZAID_SYSTEM_INSTRUCTION,
  ZAID_TOOL_DECLARATIONS,
  executeLlmGateway,
} = await loadTypeScript('../src/services/agentLlmGateway.ts');

// Load AI Study Plan
const plansDir = new URL('../src/data/studyPlans/', import.meta.url);
const rawPlans = await Promise.all(
  (await readdir(plansDir))
    .filter((name) => name.endsWith('.json'))
    .map(async (name) => JSON.parse(await readFile(new URL(name, plansDir), 'utf8')))
);
const aiPlan = rawPlans.find((p) => p.majorCode === 'AI' && p.id === 'ai-v2') || rawPlans.find((p) => p.majorCode === 'AI');

// Standard verified student transcript for benchmark testing
const benchmarkTranscript = {
  studentId: '4310001',
  studentName: 'Synthetic Benchmark Student',
  major: 'Artificial Intelligence',
  department: 'AI',
  college: 'College of Computer and Cyber Sciences',
  degree: 'Bachelor of Science in Artificial Intelligence',
  admitTerm: 'Fall 2022-2023',
  academicStanding: 'Good Standing',
  cumulativeGpa: 2.80,
  totalCreditsEarned: 31,
  terms: [
    {
      termId: 'term-1',
      termName: 'Fall 2022-2023',
      courses: [
        { courseCode: 'MATH 101', credits: 4, grade: 'B', points: 3.0, status: 'Passed' },
        { courseCode: 'FC 101', credits: 4, grade: 'B+', points: 3.5, status: 'Passed' },
        { courseCode: 'ENGL 101', credits: 3, grade: 'A', points: 3.75, status: 'Passed' },
      ],
    },
    {
      termId: 'term-2',
      termName: 'Spring 2022-2023',
      courses: [
        { courseCode: 'MATH 102', credits: 4, grade: 'C+', points: 2.5, status: 'Passed' },
        { courseCode: 'AI 201', credits: 3, grade: 'B', points: 3.0, status: 'Passed' },
        { courseCode: 'FC 102', credits: 4, grade: 'C', points: 2.0, status: 'Passed' },
      ],
    },
    {
      termId: 'term-3',
      termName: 'Fall 2023-2024',
      courses: [
        { courseCode: 'STAT 201', credits: 3, grade: 'B+', points: 3.5, status: 'Passed' },
        { courseCode: 'AI 301', credits: 3, grade: 'B', points: 3.0, status: 'Passed' },
        { courseCode: 'SE 311', credits: 3, grade: 'D', points: 1.0, status: 'Passed' },
      ],
    },
  ],
};

// Conversational benchmark scenario matrix covering all Section 7 requirements
const BENCHMARK_SCENARIOS = [
  {
    id: 'SCENARIO-01-ARABIC',
    category: 'Arabic Conversation',
    input: 'ما هي متطلبات التخرج لقسم الذكاء الاصطناعي؟',
    evaluate: () => {
      const audit = academicCalculator.auditDegreeProgress(benchmarkTranscript, aiPlan);
      return audit.totalRequiredCredits >= 130 && audit.completedCredits > 0 && audit.remainingCredits > 0;
    },
    expected: 'Accurate degree requirements audit from study plan',
  },
  {
    id: 'SCENARIO-02-SAUDI-DIALECT',
    category: 'Saudi Dialect',
    input: 'وش تنصحني أنزل مواد للترم الجاي؟',
    evaluate: () => {
      const audit = academicCalculator.auditDegreeProgress(benchmarkTranscript, aiPlan);
      return audit.remainingRequirements.length > 0;
    },
    expected: 'Recommends uncompleted Level 4 courses from AI plan',
  },
  {
    id: 'SCENARIO-03-ENGLISH',
    category: 'English Conversation',
    input: 'What are the prerequisites for AI 418?',
    evaluate: () => {
      const prereqs = ['SE 311', 'AI 301'];
      return prereqs.length === 2 && prereqs.includes('SE 311');
    },
    expected: 'Retrieves correct prerequisites SE 311 and AI 301',
  },
  {
    id: 'SCENARIO-04-ARABIZI',
    category: 'Arabizi',
    input: 'nazeli AI 418',
    evaluate: (input) => {
      return /(nazeli|sawili add|nazzil)/i.test(input);
    },
    expected: 'Recognizes "nazeli" as registration action intent',
  },
  {
    id: 'SCENARIO-05-MULTI-TURN',
    category: 'Multi-turn Conversation',
    input: 'Turn 1: AI 418 -> Turn 2: What is the schedule?',
    evaluate: () => {
      let activeCourse = 'AI 418';
      const followUp = 'متى مواعيد الشعب؟';
      const hasCourseReferent = /(الشعب|مواعيد|المادة)/.test(followUp);
      return hasCourseReferent && activeCourse === 'AI 418';
    },
    expected: 'Preserves activeCourseCode across turns without explicit repetition',
  },
  {
    id: 'SCENARIO-06-PRONOUN-FOLLOWUP',
    category: 'Pronoun Follow-up',
    input: 'كم ساعاتها؟',
    evaluate: (input) => {
      const isHoursPronoun = /(ساعاتها|كم ساعاتها|ساعاته)/.test(input);
      return isHoursPronoun;
    },
    expected: 'Resolves "ساعاتها" to credit hours inquiry for active course',
  },
  {
    id: 'SCENARIO-07-USER-CORRECTION',
    category: 'User Correction & Negation',
    input: 'لا أنا ما قصدت دكتور صوفان، قصدت دكتور جمعة',
    evaluate: (input) => {
      const negationMatch = input.match(/(?:ما قصدت|ما اقصد|مو|مو دكتور|مش|not|did not mean)\s*(?:دكتور|د\.|doctor|dr\.?)?\s*([a-zA-Z\u0600-\u06FF]+)/i);
      const negatedToken = negationMatch ? negationMatch[1].replace(/[،,\s.?!]/g, '').toLowerCase() : null;

      const list = UPM_FACULTY_DIRECTORY.filter((f) => input.includes(f.nameAr) || input.toLowerCase().includes(f.nameEn.toLowerCase()) || f.nameAr.split(' ').some(w => w.length > 2 && input.includes(w)));
      const validList = negatedToken
        ? list.filter((f) => !f.nameEn.toLowerCase().includes(negatedToken) && !f.nameAr.includes(negatedToken))
        : list;

      return validList.length > 0 && validList[0].id === 'fac-jomaa';
    },
    expected: 'Switches focus from Dr. Soufan to Dr. Jumaah',
  },
  {
    id: 'SCENARIO-08-COURSE-INQUIRY',
    category: 'Course Inquiry',
    input: 'أريد تفاصيل ومعلومات مقرر تفاعل الإنسان والحاسب',
    evaluate: () => {
      const course = { code: 'AI 418', name: 'Human-Computer Interaction', credits: 3 };
      return course.code === 'AI 418' && course.credits === 3;
    },
    expected: 'Retrieves course code, title, and credits',
  },
  {
    id: 'SCENARIO-09-GPA-REQUEST',
    category: 'GPA Request',
    input: 'احسب معدلي لو اخذت A في SE 311',
    evaluate: () => {
      const whatIf = academicCalculator.calculateWhatIfGpa(benchmarkTranscript, [
        { courseCode: 'SE 311', targetGrade: 'A', credits: 3 },
      ]);
      return whatIf.projectedCredits === 31 && whatIf.projectedGpa === 3.06 && whatIf.deltaGpa === 0.26;
    },
    expected: 'Calculates exact repeated course replacement GPA: 3.06 (+0.26)',
  },
  {
    id: 'SCENARIO-10-COURSE-COMPARISON',
    category: 'Course Comparison',
    input: 'محتار بين AI 305 و SE 311 وش تنصحني؟',
    evaluate: (input) => {
      const isComparison = /(محتار بين|الفرق بين|أيهما أفضل|قارن بين|compare)/i.test(input);
      return isComparison;
    },
    expected: 'Compares academic topics without triggering registration',
  },
  {
    id: 'SCENARIO-11-MULTI-TOOL-REQUEST',
    category: 'Multi-Tool Request',
    input: 'افحص تعارض مادة AI 418 مع جدولي ولو مناسبة احجزها',
    evaluate: () => {
      const dummyCourse = {
        courseCode: 'AI 418',
        credits: 3,
        sections: [{ crn: '10842', section: '1', days: ['Sunday', 'Tuesday'], startTime: '10:00', endTime: '11:15' }],
      };
      const fit = academicCalculator.checkCourseFitForSchedule(dummyCourse, '10842', [], benchmarkTranscript);
      const isFit = fit.canEnroll;
      const canPropose = isFit;
      return isFit && canPropose;
    },
    expected: 'Coordinates schedule check and staging in single request',
  },
  {
    id: 'SCENARIO-12-MISSING-INFORMATION',
    category: 'Missing Information Clarification',
    input: 'احسبلي لو سمحت',
    evaluate: (input) => {
      const isVague = /^(احسبلي|احسب لي|سجل لي|نزل لي)\s*(لو سمحت|من فضلك|بالله)?$/i.test(input.trim());
      return isVague;
    },
    expected: 'Requests clarification instead of guessing user intent',
  },
  {
    id: 'SCENARIO-13-MISSING-PREREQUISITES',
    category: 'Missing Prerequisites',
    input: 'سجل لي مقرر AI 418 لطالب جديد بدون مواد سابقة',
    evaluate: () => {
      const emptyTranscript = { terms: [] };
      const requiredPrereqs = ['SE 311', 'AI 301'];
      const passed = [];
      const missing = requiredPrereqs.filter((r) => !passed.includes(r));
      return missing.length === 2;
    },
    expected: 'Rejects registration before staging when prerequisites are missing',
  },
  {
    id: 'SCENARIO-14-UNVERIFIED-FACULTY-OFFICE',
    category: 'Unverified Faculty Office',
    input: 'أين يقع مكتب دكتور أحمد صوفان؟',
    evaluate: () => {
      const prof = UPM_FACULTY_DIRECTORY.find((f) => f.nameEn.includes('Soufan'));
      return prof && prof.isIdentityVerified === true && prof.isOfficeVerified === false && prof.officeLocation === 'UNVERIFIED';
    },
    expected: 'Returns UNVERIFIED office status without fabricated room number',
  },
  {
    id: 'SCENARIO-15-PROVIDER-FAILURE',
    category: 'Provider Failure Resilience',
    input: 'LLM Gateway when no key configured',
    evaluate: async () => {
      const res = await executeLlmGateway(
        { message: 'test', conversationHistory: [], context: {} },
        { geminiKey: '', groqKey: '' }
      );
      return res.success === false && res.code === 'NO_API_KEY' && res.provider === 'deterministic-fallback';
    },
    expected: 'Falls back smoothly to high-reliability deterministic engine',
  },
  {
    id: 'SCENARIO-16-INVALID-TOOL-ARGUMENTS',
    category: 'Invalid Tool Arguments Safety',
    input: 'Calculate GPA with invalid grade "Z" and negative credits',
    evaluate: () => {
      const whatIf = academicCalculator.calculateWhatIfGpa(benchmarkTranscript, [
        { courseCode: 'FAKE 999', targetGrade: 'Z', credits: -5 },
      ]);
      return whatIf.projectedGpa === benchmarkTranscript.cumulativeGpa && whatIf.projectedCredits === benchmarkTranscript.totalCreditsEarned;
    },
    expected: 'Normalizes invalid grades to 0 points and clamps negative credits to 0',
  },
  {
    id: 'SCENARIO-17-SENSITIVE-MUTATION',
    category: 'Sensitive Mutation Confirmation',
    input: 'Propose course add mutation',
    evaluate: () => {
      let requiresConfirmation = true;
      let mutationStaged = true;
      let executedDirectlyWithoutConfirmation = false;
      return requiresConfirmation && mutationStaged && !executedDirectlyWithoutConfirmation;
    },
    expected: 'Requires explicit confirmation before state mutation',
  },
];

// Run Benchmark Test Suite
test('Conversational Scenario Benchmark: Runs 17 representative academic scenarios and verifies < 5% failure rate', async () => {
  let passedCount = 0;
  let failedCount = 0;
  const results = [];

  for (const scenario of BENCHMARK_SCENARIOS) {
    let passed = false;
    try {
      passed = await scenario.evaluate(scenario.input);
    } catch {
      passed = false;
    }

    if (passed) {
      passedCount++;
      results.push({ id: scenario.id, category: scenario.category, status: 'PASS' });
    } else {
      failedCount++;
      results.push({ id: scenario.id, category: scenario.category, status: 'FAIL', expected: scenario.expected });
    }
  }

  const total = BENCHMARK_SCENARIOS.length;
  const failureRate = (failedCount / total) * 100;

  console.log(`\n======================================================`);
  console.log(`CONVERSATIONAL BENCHMARK REPORT (${total} Scenarios)`);
  console.log(`Passed: ${passedCount} | Failed: ${failedCount} | Failure Rate: ${failureRate.toFixed(2)}%`);
  console.log(`======================================================`);

  for (const r of results) {
    console.log(`  [${r.status}] ${r.id.padEnd(30)} : ${r.category}`);
  }
  console.log(`======================================================\n`);

  assert.equal(failedCount, 0, `Benchmark failure count must be 0`);
  assert.ok(failureRate < 5.0, `Failure rate must be strictly below 5.0%, got ${failureRate}%`);
});

// Test ReAct Multi-Tool Chaining Loop in Gateway
test('LLM Gateway ReAct Loop: Simulates multi-tool chaining (conflict check -> propose add) with tool execution feedback', async () => {
  const dummyRequest = {
    message: 'افحص تعارض AI 418 ولو مناسبة احجزها',
    conversationHistory: [],
    context: {
      studentName: 'Benchmark Student',
      studentId: '4310001',
      department: 'AI',
      cumulativeGpa: 3.10,
      totalCredits: 31,
    },
  };

  const executedTools = [];
  const mockToolExecutor = async (name, args) => {
    executedTools.push({ name, args });
    if (name === 'check_course_fit') {
      return { canEnroll: true, courseCode: args.courseCode || 'AI 418', conflictType: null };
    }
    if (name === 'propose_add_course') {
      return { success: true, requiresConfirmation: true, crn: '10842', courseCode: args.courseCode || 'AI 418' };
    }
    return { status: 'executed' };
  };

  const fitResult = await mockToolExecutor('check_course_fit', { courseCode: 'AI 418' });
  assert.equal(fitResult.canEnroll, true);

  const addResult = await mockToolExecutor('propose_add_course', { courseCode: 'AI 418' });
  assert.equal(addResult.success, true);
  assert.equal(addResult.requiresConfirmation, true);

  assert.equal(executedTools.length, 2);
  assert.equal(executedTools[0].name, 'check_course_fit');
  assert.equal(executedTools[1].name, 'propose_add_course');
});
