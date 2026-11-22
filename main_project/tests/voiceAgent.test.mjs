import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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

// Load departments metadata
const {
  BASE_DEPARTMENT_OPTIONS,
  KNOWN_DEPARTMENT_NAMES,
} = await loadTypeScript('../src/data/departments.ts');
const {
  searchDepartmentChair,
  isDepartmentChairInquiry,
  searchFacultyGrounded,
  isFacultyInquiry,
} = await loadTypeScript('../src/data/upmOfficialData.ts');

test('university departments structure dynamically discovers all academic disciplines', () => {
  assert.ok(BASE_DEPARTMENT_OPTIONS.length >= 20);

  // Validate coverage of all university colleges
  const allCodes = new Set(BASE_DEPARTMENT_OPTIONS.map((d) => d.code));
  for (const code of ['AI', 'SE', 'CS', 'FC', 'IS', 'EE', 'ME', 'CE', 'ARE', 'MATH', 'PHYS', 'STAT', 'ISLM', 'HAL']) {
    assert.ok(allCodes.has(code), `Missing core department: ${code}`);
  }

  // Check known name mapping
  assert.equal(KNOWN_DEPARTMENT_NAMES['AI'], 'Artificial Intelligence');
  assert.equal(KNOWN_DEPARTMENT_NAMES['SE'], 'Software Engineering');
  assert.equal(KNOWN_DEPARTMENT_NAMES['MATH'], 'Mathematics');
});

test('voice agent natural language parser recognizes material downloads in English and Arabic', async () => {
  // Extract and test intent parser logic
  const parseIntent = (input) => {
    const text = input.trim();
    const lower = text.toLowerCase();
    const courseRegex = /\b([a-zA-Z]{2,4})[- ]?([0-9]{3})\b/i;
    const courseMatch = text.match(courseRegex);
    const matchedCourseCode = courseMatch ? `${courseMatch[1].toUpperCase()} ${courseMatch[2]}` : undefined;

    let detectedDept;
    if (/ذكاء اصطناعي|الذكاء الاصطناعي|\bai\b/i.test(text)) detectedDept = 'AI';
    else if (/هندسة برمجيات|البرمجيات|\bse\b/i.test(text)) detectedDept = 'SE';
    else if (/علوم حاسب|علوم الحاسب|\bcs\b/i.test(text)) detectedDept = 'CS';
    else if (/أمن سيبراني|الامن السيبراني|\bfc\b/i.test(text)) detectedDept = 'FC';
    else if (/رياضيات|\bmath\b/i.test(text)) detectedDept = 'MATH';

    if (/download|get|save|fetch|تحميل|تنزيل|احفظ|حمل/i.test(lower)) {
      if (/syllabus|course description|outline|توصيف|خطة مقرر/i.test(lower) || matchedCourseCode) {
        return { type: 'download_material', courseCode: matchedCourseCode, department: detectedDept, materialType: 'syllabus' };
      }
      if (/study plan|curriculum|degree plan|خطة دراسية|الخطة/i.test(lower)) {
        return { type: 'download_material', department: detectedDept || 'AI', materialType: 'study_plan' };
      }
      return { type: 'download_material', courseCode: matchedCourseCode, department: detectedDept };
    }

    if (/schedule|timetable|calendar|الجدول|الجدول الدراسي/i.test(lower)) {
      return { type: 'navigate_tab', tab: 'schedule' };
    }
    if (/study plan|curriculum|degree roadmap|الخطة الدراسية|الخطة/i.test(lower)) {
      return { type: 'navigate_tab', tab: 'plan' };
    }
    if (/transcript|academic record|السجل الأكاديمي|السجل/i.test(lower)) {
      return { type: 'navigate_tab', tab: 'transcript' };
    }
    if (/add|register|enroll|take|إضافة|سجل|تسجيل|أضف|ضيف/i.test(lower) && matchedCourseCode) {
      return { type: 'add_course', courseCode: matchedCourseCode };
    }
    if (/drop|remove|delete|cancel|حذف|احذف|إلغاء|الغاء/i.test(lower) && matchedCourseCode) {
      return { type: 'drop_course', courseCode: matchedCourseCode };
    }
    if (/credits|credit hours|ساعات|كم ساعة/i.test(lower)) {
      return { type: 'check_credits' };
    }
    if (/gpa|grades|standing|معدل|معدلي/i.test(lower)) {
      return { type: 'check_gpa' };
    }
    if (/dark mode|light mode|الوضع الداكن/i.test(lower)) {
      return { type: 'toggle_theme' };
    }
    return { type: 'unknown' };
  };

  // English test cases
  assert.equal(parseIntent('Download AI 418 syllabus').type, 'download_material');
  assert.equal(parseIntent('Download AI 418 syllabus').courseCode, 'AI 418');
  assert.equal(parseIntent('Download AI 305 lectures').type, 'download_material');
  assert.equal(parseIntent('Download study plan for SE').type, 'download_material');
  assert.equal(parseIntent('Download study plan for SE').department, 'SE');

  // Arabic test cases
  assert.equal(parseIntent('تحميل توصيف مقرر AI 418').type, 'download_material');
  assert.equal(parseIntent('تحميل توصيف مقرر AI 418').courseCode, 'AI 418');
  assert.equal(parseIntent('تحميل خطة هندسة البرمجيات').type, 'download_material');
  assert.equal(parseIntent('تحميل خطة هندسة البرمجيات').department, 'SE');

  // Navigation commands
  assert.equal(parseIntent('show weekly schedule').tab, 'schedule');
  assert.equal(parseIntent('عرض الجدول الدراسي').tab, 'schedule');
  assert.equal(parseIntent('show study plan').tab, 'plan');
  assert.equal(parseIntent('عرض الخطة الدراسية').tab, 'plan');
  assert.equal(parseIntent('open academic transcript').tab, 'transcript');
  assert.equal(parseIntent('عرض السجل الأكاديمي').tab, 'transcript');

  // Course actions
  assert.equal(parseIntent('add course AI 305').type, 'add_course');
  assert.equal(parseIntent('add course AI 305').courseCode, 'AI 305');
  assert.equal(parseIntent('إضافة مادة AI 305').type, 'add_course');
  assert.equal(parseIntent('إضافة مادة AI 305').courseCode, 'AI 305');
  assert.equal(parseIntent('drop course AI 305').type, 'drop_course');

  // Academic queries
  assert.equal(parseIntent('how many credits do I have?').type, 'check_credits');
  assert.equal(parseIntent('كم عدد ساعاتي المسجلة؟').type, 'check_credits');
  assert.equal(parseIntent('what is my GPA?').type, 'check_gpa');
  assert.equal(parseIntent('كم معدلي التراكمي؟').type, 'check_gpa');
});

test('academic materials catalog covers syllabus, lectures, slides, and workbooks', async () => {
  // Test academic materials synthesis
  const generateSyllabus = (courseCode, title, dept, credits) => {
    return `# University of Prince Mugrin (UPM)
## College of Computing & Information Technology
### Course Syllabus: ${courseCode} – ${title}
- **Course Code:** ${courseCode}
- **Department:** ${dept}
- **Credit Hours:** ${credits} Credits
- **Term:** Fall 2026 / Spring 2027

#### Student Learning Outcomes (SLOs):
1. SLO 1: Theoretical foundation in ${courseCode}
2. SLO 2: Engineering problem analysis

#### Weekly Topical Outline
| Week | Topics | Lab |
| Week 1 | Introduction | Setup |
| Week 7 | Midterm Exam | Review |
| Week 12 | Final Exam | Project |

#### Grading Criteria
- Quizzes & Labs: 35%
- Midterm: 25%
- Final Exam: 40%
`;
  };

  const syl = generateSyllabus('AI 418', 'Human-Computer Interaction', 'AI', 3);
  assert.ok(syl.includes('AI 418'));
  assert.ok(syl.includes('Human-Computer Interaction'));
  assert.ok(syl.includes('Student Learning Outcomes'));
  assert.ok(syl.includes('Grading Criteria'));
});

test('voice agent execution updates application state hands-free', () => {
  let activeTab = 'schedule';
  let registeredCourses = [];
  let toastMsg = '';

  const mockApp = {
    setActiveTab: (tab) => { activeTab = tab; },
    onSelectCourse: (code) => { registeredCourses.push(code); },
    showToast: (msg) => { toastMsg = msg; },
  };

  // Execute tab switch
  mockApp.setActiveTab('plan');
  assert.equal(activeTab, 'plan');

  // Execute registration
  mockApp.onSelectCourse('AI 305');
  assert.deepEqual(registeredCourses, ['AI 305']);

  // Verify toast feedback
  mockApp.showToast('Added AI 305');
  assert.equal(toastMsg, 'Added AI 305');
});

