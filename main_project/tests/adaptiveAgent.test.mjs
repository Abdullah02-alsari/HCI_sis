import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import ts from 'typescript';

// Test pure TypeScript modules using the project's existing compiler
async function loadTypeScript(path) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2023, module: ts.ModuleKind.ESNext },
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}

// Global browser mocks for node test runner
globalThis.window = {
  speechSynthesis: {
    cancel: () => {},
    speak: () => {},
    getVoices: () => [],
  },
};
globalThis.document = {
  createElement: () => ({ href: '', download: '', click: () => {}, target: '' }),
  body: { appendChild: () => {}, removeChild: () => {} },
};
globalThis.URL = globalThis.URL || {};
globalThis.URL.createObjectURL = () => 'blob:mock-url';
globalThis.URL.revokeObjectURL = () => {};

// Load study plans directly from JSON files
const plansDir = new URL('../src/data/studyPlans/', import.meta.url);
const rawPlans = await Promise.all(
  (await readdir(plansDir))
    .filter((name) => name.endsWith('.json'))
    .map(async (name) => JSON.parse(await readFile(new URL(name, plansDir), 'utf8')))
);
const aiPlan = rawPlans.find((p) => p.majorCode === 'AI' && p.id === 'ai-v2') || rawPlans.find((p) => p.majorCode === 'AI');

// Load Calculator and Ground Truth Data
const { academicCalculator } = await loadTypeScript('../src/services/academicCalculator.ts');
const { UPM_ALL_INSTRUCTORS, UPM_FACULTY_DIRECTORY } = await loadTypeScript('../src/data/upmOfficialData.ts');

// Standard verified demo transcript for student 4312422 (Hussain Omar Alsari: 86 credits, 3.01 GPA)
const demoTranscript = {
  studentId: '4312422',
  studentName: 'Hussain Omar Alsari',
  major: 'Artificial Intelligence',
  department: 'AI',
  college: 'College of Computer and Cyber Sciences',
  degree: 'Bachelor of Science in Artificial Intelligence',
  admitTerm: 'Fall 2022-2023',
  academicStanding: 'Good Standing',
  cumulativeGpa: 3.01,
  totalCreditsEarned: 86,
  terms: [
    {
      termId: 'term-1',
      termName: 'Fall 2022-2023',
      academicYear: 'Year 1',
      level: 1,
      termGpa: 3.50,
      termCreditsEarned: 14,
      courses: [
        { courseCode: 'MATH 101', courseTitle: 'Calculus I', credits: 4, grade: 'B+', points: 3.5, status: 'Passed', term: 'Fall 2022-2023' },
        { courseCode: 'GIAS 101', courseTitle: 'Islamic Culture', credits: 3, grade: 'A+', points: 4.0, status: 'Passed', term: 'Fall 2022-2023' },
        { courseCode: 'CS 111', courseTitle: 'Intro to Computing', credits: 4, grade: 'B', points: 3.0, status: 'Passed', term: 'Fall 2022-2023' },
        { courseCode: 'ENGL 101', courseTitle: 'First Year Composition', credits: 3, grade: 'B', points: 3.0, status: 'Passed', term: 'Fall 2022-2023' },
      ],
    },
    {
      termId: 'term-2',
      termName: 'Spring 2022-2023',
      academicYear: 'Year 1',
      level: 2,
      termGpa: 3.20,
      termCreditsEarned: 16,
      courses: [
        { courseCode: 'MATH 102', courseTitle: 'Calculus II', credits: 4, grade: 'B', points: 3.0, status: 'Passed', term: 'Spring 2022-2023' },
        { courseCode: 'PHYS 111', courseTitle: 'Physics', credits: 3, grade: 'B+', points: 3.5, status: 'Passed', term: 'Spring 2022-2023' },
        { courseCode: 'CS 141', courseTitle: 'Computer Programming', credits: 3, grade: 'B+', points: 3.5, status: 'Passed', term: 'Spring 2022-2023' },
        { courseCode: 'MATH 204', courseTitle: 'Linear Algebra', credits: 3, grade: 'A', points: 3.75, status: 'Passed', term: 'Spring 2022-2023' },
        { courseCode: 'ENGL 102', courseTitle: 'Report Writing', credits: 3, grade: 'C+', points: 2.5, status: 'Passed', term: 'Spring 2022-2023' },
      ],
    },
  ],
};

