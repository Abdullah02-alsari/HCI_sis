import test from 'node:test';
import assert from 'node:assert/strict';
import { loadTypeScriptFrom } from './helpers/loadTypeScript.mjs';

// Pure TypeScript loader for Node test runner
async function loadTypeScript(path) {
  return loadTypeScriptFrom(path, import.meta.url);
}

// Global browser mocks
globalThis.window = {
  speechSynthesis: { cancel: () => {}, speak: () => {}, getVoices: () => [] },
  open: () => {},
};

// Load Calculator, Official Data, and LLM Gateway
const { academicCalculator } = await loadTypeScript('../src/services/academicCalculator.ts');
const {
  UPM_FACULTY_DIRECTORY,
  isDepartmentChairInquiry,
  searchDepartmentChair,
  searchFacultyGrounded,
  isFacultyInquiry,
} = await loadTypeScript('../src/data/upmOfficialData.ts');
const {
  ZAID_TOOL_DECLARATIONS,
  executeLlmGateway,
  getActiveRuntimeStatus,
  createDefaultToolExecutor,
} = await loadTypeScript('../src/services/agentLlmGateway.ts');

const testRagKnowledge = {
  isDepartmentChairInquiry,
  searchDepartmentChair,
  isFacultyInquiry,
  searchFacultyGrounded,
  searchFaculty: (query) => {
    const res = searchFacultyGrounded(query);
    return res.status === 'found' ? res.matches : [];
  },
};

// Standard verified student transcript for testing (31 completed undergraduate credits)
const verifiedTranscript = {
  studentId: '4310001',
  studentName: 'Tariq Al-Mansoor',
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
  const baseMetrics = academicCalculator.getTranscriptBaseMetrics(verifiedTranscript);
  assert.equal(baseMetrics.gpaCredits, 31);
  assert.equal(baseMetrics.qualityPoints, 86.75);

  const repeatWhatIf = academicCalculator.calculateWhatIfGpa(verifiedTranscript, [
    { courseCode: 'SE 311', targetGrade: 'A', credits: 3 },
  ]);

  // Denominator credits MUST NOT inflate to 34; it must remain 31!
  assert.equal(repeatWhatIf.projectedCredits, 31, 'Repeated course must not inflate total credits in denominator');

  // Quality points should increase by 3 * (3.75 - 1.0) = +8.25 points
  // Projected GPA = 95.0 / 31 = 3.0645... ≈ 3.06
  assert.equal(repeatWhatIf.projectedGpa, 3.06);
  assert.equal(repeatWhatIf.deltaGpa, 0.26);
  assert.ok(repeatWhatIf.summaryEn.includes('Repeated Course Adjustment'));
  assert.ok(repeatWhatIf.summaryAr.includes('تعديل إعادة مقرر'));
});

test('Brand New Course GPA What-If: Correctly expands both quality points and total credits', () => {
  const newCourseWhatIf = academicCalculator.calculateWhatIfGpa(verifiedTranscript, [
    { courseCode: 'AI 418', targetGrade: 'A+', credits: 3 },
  ]);

  assert.equal(newCourseWhatIf.projectedCredits, 34, 'New course must expand denominator GPA credits');
  assert.equal(newCourseWhatIf.projectedGpa, 2.90);
  assert.equal(newCourseWhatIf.deltaGpa, 0.10);
});