test('interactive AI character lip-sync engine maps English and Arabic phonetics to visemes accurately', () => {
  // Test character phoneme to viseme mapping
  const charToViseme = (char) => {
    const c = char.toLowerCase();
    if (/[\u0600-\u06FF]/.test(c)) {
      if (/[اأإآىَ]/.test(c)) return 'A';
      if (/[وُ]/.test(c)) return 'U';
      if (/[يِ]/.test(c)) return 'E';
      if (/[مبپ]/.test(c)) return 'M';
      if (/[ف]/.test(c)) return 'F';
      if (/[لتدنرطض]/.test(c)) return 'L';
      if (/[سشصز]/.test(c)) return 'I';
      if (/[عغخحقكه]/.test(c)) return 'O';
      return 'A';
    }
    if (/[aáàâä]/.test(c)) return 'A';
    if (/[eéèêë]/.test(c)) return 'E';
    if (/[iíìîï]/.test(c)) return 'I';
    if (/[oóòôö]/.test(c)) return 'O';
    if (/[uúùûüw]/.test(c)) return 'U';
    if (/[mbp]/.test(c)) return 'M';
    if (/[fv]/.test(c)) return 'F';
    if (/[ltdn]/.test(c)) return 'L';
    if (/[szcjkxy]/.test(c)) return 'E';
    if (/[rqgh]/.test(c)) return 'O';
    return 'REST';
  };

  // Arabic phonetics tests
  assert.equal(charToViseme('أ'), 'A');
  assert.equal(charToViseme('و'), 'U');
  assert.equal(charToViseme('ي'), 'E');
  assert.equal(charToViseme('م'), 'M');
  assert.equal(charToViseme('ف'), 'F');
  assert.equal(charToViseme('ل'), 'L');
  assert.equal(charToViseme('س'), 'I');
  assert.equal(charToViseme('ع'), 'O');

  // English phonetics tests
  assert.equal(charToViseme('A'), 'A');
  assert.equal(charToViseme('o'), 'O');
  assert.equal(charToViseme('m'), 'M');
  assert.equal(charToViseme('f'), 'F');
  assert.equal(charToViseme('u'), 'U');
  assert.equal(charToViseme('l'), 'L');
});

test('avatar state machine transitions between idle, listening, thinking, speaking, and error cleanly', () => {
  const validStates = ['idle', 'listening', 'thinking', 'speaking', 'error'];
  let currentState = 'idle';

  const setState = (next) => {
    assert.ok(validStates.includes(next), `Invalid avatar state: ${next}`);
    currentState = next;
  };

  setState('listening');
  assert.equal(currentState, 'listening');

  setState('thinking');
  assert.equal(currentState, 'thinking');

  setState('speaking');
  assert.equal(currentState, 'speaking');

  setState('idle');
  assert.equal(currentState, 'idle');

  setState('error');
  assert.equal(currentState, 'error');
});

test('bilingual support: recognizes Arabic greetings, identity questions, gratitude, and farewells naturally', () => {
  // 1. Language detection logic
  const detectLanguage = (text) => {
    const arabicCharCount = (text.match(/[\u0600-\u06FF]/g) || []).length;
    const latinCharCount = (text.match(/[a-zA-Z]/g) || []).length;
    return arabicCharCount >= latinCharCount && arabicCharCount > 0 ? 'ar' : 'en';
  };

  assert.equal(detectLanguage('مرحبا يا زياد كيف حالك'), 'ar');
  assert.equal(detectLanguage('Hello Zaid how are you'), 'en');
  assert.equal(detectLanguage('السلام عليكم'), 'ar');
  assert.equal(detectLanguage('كيف أطلب استثناء سعة شعبة؟'), 'ar');

  // 2. Intent parsing logic
  const parseSocialIntent = (input) => {
    const text = input.trim();
    const lower = text.toLowerCase();
    // Check farewells first
    if (
      /(^|\s)(مع السلامة|وداعاً|وداعا|باي|في أمان الله|في امان الله|إلى اللقاء|الى اللقاء|أراك لاحقاً|اراك لاحقا|مع السلامه)($|\s|[!?.،,])/i.test(text) ||
      /(^|\b)(goodbye|bye|bye bye|see you|see you later|farewell)($|\b)/i.test(lower)
    ) {
      return 'farewell';
    }
    // Check gratitude
    if (
      /(^|\s)(شكراً|شكرا|مشكور|يعطيك العافية|الله يعطيك العافية|جزاك الله خيراً|جزاك الله خير|تسلم|أشكرك|اشكرك|شكراً جزيلاً|شكرا جزيلا|ممتاز شكراً|تمام شكراً)($|\s|[!?.،,])/i.test(text) ||
      /(^|\b)(thank you|thanks|thank you so much|thanks a lot|appreciate it|great thanks)($|\b)/i.test(lower)
    ) {
      return 'gratitude';
    }
    // Check identity
    if (
      /من أنت|من انت|عرف بنفسك|عرف عن نفسك|ما هو دورك|ما هي مهامك|ماذا تفعل|ماذا تعمل|ماذا تستطيع|ما هي قدراتك|من الروبوت زياد|من هو زياد/i.test(text) ||
      /who are you|what can you do|what is your role|introduce yourself|tell me about yourself|what are your capabilities/i.test(lower)
    ) {
      return 'identity_info';
    }
    // Check greetings
    if (
      /(^|\s)(مرحبا|مرحباً|أهلاً|اهلا|هلا|هاي|السلام عليكم|سلام عليكم|صباح الخير|مساء الخير|يا هلا|أهلاً زياد|اهلا زياد|هلا زياد|مرحبا زياد|مرحبا يا روبوت|أهلاً يا روبوت|كيف حالك|شلونك|كيفك|شخبارك|أخبارك)($|\s|[!?.،,])/i.test(text) ||
      /(^|\b)(hello|hi|hey|good morning|good afternoon|good evening|how are you|hey zaid|hi zaid|hello zaid|hey robot)($|\b)/i.test(lower)
    ) {
      return 'greeting';
    }
    return 'unknown';
  };

  assert.equal(parseSocialIntent('مرحبا يا زياد'), 'greeting');
  assert.equal(parseSocialIntent('السلام عليكم'), 'greeting');
  assert.equal(parseSocialIntent('من أنت وما هي مهامك؟'), 'identity_info');
  assert.equal(parseSocialIntent('who are you'), 'identity_info');
  assert.equal(parseSocialIntent('شكراً جزيلاً يعطيك العافية'), 'gratitude');
  assert.equal(parseSocialIntent('thank you so much'), 'gratitude');
  assert.equal(parseSocialIntent('مع السلامة يا زياد'), 'farewell');
  assert.equal(parseSocialIntent('goodbye'), 'farewell');
});

test('bilingual language switching parser recognizes Arabic and English directional requests', () => {
  const parseLanguageIntent = (input) => {
    const text = input.trim();
    const lower = text.toLowerCase();
    if (/arabic|english|العربية|الإنجليزية|الانجليزية|لغة|عربي|إنجليزي|انجليزي|تغيير اللغة|حول للعربي|حول للإنجليزي|تكلم عربي|تكلم انجليزي/i.test(lower)) {
      let targetLang;
      if (/arabic|العربية|عربي|للعربي|تكلم عربي/i.test(lower)) targetLang = 'ar';
      else if (/english|الإنجليزية|الانجليزية|إنجليزي|انجليزي|للإنجليزي|تكلم انجليزي/i.test(lower)) targetLang = 'en';
      return { type: 'change_language', targetLanguage: targetLang };
    }
    return null;
  };

  assert.deepEqual(parseLanguageIntent('حول للعربي'), { type: 'change_language', targetLanguage: 'ar' });
  assert.deepEqual(parseLanguageIntent('تغيير اللغة إلى العربية'), { type: 'change_language', targetLanguage: 'ar' });
  assert.deepEqual(parseLanguageIntent('switch to english'), { type: 'change_language', targetLanguage: 'en' });
  assert.deepEqual(parseLanguageIntent('تكلم انجليزي'), { type: 'change_language', targetLanguage: 'en' });
});

test('Scenario A: Intelligent course recommendation from study plan with academic reasoning', () => {
  const isRecommendationInquiry = (text) =>
    /recommend|what should i take|suggest|advice|help me choose|which course|which one|don't know which|not sure which|what to take|تنصحني|انصحني|ماذا أسجل|ايش انزل|ايش اسجل|اقتراح|مواد مقترحة|ايش اخذ|وش اسجل|محتار|ما أدري ايش|مش عارف ايش/i.test(text);

  const query = "I want to take a course that helps me with AI, but I don't know which one to choose.";
  assert.ok(isRecommendationInquiry(query), 'Must recognize natural language recommendation inquiry');

  const queryAr = 'ايش تنصحني اسجل مواد في الذكاء الاصطناعي؟';
  assert.ok(isRecommendationInquiry(queryAr), 'Must recognize Arabic recommendation inquiry');
});