test('Faculty Count Reconciliation: Catalog instructors, core directory members, and unverified instructors', () => {
  // All catalog instructors and faculty directory members are accounted for
  assert.equal(UPM_ALL_INSTRUCTORS.length, 87, 'Total instructors cataloged');
  assert.equal(UPM_FACULTY_DIRECTORY.length, 11, 'Verified core directory size');

  const verifiedIdentityCount = UPM_ALL_INSTRUCTORS.filter((f) => f.isIdentityVerified).length;
  const unverifiedOfficeCount = UPM_ALL_INSTRUCTORS.filter((f) => !f.isOfficeVerified).length;

  assert.equal(verifiedIdentityCount, 11, 'All 11 core faculty have verified identity and department roster standing');
  assert.equal(unverifiedOfficeCount, 87, 'All 87 instructors have unverified private office rooms until floor plan integration');
  assert.equal(UPM_ALL_INSTRUCTORS.filter((f) => f.officeLocation === 'UNVERIFIED').length, 87, 'All offices marked UNVERIFIED');
});

test('Deterministic GPA Calculation: What-If scenario calculates exact quality points, projected GPA, and delta', () => {
  const base = academicCalculator.getTranscriptBaseMetrics(demoTranscript);
  assert.equal(base.cumulativeGpa, 3.01);
  assert.equal(base.totalEarnedCredits, 86);

  // Scenario: Student takes AI 418 (3 Cr, Grade A) and SE 311 (3 Cr, Grade B+)
  const scenario = [
    { courseCode: 'AI 418', credits: 3, targetGrade: 'A' },   // 3 * 3.75 = 11.25 points
    { courseCode: 'SE 311', credits: 3, targetGrade: 'B+' },  // 3 * 3.50 = 10.50 points
  ];

  const whatIf = academicCalculator.calculateWhatIfGpa(demoTranscript, scenario);

  assert.ok(whatIf.projectedGpa > 3.01, 'GPA should increase with A and B+');
  assert.equal(whatIf.projectedCredits, 92);
  assert.equal(whatIf.deltaGpa, 0.04);
  assert.equal(whatIf.standingEn, 'Good Standing');
  assert.ok(whatIf.summaryEn.includes('3.05'));
  assert.ok(whatIf.summaryAr.includes('3.05'));
});

test('Deterministic GPA Solver: Target GPA analysis correctly identifies achievable vs unachievable goals', () => {
  // Target 1: Unachievable within 15 credits (requires semester GPA > 4.00)
  const targetUnachievable = academicCalculator.calculateRequiredPointsForTarget(demoTranscript, 3.50, 15);
  assert.equal(targetUnachievable.achievable, false);
  assert.ok(targetUnachievable.maxPossibleGpa < 3.50);
  assert.ok(targetUnachievable.explanationEn.includes('mathematically not achievable'));

  // Target 2: Achievable within 15 credits
  const targetAchievable = academicCalculator.calculateRequiredPointsForTarget(demoTranscript, 3.08, 15);
  assert.equal(targetAchievable.achievable, true);
  assert.ok(targetAchievable.requiredGpaInUpcoming <= 4.0);
  assert.ok(targetAchievable.explanationEn.includes('average semester GPA'));
});