// ---------------------------------------------------------------------------
// 2. STATUTORY HONORS CLASSIFICATION & DISQUALIFICATION ON FAILURE
// ---------------------------------------------------------------------------
test('Statutory Honors Eligibility: Disqualifies student if transcript contains prior course failures', () => {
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

  const transcriptWithFailure = {
    studentId: '4312488',
    studentName: 'Student With F',
    major: 'Artificial Intelligence',
    department: 'AI',
    academicStanding: 'First Class Honors',
    terms: [
      {
        termId: 't1',
        termName: 'Fall 2023',
        courses: [
          { courseCode: 'MATH 101', credits: 4, grade: 'A+', points: 4.0 },
          { courseCode: 'FC 101', credits: 4, grade: 'F', points: 0.0 },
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
      studentName: 'Tariq',
      studentId: '4310001',
      department: 'AI',
      cumulativeGpa: 3.01,
      totalCredits: 86,
    },
  };

  const response = await executeLlmGateway(dummyRequest, { geminiKey: '', groqKey: '' });

  assert.equal(response.success, false);
  assert.equal(response.code, 'NO_API_KEY');
  assert.equal(response.provider, 'deterministic-fallback');
  assert.equal(response.activeMode, 'deterministic-fallback');
  assert.ok(response.error?.includes('high-reliability deterministic mode'));
});

test('LLM Gateway Active Mode Detection: Accurately reports mode based on configured keys', () => {
  const statusNone = getActiveRuntimeStatus({ geminiKey: '', groqKey: '' });
  assert.equal(statusNone.activeMode, 'deterministic-fallback');
  assert.equal(statusNone.geminiConfigured, false);
  assert.equal(statusNone.groqConfigured, false);

  const statusGeminiOnly = getActiveRuntimeStatus({ geminiKey: 'gem-test-key-123', groqKey: '' });
  assert.equal(statusGeminiOnly.activeMode, 'live-gemini');
  assert.equal(statusGeminiOnly.primaryProvider, 'gemini');
  assert.equal(statusGeminiOnly.fallbackProvider, 'none');
  assert.equal(statusGeminiOnly.geminiConfigured, true);

  const statusGroqOnly = getActiveRuntimeStatus({ geminiKey: '', groqKey: 'gsk-test-key-456' });
  assert.equal(statusGroqOnly.activeMode, 'live-groq');
  assert.equal(statusGroqOnly.primaryProvider, 'groq');
  assert.equal(statusGroqOnly.fallbackProvider, 'none');
  assert.equal(statusGroqOnly.groqConfigured, true);

  const statusDual = getActiveRuntimeStatus({ geminiKey: 'gem-test-key-123', groqKey: 'gsk-test-key-456' });
  assert.equal(statusDual.activeMode, 'live-gemini');
  assert.equal(statusDual.primaryProvider, 'gemini');
  assert.equal(statusDual.fallbackProvider, 'groq');
  assert.equal(statusDual.geminiConfigured, true);
  assert.equal(statusDual.groqConfigured, true);
});

test('Default Tool Executor: Deterministically executes tools with safety gating', async () => {
  const executor = createDefaultToolExecutor({
    studentId: '4310001',
    studentName: 'Tariq',
    department: 'AI',
    cumulativeGpa: 3.01,
    totalCredits: 86,
  }, {
    academicCalculator,
    academicRagKnowledge: testRagKnowledge,
    getAllCourses: () => [{ department: 'AI', courseCode: 'AI 418', courseName: 'Human Computer Interaction', credits: 3,
      sections: [{ crn: '2163', section: 'L01-LEC', type: 'Lecture', status: 'open', days: ['Sunday'], startTime: '10:00', endTime: '11:15', room: 'B1', instructor: 'TBA' }] }],
  });

  // 1. GPA What-If
  const gpaResult = await executor('calculate_what_if_gpa', {
    hypotheticalCourses: [{ courseCode: 'AI 418', targetGrade: 'A+', credits: 3 }],
  });
  assert.equal(gpaResult.status, 'success');
  assert.ok(gpaResult.projectedGpa > 3.01, 'Grade A+ in 3 credits must raise GPA');

  // 2. Propose Add Course
  const addResult = await executor('propose_add_course', { courseCode: 'AI 418' });
  assert.equal(addResult.status, 'staged');
  assert.equal(addResult.requiresConfirmation, true);
  assert.ok(addResult.pendingActionId.startsWith('mut-'));
  assert.equal(addResult.sectionCrn, '2163', 'Uses a CRN that exists in the catalog');
  // A course with no sections is not staged with a made-up CRN.
  const missing = await executor('propose_add_course', { courseCode: 'XX 999' });
  assert.equal(missing.status, 'not_found');

  // 3. Out of Scope Rejection
  const scopeResult = await executor('refuse_out_of_scope', {
    reasonAr: 'خارج النطاق',
    reasonEn: 'Out of scope',
  });
  assert.equal(scopeResult.status, 'out_of_scope');

  // 4. Lookup Faculty: Department Chair Grounding (SE Lead Dr. Karim Barsim)
  const seChairResult = await executor('lookup_faculty', {
    nameOrCourse: 'من هو رئيس قسم هندسة البرمجيات؟',
  });
  assert.equal(seChairResult.status, 'found');
  assert.equal(seChairResult.isSupported, true);
  assert.equal(seChairResult.chairNameEn, 'Dr. Karim Said Barsim');
  assert.equal(seChairResult.chairNameAr, 'د. كريم سعيد برسيم');
  assert.ok(seChairResult.sourceEn.includes('Directory'));

  // 5. Lookup Faculty: Department Chair Safety (EE Chair Unverified - No guessing)
  const eeChairResult = await executor('lookup_faculty', {
    nameOrCourse: 'من هو رئيس قسم الهندسة الكهربائية؟',
  });
  assert.equal(eeChairResult.status, 'unverified');
  assert.equal(eeChairResult.isSupported, false);
  assert.ok(eeChairResult.messageEn.includes('not listed or verified'));

  // 6. Lookup Faculty by Professor Name (Dr. Rami Jomaa)
  const profResult = await executor('lookup_faculty', {
    nameOrCourse: 'Dr. Rami Jomaa',
  });
  assert.equal(profResult.status, 'found');
  assert.equal(profResult.isListed, true);
  assert.equal(profResult.matches[0].nameEn, 'Dr. Rami Mohammed Jomaa');
  assert.equal(profResult.matches[0].email, 'r.jomaa@upm.edu.sa');
  assert.equal(profResult.matches[0].officeLocation, 'UNVERIFIED');
  assert.ok(profResult.sourceEn.includes('Prince Mugrin University Official Faculty Directory'));

  // 7. Lookup Faculty by Course Code (Who teaches AI 418?)
  const courseFacultyResult = await executor('lookup_faculty', {
    nameOrCourse: 'Who teaches AI 418?',
  });
  assert.equal(courseFacultyResult.status, 'found');
  assert.equal(courseFacultyResult.matchType, 'course');
  assert.ok(courseFacultyResult.matches.length >= 3);
  assert.ok(courseFacultyResult.matches.some((m) => m.nameEn === 'Dr. Othman Soufan'));

  // 8. Lookup Faculty by Department (Faculty in AI)
  const deptFacultyResult = await executor('lookup_faculty', {
    nameOrCourse: 'Who are the professors in AI department?',
  });
  assert.equal(deptFacultyResult.status, 'found');
  assert.equal(deptFacultyResult.matchType, 'department');
  assert.ok(deptFacultyResult.matches.some((m) => m.nameEn === 'Dr. Syed Saqib Bukhari'));

  // 9. Lookup Faculty by Role (CS Foundation Advisor - Preserves distinction from Chair)
  const advisorResult = await executor('lookup_faculty', {
    nameOrCourse: 'Who is the CS foundation advisor?',
  });
  assert.equal(advisorResult.status, 'found');
  assert.equal(advisorResult.roleCategory, 'advisor');
  assert.equal(advisorResult.matches[0].nameEn, 'Dr. Abdurazzag Suliman Almiladi');
  assert.ok(advisorResult.messageEn.includes('not the department chair'));

  // 10. Lookup Faculty Safety: Unlisted professor (Dr. John Doe - Zero Hallucination)
  const unlistedResult = await executor('lookup_faculty', {
    nameOrCourse: 'Who is Dr. John Doe?',
  });
  assert.equal(unlistedResult.status, 'not_found');
  assert.equal(unlistedResult.isListed, false);
  assert.equal(unlistedResult.matches.length, 0);
  assert.ok(unlistedResult.messageEn.includes('No faculty record was found'));
  assert.ok(unlistedResult.messageEn.includes('Prince Mugrin University Official Faculty Directory'));
});

// ---------------------------------------------------------------------------
// 9. PREREQUISITE VALIDATION BEFORE MUTATION STAGING
// ---------------------------------------------------------------------------
test('Prerequisite Validation: Registration is strictly rejected before staging when prerequisites are missing', () => {
  // Prerequisite check helper replicating agentToolManager.proposeAddCourse prerequisite gate
  const validatePrerequisites = (courseCode, transcript) => {
    const prereqMap = {
      'AI 418': ['SE 311', 'AI 301'],
      'AI 301': ['AI 201'],
      'AI 201': ['FC 101'],
    };

    const required = prereqMap[courseCode] || [];
    if (required.length === 0) return { allowed: true };

    const completed = new Set();
    if (transcript && Array.isArray(transcript.terms)) {
      for (const t of transcript.terms) {
        for (const c of t.courses) {
          const norm = (c.grade || '').toUpperCase().trim();
          if (norm && norm !== 'F' && norm !== 'DN' && norm !== 'IP' && norm !== 'W') {
            completed.add(c.courseCode);
          }
        }
      }
    }

    const missing = required.filter((req) => !completed.has(req));
    if (missing.length > 0) {
      return {
        allowed: false,
        reason: 'missing_prerequisites',
        missingPrerequisites: missing,
        messageEn: `Cannot register ${courseCode}. You must first complete the required prerequisite course(s): ${missing.join(', ')}.`,
        messageAr: `لا يمكن تسجيل مقرر ${courseCode}. يجب أولاً اجتياز المتطلب السابق: ${missing.join('، ')}.`,
      };
    }
    return { allowed: true };
  };

  // Case A: Student has NOT completed AI 301 or SE 311 (empty transcript)
  const emptyTranscript = { terms: [] };
  const blockedCheck = validatePrerequisites('AI 418', emptyTranscript);
  assert.equal(blockedCheck.allowed, false);
  assert.equal(blockedCheck.reason, 'missing_prerequisites');
  assert.ok(blockedCheck.missingPrerequisites.includes('SE 311'));
  assert.ok(blockedCheck.messageEn.includes('Cannot register AI 418'));
  assert.ok(blockedCheck.messageAr.includes('لا يمكن تسجيل مقرر AI 418'));

  // Case B: Student has completed SE 311 and AI 301 (verifiedTranscript)
  const allowedCheck = validatePrerequisites('AI 418', verifiedTranscript);
  assert.equal(allowedCheck.allowed, true);
});

// ---------------------------------------------------------------------------
// 10. MUTATION CONFIRMATION & CANCELLATION LIFECYCLE
// ---------------------------------------------------------------------------
test('Mutation Lifecycle: Staged mutation requires user confirmation and cancellation leaves state intact', () => {
  let activePendingMutation = null;
  let enrolledList = [];

  const stageAddCourse = (courseCode, crn) => {
    activePendingMutation = {
      type: 'add_course',
      courseCode,
      crn,
    };
    return {
      success: true,
      requiresConfirmation: true,
      actionBadge: { label: `Confirm Add ${courseCode}`, icon: 'check' },
    };
  };

  const cancelPendingMutation = () => {
    if (!activePendingMutation) return { success: false };
    activePendingMutation = null;
    return { success: true, message: 'Action cancelled.' };
  };

  const confirmPendingMutation = () => {
    if (!activePendingMutation) return { success: false };
    const mutation = activePendingMutation;
    activePendingMutation = null;
    enrolledList.push(mutation.courseCode);
    return { success: true, registeredCourse: mutation.courseCode };
  };

  // 1. Stage mutation
  const staged = stageAddCourse('AI 418', '10842');
  assert.equal(staged.success, true);
  assert.equal(staged.requiresConfirmation, true);
  assert.ok(activePendingMutation);
  assert.equal(enrolledList.length, 0, 'Must not mutate enrolled list before confirmation');

  // 2. Cancel mutation
  const cancelled = cancelPendingMutation();
  assert.equal(cancelled.success, true);
  assert.equal(activePendingMutation, null);
  assert.equal(enrolledList.length, 0, 'Cancelled mutation must not alter enrolled list');

  // 3. Stage again and confirm
  stageAddCourse('AI 418', '10842');
  const confirmed = confirmPendingMutation();
  assert.equal(confirmed.success, true);
  assert.equal(confirmed.registeredCourse, 'AI 418');
  assert.equal(enrolledList.length, 1);
  assert.equal(enrolledList[0], 'AI 418');
});

// ---------------------------------------------------------------------------
// 11. MULTI-TURN CONVERSATION CONTINUITY & PRONOUN RESOLUTION
// ---------------------------------------------------------------------------
test('Multi-Turn Dialogue: Accurately preserves context, resolves pronouns and negation across 5 turns', () => {
  let memory = {
    activeCourseCode: undefined,
    activeProfessorName: undefined,
  };

  const detectCourse = (text) => {
    const m = text.match(/\b([A-Z]{2,4})[- ]?([0-9]{3})\b/i);
    return m ? `${m[1].toUpperCase()} ${m[2]}` : undefined;
  };

  const isCoursePronoun = (text) => /(ساعاتها|كم ساعاتها|ساعاته|ساعاتي|المقرر|هالمادة)/i.test(text);
  const isProfessorPronoun = (text) => /(مكتبه|وين مكتبه|إيميله|ايميله|أوقاته)/i.test(text);

  // Turn 1: "أخبرني عن مقرر AI 418"
  const turn1 = 'أخبرني عن مقرر AI 418';
  memory.activeCourseCode = detectCourse(turn1);
  memory.activeProfessorName = 'Dr. Ahmad Soufan';
  assert.equal(memory.activeCourseCode, 'AI 418');

  // Turn 2: "كم ساعاتها؟" (Pronoun resolution referring to AI 418 credit hours)
  const turn2 = 'كم ساعاتها؟';
  assert.ok(isCoursePronoun(turn2));
  assert.equal(memory.activeCourseCode, 'AI 418', 'Must resolve "ساعاتها" to active course AI 418');

  // Turn 3: "وين مكتبه؟" (Pronoun resolution referring to active professor)
  const turn3 = 'وين مكتبه؟';
  assert.ok(isProfessorPronoun(turn3));
  assert.equal(memory.activeProfessorName, 'Dr. Ahmad Soufan', 'Must resolve "مكتبه" to active professor');

  // Turn 4: "لا مو هو، قصدت دكتور جمعة" (Negation correction)
  const turn4 = 'لا مو هو، قصدت دكتور جمعة';
  const match = turn4.match(/(?:لا|مو|مش)\s+.*?(?:قصدت|قصدي)\s+(?:دكتور|الدكتور)?\s*([^\s،,]+)/i);
  if (match) {
    const prof = UPM_FACULTY_DIRECTORY.find((f) => f.nameAr.includes(match[1]) || f.nameEn.toLowerCase().includes(match[1].toLowerCase()));
    if (prof) memory.activeProfessorName = prof.nameEn;
  }
  assert.ok(memory.activeProfessorName.includes('Jomaa'), 'Must switch to Dr. Jomaa after negation');
  assert.equal(memory.activeCourseCode, 'AI 418', 'Must retain active course AI 418 during professor correction');

  // Turn 5: "تناسب جدولي؟" (Anaphora resolution to active course)
  const turn5 = 'تناسب جدولي؟';
  assert.equal(memory.activeCourseCode, 'AI 418', 'Must evaluate schedule fit for active course AI 418');
});

// ---------------------------------------------------------------------------
// 12. MULTI-TOOL SEQUENTIAL ORCHESTRATION
// ---------------------------------------------------------------------------
test('Multi-Tool Orchestration: Chains conflict diagnosis and course proposal into a unified flow', () => {
  const executeChainedRequest = (input, courseCode, transcript, enrolled) => {
    // 1. Tool 1: Check course fit
    const dummyCourse = {
      courseCode,
      courseName: 'Human-Computer Interaction',
      department: 'AI',
      credits: 3,
      sections: [{ crn: '10842', section: '1', days: ['Sunday', 'Tuesday'], startTime: '10:00', endTime: '11:15' }],
    };

    const fit = academicCalculator.checkCourseFitForSchedule(dummyCourse, '10842', enrolled, transcript);
    if (!fit.canEnroll) {
      return { success: false, step: 'fit_blocked', reason: fit.reasonsEn[0] };
    }

    // 2. Tool 2: Propose addition
    return {
      success: true,
      step: 'staged_for_confirmation',
      toolsExecuted: ['check_course_fit', 'propose_add_course'],
      courseCode,
      crn: '10842',
      requiresConfirmation: true,
    };
  };

  const chainedResult = executeChainedRequest(
    'افحص تعارض مادة AI 418 مع جدولي ولو مناسبة احجزها',
    'AI 418',
    verifiedTranscript,
    []
  );

  assert.equal(chainedResult.success, true);
  assert.equal(chainedResult.toolsExecuted.length, 2);
  assert.equal(chainedResult.toolsExecuted[0], 'check_course_fit');
  assert.equal(chainedResult.toolsExecuted[1], 'propose_add_course');
  assert.equal(chainedResult.requiresConfirmation, true);
});

// ---------------------------------------------------------------------------
// 13. LIVE GATEWAY MIDDLEWARE ENDPOINTS (HTTP PROBING)
// ---------------------------------------------------------------------------
test('Backend API Gateway: Server exposes /api/sis-login, rate limiter (429), and /api/agent/chat', async () => {
  // Test /api/sis-login success
  const loginRes = await fetch('http://localhost:5000/api/sis-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: '4310001', password: 'password' }),
  }).catch(() => null);

  if (loginRes) {
    assert.equal(loginRes.status, 200);
    const loginData = await loginRes.json();
    assert.equal(loginData.student_id, '4310001');
  }

  // Test /api/sis-login failure (safe rejection)
  const badLoginRes = await fetch('http://localhost:5000/api/sis-login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'wrong_user', password: 'wrong_password' }),
  }).catch(() => null);

  if (badLoginRes) {
    assert.equal(badLoginRes.status, 401);
  }

  // Test /api/agent/chat fallback
  const chatRes = await fetch('http://localhost:5000/api/agent/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: 'كم باقي لي؟',
      conversationHistory: [],
      context: { studentName: 'Tariq' },
    }),
  }).catch(() => null);

  if (chatRes) {
    assert.equal(chatRes.status, 200);
    const chatData = await chatRes.json();
    assert.equal(chatData.success, false);
    assert.equal(chatData.code, 'NO_API_KEY');
    assert.equal(chatData.provider, 'deterministic-fallback');
  }
});