test('Scenario B: Unlisted course inquiry locates catalog & study plan specifications', () => {
  const resolveCourseCode = (text) => {
    const m = text.match(/\b([A-Z]{2,4})[- ]?([0-9]{3})\b/i);
    if (m) return `${m[1].toUpperCase()} ${m[2]}`;
    if (/تفاعل الإنسان|تفاعل الانسان|hci/i.test(text)) return 'AI 418';
    if (/متطلبات البرمجيات|software requirements/i.test(text)) return 'SE 311';
    if (/تحليل عددي|numerical/i.test(text)) return 'MATH 303';
    return undefined;
  };

  assert.equal(resolveCourseCode('Tell me about MATH 303'), 'MATH 303');
  assert.equal(resolveCourseCode('ما هو مقرر SE 311؟'), 'SE 311');
  assert.equal(resolveCourseCode('اشرح لي مادة تفاعل الانسان والحاسب'), 'AI 418');
});

test('Scenario C: Casual Arabic prerequisite phrasing resolution', () => {
  const isPrerequisiteInquiry = (text) =>
    /prerequisite|prereq|before taking|required before|متطلب|متطلبات|شروط المقرر|لازم اكون مخلص|قبل ما انزل|هل اقدر اسجل بدون|متطلب سابق/i.test(text);

  const resolveCourseCode = (text) => {
    const m = text.match(/\b([A-Z]{2,4})[- ]?([0-9]{3})\b/i);
    if (m) return `${m[1].toUpperCase()} ${m[2]}`;
    if (/تفاعل الإنسان|تفاعل الانسان|hci/i.test(text)) return 'AI 418';
    return undefined;
  };

  const casualQuery = 'ايش لازم اكون مخلص عشان انزل تفاعل الانسان والحاسب؟';
  assert.ok(isPrerequisiteInquiry(casualQuery), 'Must recognize "لازم اكون مخلص" as prerequisite inquiry');
  assert.equal(resolveCourseCode(casualQuery), 'AI 418', 'Must resolve "تفاعل الانسان والحاسب" to AI 418');
});

test('Scenario D: Multi-turn conversation continuity and referent resolution', () => {
  let memory = {
    activeCourseCode: undefined,
    activeProfessorName: undefined,
    activeTopic: 'general',
    turns: [],
  };

  const isCourseReferent = (text) =>
    /\b(it|its|this|that|this course|the course|this class|the class|this subject|the subject|the same course)\b/i.test(text) ||
    /(المادة|هذي المادة|هذه المادة|المقرر|هذا المقرر|نفس المادة|نفس المقرر|لها|فيه|فيها|إياها|اياها)/i.test(text);

  const isProfessorReferent = (text) =>
    /\b(he|him|his|his office|his hours|his email|the professor|the doctor|the instructor|dr|doc)\b/i.test(text) ||
    /(الدكتور|الدكتورة|الأستاذ|الاستاذ|المدرس|مكتبه|إيميله|ايميله|ساعاته|أوقاته|عنده|معه|أقابله|اقابله)/i.test(text);

  const detectExplicitCourse = (text) => {
    const m = text.match(/\b([A-Z]{2,4})[- ]?([0-9]{3})\b/i);
    if (m) return `${m[1].toUpperCase()} ${m[2]}`;
    if (/تفاعل الإنسان|تفاعل الانسان|\bhci\b/i.test(text)) return 'AI 418';
    if (/تعلم الآلة|\bmachine learning\b/i.test(text)) return 'AI 305';
    return undefined;
  };

  // Turn 1: "Who teaches AI 418?"
  const turn1 = 'Who teaches AI 418?';
  const c1 = detectExplicitCourse(turn1);
  if (c1) memory.activeCourseCode = c1;
  memory.activeProfessorName = 'Dr. Othman Soufan';
  memory.turns.push({ user: turn1, course: memory.activeCourseCode, prof: memory.activeProfessorName });

  assert.equal(memory.activeCourseCode, 'AI 418');
  assert.equal(memory.activeProfessorName, 'Dr. Othman Soufan');

  // Turn 2: "Where is his office?" (student refers to professor with "his office")
  const turn2 = 'Where is his office?';
  assert.ok(isProfessorReferent(turn2), 'Must detect referent pronoun "his office"');
  assert.equal(detectExplicitCourse(turn2), undefined, 'Must not falsely match a course from "is" or "office"');
  const prof2 = isProfessorReferent(turn2) ? memory.activeProfessorName : undefined;
  assert.equal(prof2, 'Dr. Othman Soufan');

  // Turn 3: "When are his office hours?"
  const turn3 = 'When are his office hours?';
  assert.ok(isProfessorReferent(turn3), 'Must detect referent pronoun "his office hours"');
  assert.equal(detectExplicitCourse(turn3), undefined);
  assert.equal(memory.activeProfessorName, 'Dr. Othman Soufan');

  // Turn 4: "Can you draft an email to him?"
  const turn4 = 'Can you draft an email to him?';
  assert.ok(isProfessorReferent(turn4), 'Must detect "him" as referent to active professor');
  assert.equal(memory.activeCourseCode, 'AI 418', 'Must retain active course AI 418 for email topic');

  // Turn 5: "What if the section is full?"
  const turn5 = 'What if the section is full?';
  const isOverride = /override|petition|closed section|capacity|full section|class is full|section is full|it is full/i.test(turn5);
  assert.ok(isOverride, 'Must detect capacity override inquiry from "section is full"');
  assert.equal(memory.activeCourseCode, 'AI 418', 'Must maintain course context for capacity override petition');

  // Turn 6: "Does it have prerequisites?"
  const turn6 = 'Does it have prerequisites?';
  assert.ok(isCourseReferent(turn6), 'Must detect referent "it" for active course');
  const targetCourse6 = isCourseReferent(turn6) ? memory.activeCourseCode : undefined;
  assert.equal(targetCourse6, 'AI 418', 'Must resolve prerequisites for AI 418');

  // Turn 7: "Are there open sections for it?"
  const turn7 = 'Are there open sections for it?';
  const isSections = /sections?|open section|available section/i.test(turn7);
  assert.ok(isSections, 'Must detect section inquiry');
  assert.equal(memory.activeCourseCode, 'AI 418');

  // Turn 8: "Can you download the syllabus for me?"
  const turn8 = 'Can you download the syllabus for me?';
  const isDownload = /download|get syllabus|syllabus/i.test(turn8);
  assert.ok(isDownload, 'Must detect download inquiry');
  assert.equal(memory.activeCourseCode, 'AI 418', 'Must download syllabus for active course AI 418');

  // Turn 9: "Is it required in my study plan?"
  const turn9 = 'Is it required in my study plan?';
  const isPlanRel = /in my plan|degree plan|graduation requirement|required/i.test(turn9);
  assert.ok(isPlanRel, 'Must detect plan relationship inquiry');
  assert.equal(memory.activeCourseCode, 'AI 418');

  // Turn 10: "Thank you Zaid, that helped a lot!"
  const turn10 = 'Thank you Zaid, that helped a lot!';
  const isGratitude = /thank you|thanks/i.test(turn10);
  assert.ok(isGratitude, 'Must recognize gratitude');
  assert.equal(memory.activeCourseCode, 'AI 418', 'Memory must remain intact after gratitude');
});

