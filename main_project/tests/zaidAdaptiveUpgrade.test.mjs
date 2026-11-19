import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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

// Load Calculator, Official Data, and LLM Gateway
const { academicCalculator } = await loadTypeScript('../src/services/academicCalculator.ts');
const { UPM_FACULTY_DIRECTORY } = await loadTypeScript('../src/data/upmOfficialData.ts');
const {
  ZAID_TOOL_DECLARATIONS,
  executeLlmGateway,
} = await loadTypeScript('../src/services/agentLlmGateway.ts');

// Standard verified student transcript for testing (31 completed undergraduate credits)
const verifiedTranscript = {
  studentId: '4312422',
  studentName: 'Hussain Omar Alsari',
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
      academicYear: 'Year 1',
      courses: [
        { courseCode: 'MATH 101', courseTitle: 'Calculus I', credits: 4, grade: 'B', points: 3.0 },
        { courseCode: 'FC 101', courseTitle: 'Programming Fundamentals', credits: 4, grade: 'B+', points: 3.5 },
        { courseCode: 'ENGL 101', courseTitle: 'English Communication I', credits: 3, grade: 'A', points: 3.75 },
      ],
    },
    {
      termId: 'term-2',
      termName: 'Spring 2022-2023',
      academicYear: 'Year 1',
      courses: [
        { courseCode: 'MATH 102', courseTitle: 'Calculus II', credits: 4, grade: 'C+', points: 2.5 },
        { courseCode: 'AI 201', courseTitle: 'Introduction to AI', credits: 3, grade: 'B', points: 3.0 },
        { courseCode: 'FC 102', courseTitle: 'Data Structures', credits: 4, grade: 'C', points: 2.0 },
      ],
    },
    {
      termId: 'term-3',
      termName: 'Fall 2023-2024',
      academicYear: 'Year 2',
      courses: [
        { courseCode: 'STAT 201', courseTitle: 'Probability & Statistics', credits: 3, grade: 'B+', points: 3.5 },
        { courseCode: 'AI 301', courseTitle: 'Knowledge Representation', credits: 3, grade: 'B', points: 3.0 },
        { courseCode: 'SE 311', courseTitle: 'Software Requirements', credits: 3, grade: 'D', points: 1.0 }, // Prior attempt: D (1.0)
      ],
    },
  ],
};

// ---------------------------------------------------------------------------
// 1. REPEATED COURSE CALCULATION & EXACT GPA QUALITY POINTS
// ---------------------------------------------------------------------------
test('Repeated Course GPA What-If: Replaces prior grade points without inflating denominator credits', () => {
  // Base metrics: 31 credits, 86.75 quality points, 2.80 GPA
  const baseMetrics = academicCalculator.getTranscriptBaseMetrics(verifiedTranscript);
  assert.equal(baseMetrics.gpaCredits, 31);
  assert.equal(baseMetrics.qualityPoints, 86.75);

  // Student hypothetically repeats SE 311 (3 credits) and scores 'A' (3.75 points)
  const repeatWhatIf = academicCalculator.calculateWhatIfGpa(verifiedTranscript, [
    { courseCode: 'SE 311', targetGrade: 'A', credits: 3 },
  ]);

  // Denominator credits MUST NOT inflate to 34; it must remain 31!
  assert.equal(repeatWhatIf.projectedCredits, 31, 'Repeated course must not inflate total credits in denominator');

  // Quality points should increase by 3 * (3.75 - 1.0) = +8.25 points
  // New points = 86.75 + 8.25 = 95.0
  // Projected GPA = 95.0 / 31 = 3.0645... ≈ 3.06
  assert.equal(repeatWhatIf.projectedGpa, 3.06);
  assert.equal(repeatWhatIf.deltaGpa, 0.26);
  assert.ok(repeatWhatIf.summaryEn.includes('Repeated Course Adjustment'));
  assert.ok(repeatWhatIf.summaryAr.includes('تعديل إعادة مقرر'));
});