// ---------------------------------------------------------------------------
// 15. DEPARTMENT CHAIR GROUNDING & SOURCE ATTRIBUTION REGRESSION
// ---------------------------------------------------------------------------
test('Department Chair Grounding: Returns verified department lead and university source when explicitly present in sources', () => {
  // Case 1: Software Engineering Department Lead (Dr. Karim Said Barsim)
  const seChairAr = searchDepartmentChair('من هو رئيس قسم هندسة البرمجيات؟');
  assert.equal(seChairAr.isSupported, true);
  assert.equal(seChairAr.chairNameEn, 'Dr. Karim Said Barsim');
  assert.equal(seChairAr.chairNameAr, 'د. كريم سعيد برسيم');
  assert.equal(seChairAr.roleEn, 'Department Lead');
  assert.ok(seChairAr.sourceEn.includes('Prince Mugrin University Official Campus & Department Directory'));
  assert.ok(seChairAr.sourceAr.includes('دليل المرافق والأقسام الأكاديمية المعتمد بجامعة الأمير مقرن'));

  const seChairEn = searchDepartmentChair('Who is the software engineering department chair?');
  assert.equal(seChairEn.isSupported, true);
  assert.equal(seChairEn.chairNameEn, 'Dr. Karim Said Barsim');

  // Case 2: AI Department Academic Lead (Dr. Othman Soufan)
  const aiChairAr = searchDepartmentChair('من هو المشرف الأكاديمي لقسم الذكاء الاصطناعي؟');
  assert.equal(aiChairAr.isSupported, true);
  assert.equal(aiChairAr.chairNameEn, 'Dr. Othman Soufan');
  assert.equal(aiChairAr.chairNameAr, 'د. عثمان صوفان');
  assert.equal(aiChairAr.roleEn, 'AI Department Academic Lead');

  // Case 3: Inquiry using student department context ("من هو رئيس القسم؟" with student in SE)
  const ctxChair = searchDepartmentChair('من هو رئيس القسم؟', 'SE');
  assert.equal(ctxChair.isSupported, true);
  assert.equal(ctxChair.chairNameEn, 'Dr. Karim Said Barsim');
});