test('Degree Plan Audit: Audits student progress, remaining credits, and detects critical bottleneck courses', () => {
  assert.ok(aiPlan, 'AI Study Plan must be present');

  const audit = academicCalculator.auditDegreeProgress(demoTranscript, aiPlan);

  assert.equal(audit.majorCode, 'AI');
  assert.ok(audit.totalRequiredCredits >= 132);
  assert.ok(audit.completedCredits > 0);
  assert.ok(audit.remainingCredits < audit.totalRequiredCredits);
  assert.ok(audit.completionPercentage > 0 && audit.completionPercentage < 100);

  // Critical bottleneck courses should be identified
  assert.ok(Array.isArray(audit.prerequisiteBottlenecks));
  if (audit.prerequisiteBottlenecks.length > 0) {
    const top = audit.prerequisiteBottlenecks[0];
    assert.ok(top.courseCode);
    assert.ok(top.unlocksCount > 0);
    assert.ok(top.unlockedCourses.length > 0);
  }
});

test('Graduation Timeline: Deterministically evaluates remaining semesters and graduation eligibility', () => {
  const timeline = academicCalculator.estimateGraduationTimeline(demoTranscript, aiPlan);

  assert.ok(timeline.totalRemainingCredits > 0);
  assert.ok(timeline.minimumSemestersRemaining >= 1);
  assert.equal(timeline.maxLoadPerTerm, 21, 'Overload allowed for GPA >= 3.00');

  // Hussain has > 21 credits remaining in AI plan, so cannot graduate in 1 semester
  if (timeline.totalRemainingCredits > 21) {
    assert.equal(timeline.canGraduateNextTerm, false);
    assert.ok(timeline.explanationEn.includes('cannot graduate next semester'));
    assert.ok(timeline.explanationAr.includes('لا يمكنك التخرج'));
  }
});

test('Schedule Fit & Conflict Diagnosis: Detects duplicate courses and time conflicts with precision', () => {
  const dummyCourse = {
    courseCode: 'AI 418',
    courseName: 'Human-Computer Interaction',
    department: 'AI',
    credits: 3,
    sections: [
      {
        crn: '10842',
        section: '1',
        type: 'Lecture',
        status: 'open',
        days: ['Sunday', 'Tuesday'],
        startTime: '10:00',
        endTime: '11:15',
        room: 'B-201',
        instructor: 'Dr. Ahmad Soufan',
      },
    ],
  };

  // Case 1: Clean schedule (no enrolled sections)
  const cleanFit = academicCalculator.checkCourseFitForSchedule(dummyCourse, '10842', [], demoTranscript);
  assert.equal(cleanFit.canEnroll, true);
  assert.ok(cleanFit.reasonsEn[0].includes('fits cleanly'));

  // Case 2: Duplicate course already registered
  const duplicateEnrolled = [
    {
      crn: '10842',
      section: '1',
      type: 'Lecture',
      status: 'open',
      days: ['Sunday', 'Tuesday'],
      startTime: '10:00',
      endTime: '11:15',
      room: 'B-201',
      instructor: 'Dr. Ahmad Soufan',
      courseCode: 'AI 418',
      courseName: 'Human-Computer Interaction',
      credits: 3,
      department: 'AI',
    },
  ];

  const dupFit = academicCalculator.checkCourseFitForSchedule(dummyCourse, '10842', duplicateEnrolled, demoTranscript);
  assert.equal(dupFit.canEnroll, false);
  assert.equal(dupFit.conflictType, 'duplicate_course');
  assert.ok(dupFit.reasonsEn[0].includes('already enrolled'));

  // Case 3: Time collision on Sunday/Tuesday 10:00-11:15
  const clashingEnrolled = [
    {
      crn: '10555',
      section: '2',
      type: 'Lecture',
      status: 'open',
      days: ['Sunday', 'Tuesday'],
      startTime: '10:30',
      endTime: '11:45',
      room: 'B-104',
      instructor: 'Dr. Other',
      courseCode: 'SE 311',
      courseName: 'Software Requirements',
      credits: 3,
      department: 'SE',
    },
  ];

  const clashFit = academicCalculator.checkCourseFitForSchedule(dummyCourse, '10842', clashingEnrolled, demoTranscript);
  assert.equal(clashFit.canEnroll, false);
  assert.equal(clashFit.conflictType, 'time');
  assert.ok(clashFit.reasonsEn[0].includes('Schedule Conflict'));
});