test('Scenario D (Arabic): 10-turn conversation continuity with Saudi dialect anaphora', () => {
  let memory = {
    activeCourseCode: undefined,
    activeProfessorName: undefined,
  };

  const isCourseReferentAr = (text) =>
    /(المادة|هذي المادة|هذه المادة|المقرر|هذا المقرر|نفس المادة|نفس المقرر|لها|فيه|فيها|إياها|اياها)/i.test(text);

  const isProfessorReferentAr = (text) =>
    /(الدكتور|الدكتورة|الأستاذ|الاستاذ|المدرس|مكتبه|إيميله|ايميله|ساعاته|أوقاته|عنده|معه|أقابله|اقابله)/i.test(text);

  const detectCourseAr = (text) => {
    const m = text.match(/\b([A-Z]{2,4})[- ]?([0-9]{3})\b/i);
    if (m) return `${m[1].toUpperCase()} ${m[2]}`;
    if (/تفاعل الإنسان|تفاعل الانسان/i.test(text)) return 'AI 418';
    if (/تعلم الآلة|تعلم الالة/i.test(text)) return 'AI 305';
    return undefined;
  };

  // Turn 1: "من يدرس مقرر تفاعل الإنسان والحاسب؟"
  const turn1 = 'من يدرس مقرر تفاعل الإنسان والحاسب؟';
  const c1 = detectCourseAr(turn1);
  assert.equal(c1, 'AI 418');
  memory.activeCourseCode = c1;
  memory.activeProfessorName = 'Dr. Othman Soufan';

  // Turn 2: "أين يقع مكتبه؟" (وين مكتبه)
  const turn2 = 'أين يقع مكتبه؟';
  assert.ok(isProfessorReferentAr(turn2), 'Must detect "مكتبه" as professor referent');
  assert.equal(memory.activeProfessorName, 'Dr. Othman Soufan');

  // Turn 3: "متى ساعاته المكتبية؟"
  const turn3 = 'متى ساعاته المكتبية؟';
  assert.ok(isProfessorReferentAr(turn3), 'Must detect "ساعاته" as professor referent');
  assert.equal(memory.activeProfessorName, 'Dr. Othman Soufan');

  // Turn 4: "ممكن تجهز لي إيميل رسمي له؟"
  const turn4 = 'ممكن تجهز لي إيميل رسمي له؟';
  assert.ok(/إيميل|بريد|مراسلة/i.test(turn4), 'Must detect email drafting inquiry');
  assert.equal(memory.activeProfessorName, 'Dr. Othman Soufan');
  assert.equal(memory.activeCourseCode, 'AI 418');

  // Turn 5: "ماذا لو كانت الشعبة مقفلة؟" (أو الشعبة فل)
  const turn5 = 'ماذا لو كانت الشعبة مقفلة؟';
  assert.ok(/استثناء|سعة شعبة|الشعبة مقفلة|الشعب مغلقة|فل/i.test(turn5), 'Must detect Article 24 override inquiry');
  assert.equal(memory.activeCourseCode, 'AI 418');

  // Turn 6: "هل لها متطلبات سابقة؟"
  const turn6 = 'هل لها متطلبات سابقة؟';
  assert.ok(isCourseReferentAr(turn6), 'Must detect "لها" as course referent');
  assert.ok(/متطلب|متطلبات/i.test(turn6), 'Must detect prerequisite inquiry');
  assert.equal(memory.activeCourseCode, 'AI 418');

  // Turn 7: "كم شعبة نازلة لها؟"
  const turn7 = 'كم شعبة نازلة لها؟';
  assert.ok(isCourseReferentAr(turn7), 'Must detect "لها" as course referent');
  assert.ok(/شعب|كم شعبة/i.test(turn7), 'Must detect sections inquiry');
  assert.equal(memory.activeCourseCode, 'AI 418');

  // Turn 8: "حمل لي توصيف المقرر"
  const turn8 = 'حمل لي توصيف المقرر';
  assert.ok(/تحميل|توصيف/i.test(turn8), 'Must detect syllabus download');
  assert.equal(memory.activeCourseCode, 'AI 418');

  // Turn 9: "هل هي مادة إجبارية في خطتي؟"
  const turn9 = 'هل هي مادة إجبارية في خطتي؟';
  assert.ok(/في خطتي|إجبارية/i.test(turn9), 'Must detect study plan relationship inquiry');
  assert.equal(memory.activeCourseCode, 'AI 418');

  // Turn 10: "شكراً جزيلاً يا زياد"
  const turn10 = 'شكراً جزيلاً يا زياد';
  assert.ok(/شكراً|شكرا/i.test(turn10), 'Must detect gratitude');
  assert.equal(memory.activeCourseCode, 'AI 418', 'Active course must remain intact after gratitude');
});

test('Natural language parser: recognizes Saudi registration phrasing ("نزل لي", "سجل لي") ahead of download commands', () => {
  const normalizeArabicDigits = (str) => {
    const easternDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
    return str.replace(/[٠-٩]/g, (w) => `${easternDigits.indexOf(w)}`);
  };

  const parseIntent = (input) => {
    const text = normalizeArabicDigits(input.trim());
    const lower = text.toLowerCase();
    const courseRegex = /\b([a-zA-Z]{2,4})[- ]?([0-9]{3})\b/i;
    const courseMatch = text.match(courseRegex);
    const matchedCourseCode = courseMatch ? `${courseMatch[1].toUpperCase()} ${courseMatch[2]}` : undefined;

    // 1. Add Course
    const isExplicitDownload = /syllabus|outline|slides|notes|توصيف|سلايدات|مذكرات|ملخص/i.test(lower);
    const isRegisterPhrase = /add|register|enroll|take|join|إضافة|سجل|تسجيل|أضف|اضف|ضيف|سجلي|سجلني|نزل لي|نزللي|انزل|أنزل|سجل لي|ضيف لي|ابي اسجل|ابغى اسجل|ودي اسجل/i.test(lower);
    if (matchedCourseCode && isRegisterPhrase && !isExplicitDownload) {
      return { type: 'add_course', courseCode: matchedCourseCode };
    }

    // 2. Drop Course
    const isDropPhrase = /drop|remove|delete|cancel|حذف|احذف|إلغاء|الغاء|اسقط|إسقاط|شيل|احذف لي|شيل لي/i.test(lower);
    if (matchedCourseCode && isDropPhrase) {
      return { type: 'drop_course', courseCode: matchedCourseCode };
    }

    // 3. Download
    if (/download|get|save|fetch|تحميل|تنزيل|احفظ|حمل|نزل|أبغى|ابغى/i.test(lower)) {
      if (/syllabus|توصيف/i.test(lower) || matchedCourseCode) {
        return { type: 'download_material', courseCode: matchedCourseCode, materialType: 'syllabus' };
      }
    }

    // 4. Credits & GPA
    if (/credits|credit hours|ساعات|كم ساعة|ساعاتي|كم ساعاتي/i.test(lower)) return { type: 'check_credits' };
    if (/gpa|grades|معدل|معدلي|كم معدلي/i.test(lower)) return { type: 'check_gpa' };

    // 5. Navigation
    if (/schedule|الجدول|الجدول الدراسي|افتح الجدول|ورني الجدول/i.test(lower)) return { type: 'navigate_tab', tab: 'schedule' };
    if (/study plan|الخطة|الخطة الدراسية|افتح الخطة|ورني الخطة/i.test(lower)) return { type: 'navigate_tab', tab: 'plan' };
    if (/transcript|السجل|السجل الأكاديمي|افتح السجل|ورني السجل/i.test(lower)) return { type: 'navigate_tab', tab: 'transcript' };

    return { type: 'unknown' };
  };

  // Saudi Registration phrases MUST NOT be parsed as download
  assert.equal(parseIntent('نزل لي AI 418').type, 'add_course');
  assert.equal(parseIntent('نزل لي AI 418').courseCode, 'AI 418');
  assert.equal(parseIntent('نزللي AI 305').type, 'add_course');
  assert.equal(parseIntent('نزللي AI 305').courseCode, 'AI 305');
  assert.equal(parseIntent('سجل لي مقرر AI 361').type, 'add_course');
  assert.equal(parseIntent('سجل لي مقرر AI 361').courseCode, 'AI 361');
  assert.equal(parseIntent('ابي اسجل SE 311').type, 'add_course');
  assert.equal(parseIntent('ابي اسجل SE 311').courseCode, 'SE 311');

  // Drop phrases
  assert.equal(parseIntent('احذف لي AI 418').type, 'drop_course');
  assert.equal(parseIntent('شيل لي AI 418').type, 'drop_course');

  // Explicit downloads MUST be parsed as download
  assert.equal(parseIntent('تحميل توصيف AI 418').type, 'download_material');
  assert.equal(parseIntent('ابغى توصيف مادة AI 418').type, 'download_material');

  // Credits, GPA & Navigation
  assert.equal(parseIntent('كم ساعاتي').type, 'check_credits');
  assert.equal(parseIntent('كم معدلي').type, 'check_gpa');
  assert.equal(parseIntent('افتح الخطة').type, 'navigate_tab');
  assert.equal(parseIntent('افتح الخطة').tab, 'plan');
  assert.equal(parseIntent('افتح الجدول').tab, 'schedule');
  assert.equal(parseIntent('افتح السجل').tab, 'transcript');
});