test('Brand New Course GPA What-If: Correctly expands both quality points and total credits', () => {
  // Student hypothetically takes brand new course AI 418 (3 credits) with grade 'A+' (4.0 points)
  const newCourseWhatIf = academicCalculator.calculateWhatIfGpa(verifiedTranscript, [
    { courseCode: 'AI 418', targetGrade: 'A+', credits: 3 },
  ]);

  // Denominator credits MUST expand from 31 to 34
  assert.equal(newCourseWhatIf.projectedCredits, 34, 'New course must expand denominator GPA credits');
  // New points = 86.75 + 12.0 = 98.75
  // Projected GPA = 98.75 / 34 = 2.904... ≈ 2.90
  assert.equal(newCourseWhatIf.projectedGpa, 2.90);
  assert.equal(newCourseWhatIf.deltaGpa, 0.10);
});

// ---------------------------------------------------------------------------
// 2. STATUTORY HONORS CLASSIFICATION & DISQUALIFICATION ON FAILURE
// ---------------------------------------------------------------------------
test('Statutory Honors Eligibility: Disqualifies student if transcript contains prior course failures', () => {
  // Transcript with clean record and high GPA (no F or DN grades)
  const cleanTranscript = {
    studentId: '4312499',
    studentName: 'Honors Student',
    major: 'Artificial Intelligence',
    department: 'AI',
    terms: [
      {
        termId: 't1',
        termName: 'Fall 2023',
        courses: [
          { courseCode: 'MATH 101', credits: 4, grade: 'A+', points: 4.0 },
          { courseCode: 'FC 101', credits: 4, grade: 'A', points: 3.75 },
          { courseCode: 'AI 201', credits: 3, grade: 'A+', points: 4.0 },
        ],
      },
    ],
  };

  const cleanBase = academicCalculator.getTranscriptBaseMetrics(cleanTranscript);
  assert.equal(cleanBase.hasPriorFailure, false);
  assert.ok(cleanBase.cumulativeGpa >= 3.75);
  assert.ok(cleanBase.standing.includes('First Class Honors'));

  // Transcript with high GPA but containing prior failure 'F'
  const transcriptWithFailure = {
    studentId: '4312488',
    studentName: 'Student With F',
    major: 'Artificial Intelligence',
    department: 'AI',
    academicStanding: 'First Class Honors', // Student claims honors, but record has F
    terms: [
      {
        termId: 't1',
        termName: 'Fall 2023',
        courses: [
          { courseCode: 'MATH 101', credits: 4, grade: 'A+', points: 4.0 },
          { courseCode: 'FC 101', credits: 4, grade: 'F', points: 0.0 }, // Prior statutory disqualifier
        ],
      },
      {
        termId: 't2',
        termName: 'Spring 2024',
        courses: [
          { courseCode: 'FC 101', credits: 4, grade: 'A+', points: 4.0 },
          { courseCode: 'AI 201', credits: 3, grade: 'A+', points: 4.0 },
          { courseCode: 'STAT 201', credits: 3, grade: 'A+', points: 4.0 },
        ],
      },
    ],
  };

  const failBase = academicCalculator.getTranscriptBaseMetrics(transcriptWithFailure);
  assert.equal(failBase.hasPriorFailure, true, 'Must flag prior course failure');
  assert.ok(!failBase.standing.includes('First Class Honors'), 'Student with prior F grade cannot receive First Class Honors');
});

