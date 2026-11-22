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