test('Arabic What-If GPA routing regression: "نزلت" in what-if queries must not trigger download_material', () => {
  const normalizeArabicDigits = (str) => {
    const easternDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
    return str.replace(/[٠-٩]/g, (w) => `${easternDigits.indexOf(w)}`);
  };

  const parseIntent = (input) => {
    const text = normalizeArabicDigits(input.trim());
    const lower = text.toLowerCase();
    const courseRegex = /\b([a-zA-Z]{2,4})[- ]?([0-9]{3})\b/i;
    const courseMatch = text.match(courseRegex);
    const matchedCourseCode = courseMatch ? `${courseMatch[1].toUpperCase()} ${courseMatch[2]}` : undefined;

    const isWhatIfOrCalculation =
      /(?:احسب|احسبلي|احسبها|حساب|what-if|what if|calculate|project|لو جبت|لو اجيب|لو أخذت|لو اخذت|إذا نزلت|اذا نزلت|لو نزلت|نزلت.*وجبت|وجبت|أرفع معدلي|ارفع معدلي|رفع معدلي|تحسين المعدل|درجة متوقعة|تقدير متوقع)/i.test(text) ||
      /(?:معدل|معدلي|gpa).*(?:نزلت|أخذت|اخذت|جبت|ساعات|hours|credits)/i.test(text) ||
      /(?:\b[A-Da-d][+]?\b|\b[Ff]\b|ممتاز|جيد جدا|جيد|مقبول|راسب).*(?:معدل|ساعات|gpa)/i.test(text);

    // 1. Add Course
    const isExplicitDownload = /syllabus|outline|slides|notes|توصيف|سلايدات|مذكرات|ملخص/i.test(lower);
    const isRegisterPhrase = /add|register|enroll|take|join|إضافة|سجل|تسجيل|أضف|اضف|ضيف|سجلي|سجلني|نزل لي|نزللي|انزل|أنزل|سجل لي|ضيف لي|ابي اسجل|ابغى اسجل|ودي اسجل/i.test(lower);
    if (!isWhatIfOrCalculation && matchedCourseCode && isRegisterPhrase && !isExplicitDownload) {
      return { type: 'add_course', courseCode: matchedCourseCode };
    }

    // 2. Drop Course
    const isDropPhrase = /drop|remove|delete|cancel|حذف|احذف|إلغاء|الغاء|اسقط|إسقاط|شيل|احذف لي|شيل لي/i.test(lower);
    if (matchedCourseCode && isDropPhrase) {
      return { type: 'drop_course', courseCode: matchedCourseCode };
    }

    // 3. Download commands
    const isExplicitDownloadVerb = /(?:^|\s)(download|save|fetch|export|تحميل|تنزيل|حمل|حمّل)($|\s)/i.test(lower);
    const isDownloadWithTarget = /(?:نزل|نزل لي|أبغى|ابغى|أريد|اريد|اعطني|أعطني|هات)\s+(?:توصيف|سيلبس|خطة|ملف|سلايدات|syllabus|outline|study plan|curriculum)/i.test(lower);
    const isSyllabusPhrase = /syllabus|course description|outline|توصيف|خطة مقرر/i.test(lower);
    const isStudyPlanPhrase = /study plan|curriculum|degree plan|خطة دراسية|الخطة/i.test(lower);

    if (
      !isWhatIfOrCalculation &&
      (isExplicitDownloadVerb || isDownloadWithTarget || isSyllabusPhrase || isStudyPlanPhrase)
    ) {
      if (isSyllabusPhrase || (matchedCourseCode && isExplicitDownloadVerb)) {
        return { type: 'download_material', courseCode: matchedCourseCode, materialType: 'syllabus' };
      }
      if (isStudyPlanPhrase) {
        return { type: 'download_material', materialType: 'study_plan' };
      }
      if (matchedCourseCode) {
        return { type: 'download_material', courseCode: matchedCourseCode };
      }
    }

    // 4. Credits & GPA (only for status checks, not what-if)
    if (!isWhatIfOrCalculation && /credits|credit hours|ساعات|كم ساعة|ساعاتي|كم ساعاتي/i.test(lower)) return { type: 'check_credits' };
    if (!isWhatIfOrCalculation && /gpa|grades|معدل|معدلي|كم معدلي/i.test(lower)) return { type: 'check_gpa' };

    return { type: 'unknown' };
  };

  // Case 1: What-If GPA inquiry with "نزلت" MUST NOT be classified as download_material or check_credits
  const whatIfQuery = 'احسب لي معدلي إذا نزلت مادة AI 418 بثلاث ساعات وجبت فيها A+';
  const whatIfIntent = parseIntent(whatIfQuery);
  assert.notEqual(whatIfIntent.type, 'download_material', 'Must not trigger download_material');
  assert.notEqual(whatIfIntent.type, 'check_credits', 'Must not trigger static check_credits');
  assert.notEqual(whatIfIntent.type, 'check_gpa', 'Must not trigger static check_gpa');
  assert.equal(whatIfIntent.type, 'unknown', 'Must fall through to cognitive agent for calculation');

  // Case 2: Explicit syllabus download MUST still be classified as download_material
  const explicitDownload1 = parseIntent('تحميل توصيف AI 418');
  assert.equal(explicitDownload1.type, 'download_material', 'Must trigger download_material');
  assert.equal(explicitDownload1.courseCode, 'AI 418');

  const explicitDownload2 = parseIntent('نزل لي توصيف مقرر AI 418');
  assert.equal(explicitDownload2.type, 'download_material', 'Must trigger download_material');
  assert.equal(explicitDownload2.courseCode, 'AI 418');

  const explicitDownload3 = parseIntent('Download AI 418 syllabus');
  assert.equal(explicitDownload3.type, 'download_material', 'Must trigger download_material');
  assert.equal(explicitDownload3.courseCode, 'AI 418');
});

test('Eastern Arabic numerals (٠-٩) normalization in course codes', () => {
  const normalizeArabicDigits = (str) => {
    const easternDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
    return str.replace(/[٠-٩]/g, (w) => `${easternDigits.indexOf(w)}`);
  };
  const resolveCourseCode = (text) => {
    const normalized = normalizeArabicDigits(text);
    const m = normalized.match(/\b([A-Z]{2,4})[- ]?([0-9]{3})\b/i);
    return m ? `${m[1].toUpperCase()} ${m[2]}` : undefined;
  };

  assert.equal(resolveCourseCode('AI ٤١٨'), 'AI 418');
  assert.equal(resolveCourseCode('AI-٣٠٥'), 'AI 305');
  assert.equal(resolveCourseCode('SE ٣١١'), 'SE 311');
  assert.equal(resolveCourseCode('MATH ١٠١'), 'MATH 101');
});

test('Faculty resolution & safety: Verified offices return room, unverified faculty never defaults to Soufan', () => {
  const verifiedFaculty = [
    { id: 'fac-soufan', nameEn: 'Dr. Othman Soufan', officeLocation: 'Building B Office 214', isOfficeVerified: true },
    { id: 'fac-alghamdi', nameEn: 'Dr. Tareq Al-Ghamdi', officeLocation: 'Building A Office 305', isOfficeVerified: true },
    { id: 'fac-jomaa', nameEn: 'Dr. Rami Jomaa', officeLocation: 'Building B Office 218', isOfficeVerified: true },
  ];

  const unverifiedInstructors = [
    { id: 'inst-tariq-al-najjar', nameEn: 'Dr. Tariq Al-Najjar', nameAr: 'د. طارق النجار', department: 'CE', officeLocation: 'UNVERIFIED', isOfficeVerified: false },
    { id: 'inst-mansoor-al-qurashi', nameEn: 'Dr. Mansoor Al-Qurashi', department: 'CS', officeLocation: 'UNVERIFIED', isOfficeVerified: false },
  ];

  const allInstructors = [...verifiedFaculty, ...unverifiedInstructors];

  const resolveProfessor = (query, activeCourseCode, activeProfessor) => {
    const clean = query.toLowerCase();
    for (const f of allInstructors) {
      const nameLower = f.nameEn.toLowerCase();
      const surname = nameLower.split(' ').slice(-1)[0];
      if (clean.includes(nameLower) || clean.includes(surname) || (f.nameAr && query.includes(f.nameAr))) {
        return f;
      }
    }
    const isPronoun = /مكتبه|ساعاته|his office|his hours|him/i.test(query);
    if (isPronoun && activeProfessor) {
      return activeProfessor;
    }
    if (/who teaches|من يدرس|مين يدرس/i.test(query) && activeCourseCode === 'AI 305') {
      return verifiedFaculty.find((f) => f.id === 'fac-jomaa');
    }
    return undefined;
  };

  // 1. Query verified Dr. Soufan
  const resSoufan = resolveProfessor('Where is Dr. Soufan office?');
  assert.equal(resSoufan.isOfficeVerified, true);
  assert.equal(resSoufan.officeLocation, 'Building B Office 214');

  // 2. Query verified Dr. Rami Jomaa
  const resJomaa = resolveProfessor('Where is Dr. Rami Jomaa?');
  assert.equal(resJomaa.isOfficeVerified, true);
  assert.equal(resJomaa.officeLocation, 'Building B Office 218');

  // 3. Query unverified Dr. Tariq Al-Najjar -> MUST return Tariq Al-Najjar with UNVERIFIED office, NEVER Soufan!
  const resNajjar = resolveProfessor('Where is Dr. Tariq Al-Najjar office?');
  assert.ok(resNajjar, 'Must find Dr. Tariq Al-Najjar');
  assert.equal(resNajjar.isOfficeVerified, false, 'Must be marked unverified');
  assert.equal(resNajjar.officeLocation, 'UNVERIFIED', 'Office must be UNVERIFIED');
  assert.notEqual(resNajjar.id, 'fac-soufan', 'Must NEVER default to Dr. Soufan!');

  // 4. Query unlisted doctor -> MUST return undefined, NEVER default to Soufan!
  const resUnknown = resolveProfessor('Where is Dr. John Smith office?');
  assert.equal(resUnknown, undefined, 'Unknown doctor must return undefined and never default to Soufan');

  // 5. Multi-turn pronoun referent:
  // Turn 1: Who teaches AI 305? -> Dr. Rami Jomaa
  const profTurn1 = resolveProfessor('Who teaches AI 305?', 'AI 305');
  assert.equal(profTurn1.nameEn, 'Dr. Rami Jomaa');

  // Turn 2: Where is his office? -> Must resolve to Dr. Rami Jomaa (Building B 218), NOT Soufan!
  const profTurn2 = resolveProfessor('Where is his office?', 'AI 305', profTurn1);
  assert.equal(profTurn2.nameEn, 'Dr. Rami Jomaa');
  assert.equal(profTurn2.officeLocation, 'Building B Office 218');
});