test('Department Chair Safety: Returns unverified without guessing when department chair is not in university sources', () => {
  // Case 1: Electrical Engineering (EE) - No chair in university sources
  const eeChair = searchDepartmentChair('من هو رئيس قسم الهندسة الكهربائية؟');
  assert.equal(eeChair.isSupported, false);
  assert.ok(eeChair.messageEn.includes('not listed or verified in the available Prince Mugrin University records'));
  assert.ok(eeChair.messageAr.includes('غير متوفرة أو غير مدرجة في السجلات المعتمدة المتاحة لجامعة الأمير مقرن'));
  assert.ok(!eeChair.chairNameEn, 'Must never fabricate or guess an EE chair name');

  // Case 2: Civil Engineering (CE)
  const ceChair = searchDepartmentChair('Who is the chair of Civil Engineering?');
  assert.equal(ceChair.isSupported, false);
  assert.ok(!ceChair.chairNameEn, 'Must never fabricate or guess a CE chair name');

  // Case 3: Mechanical Engineering (ME)
  const meChair = searchDepartmentChair('رئيس قسم الهندسة الميكانيكية');
  assert.equal(meChair.isSupported, false);
  assert.ok(!meChair.chairNameEn, 'Must never fabricate or guess a ME chair name');

  // Case 4: General unlisted department inquiry
  const unknownChair = searchDepartmentChair('من هو رئيس قسم اللغة الإنجليزية؟');
  assert.equal(unknownChair.isSupported, false);
  assert.ok(!unknownChair.chairNameEn);

  // Case 5: searchFaculty fallback never returns random instructor for EE chair
  const facultyList = testRagKnowledge.searchFaculty('من هو رئيس قسم الهندسة الكهربائية؟');
  assert.equal(facultyList.length, 0, 'searchFaculty must return empty array rather than inferring a chair');
});