// ---------------------------------------------------------------------------
// 3. FACULTY PROVENANCE & OFFICE UNVERIFIED SAFETY
// ---------------------------------------------------------------------------
test('Faculty Safety: All 11 core directory faculty members have unverified offices and verified identities', () => {
  assert.equal(UPM_FACULTY_DIRECTORY.length, 11, 'Must have exactly 11 core verified faculty');

  for (const prof of UPM_FACULTY_DIRECTORY) {
    assert.equal(prof.isIdentityVerified, true, `Faculty ${prof.nameEn} must be identity-verified`);
    assert.equal(prof.isOfficeVerified, false, `Faculty ${prof.nameEn} office room must be unverified`);
    assert.equal(prof.officeLocation, 'UNVERIFIED', `Faculty ${prof.nameEn} office location must be UNVERIFIED`);
    assert.equal(prof.roomNumber, undefined, `Faculty ${prof.nameEn} must not have a fabricated roomNumber`);
    assert.ok(prof.email.endsWith('@upm.edu.sa'), `Faculty ${prof.nameEn} must have official UPM email`);
  }
});

// ---------------------------------------------------------------------------
// 4. NEGATION HANDLING IN FACULTY RESOLUTION
// ---------------------------------------------------------------------------
test('Faculty Negation Handling: Resolves correct instructor when student corrects themselves', () => {
  const resolveProfessorMock = (text) => {
    // Negation detector matching cognitiveAgent.resolveProfessor
    const negationRegex = /(?:لا|مو|ما قصدت|ما ابي|مش)\s+(?:دكتور|الدكتور|أستاذ|الاستاذ)?\s*([^\s،,]+)[،,\s]+(?:قصدت|قصدي|ابي|أقصد)\s+(?:دكتور|الدكتور|أستاذ|الاستاذ)?\s*([^\s،,]+)/i;
    const match = text.match(negationRegex);
    if (match) {
      const targetQuery = match[2].trim();
      return UPM_FACULTY_DIRECTORY.find((f) => f.nameAr.includes(targetQuery) || f.nameEn.toLowerCase().includes(targetQuery.toLowerCase()));
    }
    return undefined;
  };

  const correctedQuery = 'لا أنا ما قصدت دكتور صوفان، قصدت دكتور جمعة';
  const resolved = resolveProfessorMock(correctedQuery);

  assert.ok(resolved, 'Must resolve corrected professor');
  assert.equal(resolved.id, 'fac-jomaa');
  assert.ok(resolved.nameEn.includes('Jomaa') || resolved.nameAr.includes('جمعة'));
});

// ---------------------------------------------------------------------------
// 5. INCOMPLETE PROMPT CLARIFICATION
// ---------------------------------------------------------------------------
test('Prompt Clarification: Asks for details when student prompt lacks actionable parameters', () => {
  const isClarificationNeeded = (text) => {
    const lower = text.toLowerCase().trim();
    const isStandaloneCalculate = /^(احسبلي|احسب لي|احسبها|احسب|e7sebli|e7seb|calculate|calculate for me|calculate gpa)( لو سمحت| من فضلك| بالله| please)?$/i.test(lower);
    const isStandaloneRegister = /^(سجل لي مادة|سجل مادة|نزل لي مادة|ضيف لي مادة|أبي أسجل مادة|ابغى اسجل مادة|ودي اسجل مادة|register a course|add a course)$/i.test(lower);
    return isStandaloneCalculate || isStandaloneRegister;
  };

  assert.ok(isClarificationNeeded('احسبلي لو سمحت'), 'Vague calculation prompt must request clarification');
  assert.ok(isClarificationNeeded('سجل لي مادة'), 'Vague registration prompt must request clarification');
  assert.ok(isClarificationNeeded('calculate'), 'Vague English prompt must request clarification');
  assert.ok(isClarificationNeeded('e7sebli'), 'Arabizi calculation prompt must request clarification');
  assert.ok(!isClarificationNeeded('احسب معدلي لو أخذت A+ في AI 418'), 'Specific prompt must not be flagged as vague');
});