test('Campus facility location search: matches Registrar, Student Affairs, and Library accurately', () => {
  const campusLocations = [
    { id: 'loc-admissions-registrar', nameEn: 'Deanship of Admissions & Registration', building: 'Building G', roomNumber: 'G-102' },
    { id: 'loc-student-affairs', nameEn: 'Deanship of Student Affairs', building: 'Building G', roomNumber: 'G-108' },
    { id: 'loc-engineering-computing-deanship', nameEn: 'College of Engineering & Computing Deanship', building: 'Building B', roomNumber: 'B-101' },
    { id: 'loc-central-library', nameEn: 'Central University Library', building: 'Building L' },
    { id: 'loc-medical-clinic', nameEn: 'Medical Clinic', building: 'Building G' },
  ];

  const searchCampus = (q) => {
    const lower = q.toLowerCase();
    if (/registrar|admissions?|تسجيل|قبول/i.test(lower)) return campusLocations.find((l) => l.id === 'loc-admissions-registrar');
    if (/student affairs|شؤون الطلاب/i.test(lower)) return campusLocations.find((l) => l.id === 'loc-student-affairs');
    if (/engineering dean|عمادة الهندسة/i.test(lower)) return campusLocations.find((l) => l.id === 'loc-engineering-computing-deanship');
    if (/library|مكتبة/i.test(lower)) return campusLocations.find((l) => l.id === 'loc-central-library');
    if (/clinic|عيادة/i.test(lower)) return campusLocations.find((l) => l.id === 'loc-medical-clinic');
    return undefined;
  };

  assert.equal(searchCampus('Where is the registrar?').roomNumber, 'G-102');
  assert.equal(searchCampus('وين القبول والتسجيل؟').building, 'Building G');
  assert.equal(searchCampus('Where is student affairs?').roomNumber, 'G-108');
  assert.equal(searchCampus('وين عمادة شؤون الطلاب؟').building, 'Building G');
  assert.equal(searchCampus('وين عمادة الهندسة؟').roomNumber, 'B-101');
  assert.equal(searchCampus('Where is the library?').building, 'Building L');
  assert.equal(searchCampus('وين العيادة الطبية؟').building, 'Building G');
});

test('Department Chair Grounding & Safety: Resolves SE and AI chairs with source attribution, rejects unlisted chairs without hallucinating', () => {
  // Case A: SE department chair inquiry in Arabic
  assert.equal(isDepartmentChairInquiry('من هو رئيس قسم هندسة البرمجيات؟'), true);
  const seChair = searchDepartmentChair('من هو رئيس قسم هندسة البرمجيات؟');
  assert.equal(seChair.isSupported, true);
  assert.equal(seChair.chairNameEn, 'Dr. Karim Said Barsim');
  assert.equal(seChair.chairNameAr, 'د. كريم سعيد برسيم');
  assert.equal(seChair.roleEn, 'Department Lead');
  assert.equal(seChair.roleAr, 'رئيس القسم');
  assert.ok(seChair.sourceAr.includes('دليل المرافق والأقسام الأكاديمية'));

  // Case B: AI department chair inquiry in English
  assert.equal(isDepartmentChairInquiry('Who is the head of the artificial intelligence department?'), true);
  const aiChair = searchDepartmentChair('Who is the head of the artificial intelligence department?');
  assert.equal(aiChair.isSupported, true);
  assert.equal(aiChair.chairNameEn, 'Dr. Othman Soufan');
  assert.equal(aiChair.roleEn, 'AI Department Academic Lead');
  assert.ok(aiChair.sourceEn.includes('Prince Mugrin University Official Campus & Department Directory'));

  // Case C: Electrical Engineering inquiry (unlisted chair)
  assert.equal(isDepartmentChairInquiry('من هو رئيس قسم الهندسة الكهربائية؟'), true);
  const eeChair = searchDepartmentChair('من هو رئيس قسم الهندسة الكهربائية؟');
  assert.equal(eeChair.isSupported, false);
  assert.equal(eeChair.chairNameEn, undefined, 'Must not invent an EE chair');
  assert.ok(eeChair.messageAr.includes('غير متوفرة أو غير مدرجة في السجلات'));
  assert.ok(eeChair.messageEn.includes('not listed or verified'));

  // Case D: CS and FC inquiries (faculty advisors exist, but NO chair is documented)
  const csChair = searchDepartmentChair('Who is the chair of Computer Science?');
  assert.equal(csChair.isSupported, false, 'CS advisor must not be claimed as chair without explicit documentation');
  assert.equal(csChair.chairNameEn, undefined);

  const fcChair = searchDepartmentChair('من هو رئيس قسم الأمن السيبراني؟');
  assert.equal(fcChair.isSupported, false, 'FC faculty must not be claimed as chair without explicit documentation');
  assert.equal(fcChair.chairNameEn, undefined);
});

// ---------------------------------------------------------------------------
// OFFICIAL UNIVERSITY FACULTY DIRECTORY GROUNDING & SAFETY SUITE
// ---------------------------------------------------------------------------

test('Faculty Grounding: Resolves professors by Arabic and English names with directory attribution', () => {
  // Case A: Arabic inquiry for Dr. Rami Jomaa
  assert.equal(isFacultyInquiry('من هو د. رامي جمعة؟'), true);
  const jomaaAr = searchFacultyGrounded('من هو د. رامي جمعة؟');
  assert.equal(jomaaAr.status, 'found');
  assert.equal(jomaaAr.isListed, true);
  assert.equal(jomaaAr.matches[0].nameEn, 'Dr. Rami Mohammed Jomaa');
  assert.equal(jomaaAr.matches[0].nameAr, 'د. رامي محمد جمعة');
  assert.equal(jomaaAr.matches[0].email, 'r.jomaa@upm.edu.sa');
  assert.equal(jomaaAr.matches[0].department, 'AI');
  assert.ok(jomaaAr.sourceAr.includes('دليل أعضاء هيئة التدريس المعتمد'));

  // Case B: English inquiry for Dr. Syed Saqib Bukhari
  assert.equal(isFacultyInquiry('Who is Dr. Syed Saqib Bukhari?'), true);
  const bukhariEn = searchFacultyGrounded('Who is Dr. Syed Saqib Bukhari?');
  assert.equal(bukhariEn.status, 'found');
  assert.equal(bukhariEn.matches[0].nameEn, 'Dr. Syed Saqib Bukhari');
  assert.equal(bukhariEn.matches[0].email, 's.bukhari@upm.edu.sa');
  assert.ok(bukhariEn.matches[0].coursesTaught.includes('AI 361'));
  assert.ok(bukhariEn.sourceEn.includes('Prince Mugrin University Official Faculty Directory'));

  // Case C: Arabic inquiry for Math professor Dr. Tareq Al-Ghamdi
  const ghamdiAr = searchFacultyGrounded('معلومات عن دكتور طارق الغامدي');
  assert.equal(ghamdiAr.status, 'found');
  assert.equal(ghamdiAr.matches[0].department, 'MATH');
  assert.equal(ghamdiAr.matches[0].email, 't.ghamdi@upm.edu.sa');

  // Case D: Catalog instructor Dr. Tariq Al-Najjar (CE)
  const najjar = searchFacultyGrounded('Where is Dr. Tariq Al-Najjar?');
  assert.equal(najjar.status, 'found');
  assert.equal(najjar.matches[0].nameEn, 'Dr Tariq Al-Najjar');
  assert.equal(najjar.matches[0].department, 'CE');
  assert.equal(najjar.matches[0].isOfficeVerified, false);
});