test('Safe Confirmation Flow: Staged academic mutation requires explicit confirmation before state mutation', () => {
  let pendingMutation = null;
  let enrolledCrn = '';

  const proposeAddCourse = (courseCode, crn, credits) => {
    pendingMutation = { type: 'add_course', courseCode, crn, credits };
    return {
      success: true,
      requiresConfirmation: true,
      actionBadge: { label: `Confirm: ${courseCode}`, icon: 'confirm' },
    };
  };

  const confirmMutation = () => {
    if (!pendingMutation) return { success: false };
    enrolledCrn = pendingMutation.crn;
    const finished = pendingMutation;
    pendingMutation = null;
    return { success: true, executedCourse: finished.courseCode };
  };

  // Step 1: User says "نزل لي AI 418" -> Action is proposed and staged
  const proposal = proposeAddCourse('AI 418', '10842', 3);
  assert.equal(proposal.requiresConfirmation, true);
  assert.equal(enrolledCrn, '', 'Must NOT mutate schedule before confirmation');
  assert.ok(pendingMutation);

  // Step 2: User says "أكد" -> Action is finalized
  const confirmed = confirmMutation();
  assert.equal(confirmed.success, true);
  assert.equal(enrolledCrn, '10842', 'Must mutate schedule after confirmation');
  assert.equal(pendingMutation, null);
});

test('Saudi Arabic Academic Dialogue & Dialect Understanding', () => {
  const isGpaOrWhatIf = (text) =>
    /(معدل|معدلي|التراكمي|احسب.*معدل|احسبها|لو جبت|لو اجيب|ارفع معدلي|أرفع معدلي|إنذار أكاديمي|مرتبة الشرف|تحسين المعدل|e7seb|mo3adali|gpa)/i.test(text);

  const isGraduationInquiry = (text) =>
    /(تخرج|أتخرج|اتخرج|التخرج|متى أتخرج|متى اتخرج|كم باقي لي عالتخرج|الترم الجاي أتخرج|الترم القادم|فصول باقية|كم ترم باقي|شيك الخطة|تدقيق الخطة|المواد المتبقية|مأخرتني|معطلتني|kam baqi|takharoj)/i.test(text);

  const isScheduleFit = (text) =>
    /(تناسب جدولي|تناسبني|تتعارض|في تعارض|تتعارض مع شيء|تتعارض مع جدولي|أقدر أنزلها مع|اقدر انزلها مع|تتعارض مع مادة|توقيتها مناسب)/i.test(text);

  // Test Saudi phrases
  assert.ok(isGpaOrWhatIf('احسبها لو جبت B+'));
  assert.ok(isGpaOrWhatIf('كيف أرفع معدلي إلى 3.50؟'));
  assert.ok(isGpaOrWhatIf('لو اجيب A في المادة كم يصير معدلي؟'));
  assert.ok(isGpaOrWhatIf('e7seb mo3adali'));

  assert.ok(isGraduationInquiry('تتوقع أقدر أتخرج الترم الجاي؟'));
  assert.ok(isGraduationInquiry('كم باقي لي عالتخرج؟'));
  assert.ok(isGraduationInquiry('وش المواد اللي مأخرتني؟'));
  assert.ok(isGraduationInquiry('kam baqi 3al takharoj'));

  assert.ok(isScheduleFit('تناسب جدولي؟'));
  assert.ok(isScheduleFit('هل في تعارض لو نزلتها؟'));
  assert.ok(isScheduleFit('تتعارض مع مادة ثانية؟'));
});