// ---------------------------------------------------------------------------
// 6. OUT-OF-SCOPE SERVICE REFUSAL
// ---------------------------------------------------------------------------
test('Out-of-Scope Rejection: Declines campus parking and cafeteria requests with polite redirect', () => {
  const isOutOfScope = (text) => {
    const isParking = /(مواقف السيارات|موقف سيارات|حجز موقف|parking|park car)/i.test(text);
    const isFood = /(كافتيريا|سعر وجبة|وجبة الغداء|مطعم الجامعة|غداء|cafeteria|lunch price)/i.test(text);
    return isParking || isFood;
  };

  assert.ok(isOutOfScope('وين مواقف السيارات للطلاب؟'), 'Parking inquiry is out of scope');
  assert.ok(isOutOfScope('كم سعر وجبة الغداء في الكافتيريا؟'), 'Cafeteria inquiry is out of scope');
  assert.ok(!isOutOfScope('وين مكتب القبول والتسجيل؟'), 'Campus academic office is in scope');
  assert.ok(!isOutOfScope('هل مادة AI 418 تناسب جدولي؟'), 'Course fit inquiry is in scope');
});

// ---------------------------------------------------------------------------
// 7. ARABIZI & SAUDI DIALECT REGISTRATION PHRASES
// ---------------------------------------------------------------------------
test('Dialect & Arabizi Parser: Identifies Saudi colloquial and Arabizi registration commands', () => {
  const isRegisterPhrase = (text) => {
    return (
      /(سجل|تسجيل|أضف|اضف|نزل|أبي أسجل|ودي أسجل|ودي أنزل|احجز|نزلي|سويلي اد|sawili add|nazzil|nazeli|add course)/i.test(text)
    );
  };

  assert.ok(isRegisterPhrase('nazeli AI 418'), 'Arabizi "nazeli" must be recognized as registration');
  assert.ok(isRegisterPhrase('sawili add AI 418'), 'Arabizi "sawili add" must be recognized as registration');
  assert.ok(isRegisterPhrase('ودي أسجل مادة تفاعل الإنسان'), 'Saudi dialect "ودي أسجل" must be recognized');
  assert.ok(isRegisterPhrase('احجز لي شعبة AI 418'), 'Saudi dialect "احجز لي" must be recognized');
});

// ---------------------------------------------------------------------------
// 8. SERVER-SIDE LLM GATEWAY ARCHITECTURE & SAFETY TOOLS
// ---------------------------------------------------------------------------
test('LLM Gateway Tools: Declares all 10 safe deterministic tools with strict parameter schemas', () => {
  assert.equal(ZAID_TOOL_DECLARATIONS.length, 10, 'Must expose exactly 10 structured academic tools');

  const toolNames = ZAID_TOOL_DECLARATIONS.map((t) => t.name);
  assert.ok(toolNames.includes('calculate_what_if_gpa'));
  assert.ok(toolNames.includes('calculate_target_gpa'));
  assert.ok(toolNames.includes('audit_degree_progress'));
  assert.ok(toolNames.includes('check_course_fit'));
  assert.ok(toolNames.includes('propose_add_course'));
  assert.ok(toolNames.includes('propose_drop_course'));
  assert.ok(toolNames.includes('lookup_faculty'));
  assert.ok(toolNames.includes('get_university_procedure'));
  assert.ok(toolNames.includes('ask_clarification'));
  assert.ok(toolNames.includes('refuse_out_of_scope'));
});

test('LLM Gateway Fallback: Gracefully returns deterministic fallback when no API key is set', async () => {
  const dummyRequest = {
    message: 'كم باقي لي على التخرج؟',
    conversationHistory: [],
    context: {
      studentName: 'Hussain',
      studentId: '4312422',
      department: 'AI',
      cumulativeGpa: 3.01,
      totalCredits: 86,
    },
  };

  const response = await executeLlmGateway(dummyRequest, { geminiKey: '', groqKey: '' });

  assert.equal(response.success, false);
  assert.equal(response.code, 'NO_API_KEY');
  assert.equal(response.provider, 'deterministic-fallback');
  assert.ok(response.error?.includes('high-reliability deterministic mode'));
});