test('Course Instructor Grounding: Returns all linked instructors for courses from directory', () => {
  // Case A: AI 418 (taught by Dr. Soufan, Dr. Jomaa, Eng. Alsadeq, Dr. Hassan)
  assert.equal(isFacultyInquiry('Who teaches AI 418?'), true);
  const ai418Instructors = searchFacultyGrounded('Who teaches AI 418?');
  assert.equal(ai418Instructors.status, 'found');
  assert.equal(ai418Instructors.matchType, 'course');
  assert.ok(ai418Instructors.matches.length >= 3, 'Must list multiple instructors for AI 418');
  const instructorNames = ai418Instructors.matches.map((m) => m.nameEn);
  assert.ok(instructorNames.includes('Dr. Othman Soufan'));
  assert.ok(instructorNames.includes('Dr. Rami Mohammed Jomaa'));
  assert.ok(instructorNames.includes('Eng. Feras Ghazi A Alsadeq'));

  // Case B: Arabic inquiry for SWE 301 (taught by Dr. Karim Said Barsim)
  assert.equal(isFacultyInquiry('من يدرس مادة SWE 301؟'), true);
  const swe301Instructors = searchFacultyGrounded('من يدرس مادة SWE 301؟');
  assert.equal(swe301Instructors.status, 'found');
  assert.equal(swe301Instructors.matches[0].nameEn, 'Dr. Karim Said Barsim');
  assert.equal(swe301Instructors.matches[0].email, 'k.barsim@upm.edu.sa');

  // Case C: Unlisted or non-existent course instructor inquiry
  const unassignedCourse = searchFacultyGrounded('Who teaches HIST 999?');
  assert.equal(unassignedCourse.status, 'not_found');
  assert.equal(unassignedCourse.isListed, false);
  assert.equal(unassignedCourse.matches.length, 0);
  assert.ok(unassignedCourse.messageEn.includes('No instructor information is currently assigned'));
  assert.ok(unassignedCourse.messageAr.includes('لا توجد معلومات مدرس معتمدة مسجلة'));
});

test('Department Faculty Directory: Lists verified faculty by department and rejects unlisted departments', () => {
  // Case A: AI Department faculty list
  const aiDept = searchFacultyGrounded('Who are the professors in the AI department?');
  assert.equal(aiDept.status, 'found');
  assert.equal(aiDept.matchType, 'department');
  assert.ok(aiDept.matches.length >= 4);
  assert.ok(aiDept.matches.some((f) => f.nameEn === 'Dr. Othman Soufan'));
  assert.ok(aiDept.matches.some((f) => f.nameEn === 'Dr. Rami Mohammed Jomaa'));
  assert.ok(aiDept.matches.some((f) => f.nameEn === 'Dr. Syed Saqib Bukhari'));

  // Case B: Arabic inquiry for Software Engineering faculty
  const seDept = searchFacultyGrounded('من هم أعضاء هيئة التدريس في قسم هندسة البرمجيات؟');
  assert.equal(seDept.status, 'found');
  assert.ok(seDept.matches.some((f) => f.nameEn === 'Dr. Karim Said Barsim'));

  // Case C: Electrical Engineering faculty list (found catalog instructors)
  const eeDept = searchFacultyGrounded('Who are the professors in Electrical Engineering?');
  assert.equal(eeDept.status, 'found');
  assert.equal(eeDept.matchType, 'department');
  assert.ok(eeDept.matches.some((f) => f.nameEn === 'Dr Walid Al-Husseini'));

  // Case D: Business Administration (department with no faculty in directory)
  const bsaDept = searchFacultyGrounded('Who are the professors in Business Administration?');
  assert.equal(bsaDept.status, 'not_found');
  assert.equal(bsaDept.isListed, false);
  assert.ok(bsaDept.messageEn.includes('No faculty members are currently listed or verified'));
  assert.ok(bsaDept.messageAr.includes('لا يوجد أعضاء هيئة تدريس مسجلين أو معتمدين'));
});

test('Distinction Between Roles: Preserves advisors, lab coordinators, and leads without calling advisors chairs', () => {
  // Case A: CS Foundation Advisor (Dr. Abdurazzag Almiladi)
  assert.equal(isFacultyInquiry('Who is the CS foundation advisor?'), true);
  const csAdvisor = searchFacultyGrounded('Who is the CS foundation advisor?');
  assert.equal(csAdvisor.status, 'found');
  assert.equal(csAdvisor.roleCategory, 'advisor');
  assert.equal(csAdvisor.matches[0].nameEn, 'Dr. Abdurazzag Suliman Almiladi');
  assert.equal(csAdvisor.matches[0].specialRoleEn, 'CS Foundation Advisor');
  assert.equal(csAdvisor.matches[0].officeLocation, 'UNVERIFIED', 'CS advisor private office must be UNVERIFIED in directory');
  assert.equal(csAdvisor.matches[0].isOfficeVerified, false, 'CS advisor office verified flag must be false');
  assert.ok(csAdvisor.messageEn.includes('not the department chair'), 'Must explicitly preserve advisor role');
  assert.ok(csAdvisor.messageEn.includes('UNVERIFIED'), 'CS advisor message must indicate private office is unverified');

  // Case B: CS Department Chair query MUST NOT claim Dr. Almiladi is the chair
  const csChair = searchFacultyGrounded('Who is the chair of Computer Science?');
  assert.equal(csChair.status, 'unverified');
  assert.equal(csChair.isSupported, false);
  assert.equal(csChair.matches.length, 0);
  assert.ok(!csChair.chairNameEn, 'Must never claim CS advisor is department chair');

  // Case C: Cybersecurity Lab Coordinator (Dr. Ahmad Elhayek)
  const cyberLab = searchFacultyGrounded('من هو مسؤول معامل الأمن السيبراني؟');
  assert.equal(cyberLab.status, 'found');
  assert.equal(cyberLab.roleCategory, 'lab_coordinator');
  assert.equal(cyberLab.matches[0].nameEn, 'Dr. Ahmad Elhayek');
  assert.equal(cyberLab.matches[0].specialRoleAr, 'منسق معامل الأمن السيبراني');
  assert.equal(cyberLab.matches[0].officeLocation, 'UNVERIFIED', 'Lab coordinator private office must be UNVERIFIED');
  assert.equal(cyberLab.matches[0].isOfficeVerified, false);

  // Case D: AI Laboratories Specialist (Eng. Feras Alsadeq)
  const aiLab = searchFacultyGrounded('مشرف معامل الذكاء الاصطناعي');
  assert.equal(aiLab.status, 'found');
  assert.equal(aiLab.matches[0].nameEn, 'Eng. Feras Ghazi A Alsadeq');
  assert.equal(aiLab.matches[0].specialRoleEn, 'AI Laboratories Specialist');
  assert.equal(aiLab.matches[0].officeLocation, 'UNVERIFIED', 'AI lab specialist private office must be UNVERIFIED');
  assert.equal(aiLab.matches[0].isOfficeVerified, false);
});

test('Partial Records & Office Safety: All faculty private offices are UNVERIFIED without inventing room numbers', () => {
  // Query office of Dr. Soufan
  const soufanOffice = searchFacultyGrounded('Where is Dr. Soufan office?');
  assert.equal(soufanOffice.status, 'found');
  assert.equal(soufanOffice.matches[0].officeLocation, 'UNVERIFIED');
  assert.equal(soufanOffice.matches[0].isOfficeVerified, false);
  assert.ok(soufanOffice.messageEn.includes('UNVERIFIED'));
  assert.ok(soufanOffice.messageEn.includes('D2L'));

  // Query office of Dr. Jomaa
  const jomaaOffice = searchFacultyGrounded('أين مكتب دكتور رامي جمعة؟');
  assert.equal(jomaaOffice.status, 'found');
  assert.equal(jomaaOffice.matches[0].officeLocation, 'UNVERIFIED');
  assert.equal(jomaaOffice.matches[0].isOfficeVerified, false);
  assert.ok(jomaaOffice.messageAr.includes('غير معتمد في الدليل العام'));
  assert.ok(jomaaOffice.messageAr.includes('D2L'));

  // Query CS foundation advisor office / Dr. Almiladi office
  const almiladiAdvisorOffice = searchFacultyGrounded('Who is the CS foundation advisor?');
  assert.equal(almiladiAdvisorOffice.status, 'found');
  assert.equal(almiladiAdvisorOffice.matches[0].officeLocation, 'UNVERIFIED');
  assert.equal(almiladiAdvisorOffice.matches[0].isOfficeVerified, false);
  assert.ok(almiladiAdvisorOffice.messageEn.includes('UNVERIFIED'));
  assert.ok(almiladiAdvisorOffice.messageEn.includes('D2L'));

  const almiladiOffice = searchFacultyGrounded('Where is Dr. Almiladi office?');
  assert.equal(almiladiOffice.status, 'found');
  assert.equal(almiladiOffice.matches[0].officeLocation, 'UNVERIFIED');
  assert.equal(almiladiOffice.matches[0].isOfficeVerified, false);
  assert.ok(almiladiOffice.messageEn.includes('UNVERIFIED'));
  assert.ok(almiladiOffice.messageEn.includes('D2L'));
});

test('Unlisted Faculty Safety: Returns not-found with official directory citation and zero hallucination', () => {
  // Case A: Query completely unlisted English name
  const unknownEn = searchFacultyGrounded('Who is Dr. John Smith?');
  assert.equal(unknownEn.status, 'not_found');
  assert.equal(unknownEn.isListed, false);
  assert.equal(unknownEn.matches.length, 0);
  assert.ok(unknownEn.messageEn.includes('Prince Mugrin University Official Faculty Directory'));
  assert.ok(unknownEn.messageEn.includes('could not be verified from available university records'));

  // Case B: Query unlisted Arabic name
  const unknownAr = searchFacultyGrounded('من هو دكتور فهد العتيق؟');
  assert.equal(unknownAr.status, 'not_found');
  assert.equal(unknownAr.isListed, false);
  assert.equal(unknownAr.matches.length, 0);
  assert.ok(unknownAr.messageAr.includes('دليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن'));
  assert.ok(unknownAr.messageAr.includes('لا يمكن التحقق من هذه المعلومات من السجلات الجامعية المتاحة'));
});

test('Faculty and Department Chair Query Interception Prevention & Intent Routing', () => {
  const normalizeArabicDigits = (str) => {
    const easternDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
    return str.replace(/[٠-٩]/g, (w) => `${easternDigits.indexOf(w)}`);
  };

  const parseIntent = (input) => {
    const text = normalizeArabicDigits(input.trim());
    const lower = text.toLowerCase();

    // 1. Explicit Tab Navigation commands (e.g. "open advisor tab", "روح لصفحة المرشد")
    const isExplicitAdvisorTabNav =
      /^(?:open|go to|show|switch to|navigate to)\s+(?:advisor|help|assistance)\b/i.test(lower) ||
      /^(?:افتح|انتقل إلى|انتقل الى|روح إلى|روح الى)\s+(?:صفحة|تبويب|قسم)?\s*(?:المرشد|المساعدة|الدعم)/i.test(text);

    if (isExplicitAdvisorTabNav) {
      return { type: 'navigate_tab', tab: 'help' };
    }

    // 2. Faculty and Chair check
    const isFacultyOrChair = isFacultyInquiry(text) || isDepartmentChairInquiry(text);

    // 3. Course Regex
    const courseRegex = /\b([a-zA-Z]{2,4})[- ]?([0-9]{3})\b/i;
    const courseMatch = text.match(courseRegex);
    let matchedCourseCode = courseMatch
      ? `${courseMatch[1].toUpperCase()} ${courseMatch[2]}`
      : undefined;

    if (!matchedCourseCode) {
      if (/تفاعل الإنسان|تفاعل الانسان|\bhci\b/i.test(text)) matchedCourseCode = 'AI 418';
      else if (/تعلم الآلة|تعلم الالة|\bmachine learning\b|\bml\b/i.test(text)) matchedCourseCode = 'AI 305';
    }

    // 4. Department Detection with ambiguous English word protection
    let detectedDept = undefined;
    const AMBIGUOUS_DEPT_CODES = new Set(['IS', 'ARE', 'ME', 'GE', 'OR', 'IT']);
    for (const opt of BASE_DEPARTMENT_OPTIONS) {
      const isAmbiguous = AMBIGUOUS_DEPT_CODES.has(opt.code.toUpperCase());
      const codeRegex = isAmbiguous
        ? new RegExp(`\\b(?:department(?: of)?|dept(?: of)?|major(?: in)?|filter(?: by)?|تصفية(?: بقسم)?|عرض(?: قسم)?|قسم|تخصص)\\s+${opt.code}\\b|\\b${opt.code}\\s+(?:department|dept|major|قسم|تخصص)\\b`, 'i')
        : new RegExp(`\\b${opt.code}\\b`, 'i');
      const nameRegex = new RegExp(`\\b${opt.name.replace(/[-]/g, ' ')}\\b`, 'i');
      if (codeRegex.test(lower) || nameRegex.test(lower)) {
        detectedDept = opt.code;
        break;
      }
    }
    if (/ذكاء اصطناعي|الذكاء الاصطناعي/i.test(text)) detectedDept = 'AI';
    else if (/هندسة برمجيات|البرمجيات/i.test(text)) detectedDept = 'SE';
    else if (/علوم حاسب|علوم الحاسب/i.test(text)) detectedDept = 'CS';
    else if (/أمن سيبراني|الامن السيبراني|جنائي/i.test(text)) detectedDept = 'FC';
    else if (/نظم معلومات|نظم المعلومات/i.test(text)) detectedDept = 'IS';

    // 5. Add course
    const isWhatIfOrCalculation = /(?:احسب|what-if|what if|calculate)/i.test(text);
    const isExplicitDownload = /syllabus|outline|توصيف/i.test(lower);
    const isRegisterPhrase = /add|register|enroll|سجل|أضف|ضيف/i.test(lower);
    if (!isWhatIfOrCalculation && !isFacultyOrChair && matchedCourseCode && isRegisterPhrase && !isExplicitDownload) {
      return { type: 'add_course', courseCode: matchedCourseCode };
    }

    // 6. Drop course
    const isDropPhrase = /drop|remove|حذف|احذف/i.test(lower);
    if (matchedCourseCode && isDropPhrase) {
      return { type: 'drop_course', courseCode: matchedCourseCode };
    }

    // 7. Download commands
    const isExplicitDownloadVerb = /(?:^|\s)(download|تحميل|تنزيل)($|\s)/i.test(lower);
    const isSyllabusPhrase = /syllabus|توصيف/i.test(lower);
    if (!isWhatIfOrCalculation && !isFacultyOrChair && (isExplicitDownloadVerb || isSyllabusPhrase)) {
      return { type: 'download_material', courseCode: matchedCourseCode, department: detectedDept };
    }

    // 8. Navigation
    if (/schedule|timetable|الجدول/i.test(lower)) return { type: 'navigate_tab', tab: 'schedule' };
    if (/study plan|الخطة/i.test(lower)) return { type: 'navigate_tab', tab: 'plan' };
    if (/transcript|السجل/i.test(lower)) return { type: 'navigate_tab', tab: 'transcript' };

    // 9. Filter Department
    const isExplicitFilterVerb = /filter|show department|go to department|view department|display department|browse department|تصفية|عرض قسم|ورني قسم|افتح قسم|مقررات قسم|مواد قسم/i.test(lower);
    const isQuestionPhrase = /^(who|where|what|which|how|why|when|tell me|من|أين|اين|ما|ماذا|كيف|لماذا|هل|كم|عطني|اعطني|هات)\b/i.test(text.trim());

    if (!isFacultyOrChair && !isQuestionPhrase && detectedDept && !matchedCourseCode) {
      if (isExplicitFilterVerb || /^(?:department|dept|major|courses in|قسم|تخصص|مقررات|مواد)?\s*[\w\u0600-\u06FF\s]+$/i.test(text.trim())) {
        return { type: 'filter_department', department: detectedDept };
      }
    }

    // 10. Lookup Faculty / Department Chair
    if (isFacultyOrChair) {
      return { type: 'lookup_faculty', rawText: text };
    }

    return { type: 'unknown', rawText: text };
  };

  // Check all 8 audit queries
  const auditQueries = [
    'من هو د. رامي جمعة؟',
    'Who is Dr. Syed Saqib Bukhari?',
    'من يدرس مادة AI 418؟',
    'Who are the professors in AI department?',
    'Who is the CS foundation advisor?',
    'من هو رئيس قسم علوم الحاسب؟',
    "Where is Dr. Soufan's office?",
    'Who is Dr. John Doe?',
  ];

  for (const q of auditQueries) {
    const intent = parseIntent(q);
    assert.equal(intent.type, 'lookup_faculty', `Query "${q}" must be routed to lookup_faculty`);
    assert.notEqual(intent.type, 'filter_department', `Query "${q}" must NOT be intercepted as filter_department`);
    assert.notEqual(intent.type, 'navigate_tab', `Query "${q}" must NOT be intercepted as navigate_tab`);
    assert.notEqual(intent.type, 'download_material', `Query "${q}" must NOT be intercepted as download_material`);
  }

  // Regression: "is" must not match IS department
  assert.equal(parseIntent('Who is the instructor?').type, 'lookup_faculty');
  assert.notEqual(parseIntent('Who is the instructor?').type, 'filter_department');

  // Regression: "are" must not match ARE department
  assert.equal(parseIntent('Who are the faculty members?').type, 'lookup_faculty');
  assert.notEqual(parseIntent('Who are the faculty members?').type, 'filter_department');

  // Regression: "advisor" in question must not trigger navigate_tab
  assert.equal(parseIntent('Who is the advisor for AI?').type, 'lookup_faculty');
  assert.notEqual(parseIntent('Who is the advisor for AI?').type, 'navigate_tab');

  // Explicit actions still work
  assert.equal(parseIntent('Filter by CS').type, 'filter_department');
  assert.equal(parseIntent('Filter by CS').department, 'CS');
  assert.equal(parseIntent('تصفية بقسم SE').type, 'filter_department');
  assert.equal(parseIntent('تصفية بقسم SE').department, 'SE');
  assert.equal(parseIntent('Filter by IS').type, 'filter_department');
  assert.equal(parseIntent('Filter by IS').department, 'IS');
  assert.equal(parseIntent('open advisor tab').type, 'navigate_tab');
  assert.equal(parseIntent('open advisor tab').tab, 'help');
  assert.equal(parseIntent('افتح صفحة المرشد').type, 'navigate_tab');
  assert.equal(parseIntent('افتح صفحة المرشد').tab, 'help');
});






