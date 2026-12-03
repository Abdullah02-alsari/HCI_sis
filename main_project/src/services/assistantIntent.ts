/**
 * Recognizes academic *questions* before Ziyad's command shortcuts run.
 *
 * The command parser in voiceAgentEngine reacts to single keywords ("credits", "schedule",
 * "what is"), so a question such as "How many credits do I have left to graduate?" used to be
 * answered as "show my registered credits", and "Does AI 305 fit in my schedule?" just opened
 * the calendar. This module looks at the whole sentence, in English, Arabic (MSA and Saudi
 * dialect) and Arabizi, and names the question being asked. It has no dependencies, so it can be
 * unit-tested directly and reused by a future assistant front end.
 */

export type AcademicQuestionIntent =
  | 'out_of_scope'
  | 'course_comparison'
  | 'failed_course'
  | 'credit_limit'
  | 'schedule_fit'
  | 'term_offerings'
  | 'priority_courses'
  | 'graduation_progress';

export interface AcademicQuestion {
  intent: AcademicQuestionIntent;
  /** Course codes in the sentence, normalized ("AI 305"). */
  courseCodes: string[];
  /** Term the question is about, when it names one. */
  term?: 'fall' | 'spring' | 'summer';
  /** For term_offerings: whether the student asked about courses offered once a year or every term. */
  frequency?: 'single' | 'both';
}

const COURSE_CODE = /\b([A-Za-z]{2,4})\s*-?\s*(\d{3})\b/g;
const ARABIC_DIGITS: Record<string, string> = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };

export function extractCourseCodes(text: string): string[] {
  const normalized = text.replace(/[٠-٩]/g, d => ARABIC_DIGITS[d]);
  const codes: string[] = [];
  for (const match of normalized.matchAll(COURSE_CODE)) {
    const subject = match[1].toUpperCase();
    // Ordinary words that can sit before a number ("in 2026", "take 18") are not subjects.
    if (/^(IN|ON|AT|OF|BY|TO|FOR|THE|AND|OR|IS|ARE|TAKE|THAN|ABOUT|GET|GOT|HAVE|WITH|FROM|MAX|ONLY)$/.test(subject)) continue;
    const code = `${subject} ${match[2]}`;
    if (!codes.includes(code)) codes.push(code);
  }
  return codes;
}

function detectTerm(text: string): AcademicQuestion['term'] {
  if (/\b(fall|autumn)\b|الخريف|الفصل الأول|الترم الأول/i.test(text)) return 'fall';
  if (/\bspring\b|الربيع|الفصل الثاني|الترم الثاني/i.test(text)) return 'spring';
  if (/\bsummer\b|الصيف|الصيفي/i.test(text)) return 'summer';
  return undefined;
}

// Topics Ziyad does not handle. Checked only when the sentence has no academic signal at all.
const OUT_OF_SCOPE_EN = /\b(weather|temperature|rain|forecast|news|headlines|football|soccer|match|score|sports?|movie|film|netflix|series|song|music|lyrics|joke|funny|recipe|cook|cooking|restaurant|pizza|burger|coffee|cafeteria|canteen|lunch|dinner|breakfast|parking|park my car|traffic|uber|taxi|stock|stocks|bitcoin|crypto|politics|election|president|game|gaming|playstation|xbox|horoscope|dating|girlfriend|boyfriend)\b/i;
const OUT_OF_SCOPE_AR = /(الطقس|الجو اليوم|درجة الحرارة|مطر|أخبار|اخبار|مباراة|مباراه|كورة|كوره|الدوري|فيلم|افلام|أفلام|مسلسل|أغنية|اغنية|اغاني|أغاني|نكتة|نكته|طبخ|وصفة|مطعم|كافتيريا|كافيتريا|قهوة|غداء|عشاء|فطور|مواقف|موقف سيارات|زحمة|أسهم|اسهم|بيتكوين|عملات رقمية|سياسة|انتخابات|العاب|ألعاب|بلايستيشن|الأبراج|الابراج)/;

// Words that mean the sentence is about study, so it is never out of scope.
const ACADEMIC_SIGNAL = /\b(course|courses|class|classes|credit|credits|gpa|grade|grades|semester|term|register|registration|enroll|drop|add|schedule|section|crn|prereq\w*|plan|degree|graduat\w*|major|transcript|professor|instructor|doctor|dr|advisor|exam|syllabus|override|petition|level|elective|lab|lecture|tutorial|study|studying)\b|مادة|مواد|مقرر|ساعات|ساعة|معدل|درجة|درجات|فصل|ترم|تسجيل|سجل|نزل|حذف|جدول|شعبة|شعب|متطلب|خطة|تخرج|تخصص|دكتور|أستاذ|استاذ|مرشد|اختبار|توصيف|استثناء|مستوى|اختياري|معمل|محاضرة|دراسة|الجامعة/i;

const FAILED_COURSE = /\b(i\s+)?(failed|fail|flunked|got an? f|got f|f in|didn't pass|did not pass|retake|repeat(?:ing)? (?:the )?course)\b|رسبت|راسب|شلت|ما نجحت|مانجحت|لم أنجح|لم انجح|جبت f|جبت اف|أعيد المادة|اعيد المادة|إعادة المادة|اعادة المادة/i;

const CREDIT_LIMIT = /\b(more than \d+ credits?|over \d+ credits?|(?:is|are|take|register|do) \d{2} credits?(?: allowed| possible| ok)?|most (?:credits?|hours|credit hours) (?:i|you) can|\d{2} credits? (?:allowed|possible)|credit cap|max(?:imum)? (?:credits?|load|hours)|credit (?:limit|cap)|overload|how many (?:credits?|hours) can i (?:take|register|enroll)|extra credits?|exceed (?:the )?(?:credit|limit))\b|أكثر من \d+ ساع|اكثر من \d+ ساع|الحد الأقصى|الحد الاعلى|الحد الأعلى|كم ساعة أقدر|كم ساعه اقدر|كم ساعة اقدر|كم ساعة يمكنني|(?:اسجل|أسجل|انزل|أنزل|آخذ|اخذ) \d{2} ساع|عبء إضافي|عبء اضافي|زيادة الساعات|زياده الساعات/i;

const SCHEDULE_FIT = /\b(fits? (?:in|into|with)? ?(?:my )?(?:current )?(?:schedule|timetable|classes|courses)|fit my schedule|does it fit|will it fit|work (?:with|around) my (?:schedule|timetable|classes)|clash(?:es)?|conflicts? with|any conflicts?|time conflict|overlap(?:s)? with|compatible with my schedule)\b|تناسب جدولي|يناسب جدولي|تناسبني|تتعارض|يتعارض|في تعارض|فيه تعارض|تعارض مع|توقيتها مناسب|وقتها يناسب|أقدر أنزلها مع|اقدر انزلها مع/i;

const TERM_OFFERINGS = /\b(offered|offering|offerings|available in (?:the )?(?:fall|spring|summer)|only (?:in )?(?:the )?(?:fall|spring)|(?:fall|spring)[- ]only|once a year|every (?:semester|term)|both (?:semesters|terms)|each (?:semester|term)|annual(?:ly)?|which (?:semester|term)|when is .* offered|run (?:in|during) (?:the )?(?:fall|spring|summer)|taught in (?:the )?(?:fall|spring|summer)|(?:a |an )?(?:fall|spring|summer)[- ](?:course|class|subject))\b|تطرح|تُطرح|تنطرح|ينطرح|يطرح|مطروحة|طرح المقرر|في الخريف فقط|في الربيع فقط|مرة في السنة|مره في السنه|سنوي|كل فصل|كل ترم|الفصلين|الترمين|أي فصل|اي فصل|أي ترم|اي ترم/i;

const COMPARISON = /\b(or|vs\.?|versus|between|compare|comparison|better|which (?:one|course)|first)\b|أو|او|ولا|بين|أفضل|افضل|محتار|مقارنة|قارن/i;

/** A sentence phrased as a question (so "should I take X or Y" is not a registration command). */
export function isQuestionForm(text: string): boolean {
  return /[?؟]\s*$/.test(text.trim())
    || /^(should|shall|is|are|does|do|did|will|would|can|could|which|what|when|how|why|هل|وش|ايش|إيش|شو|متى|كيف|ليش|لماذا|أيهما|ايهما)\b/i.test(text.trim());
}

const PRIORITY = /\b(priority|prioritize|critical|must[- ]take|must i take|urgent|bottlenecks?|delaying me|holding me back|most important courses|which courses (?:should i|do i need to) take first|(?:register|take) first|avoid (?:a )?delays?|fall behind|delay(?:ing)? my graduation)\b|أولوية|اولوية|الأولوية|حرجة|الحرجة|ضرورية|لازم آخذ|لازم اخذ|لازم أسجل|لازم اسجل|مأخرتني|معطلتني|عنق الزجاجة|أهم المواد|اهم المواد/i;

const GRADUATION = /\b(credits? (?:left|remaining)|remaining credits?|left to graduate|(?:what'?s|what is|how much is) left (?:in|of|for) my (?:degree|plan|major)|left in my (?:degree|plan)|until (?:i )?graduat\w*|to graduate|graduat\w*|how (?:close|far) am i|(?:more )?credits? do i (?:still )?need|when (?:will|do|can) i (?:finish|be done|complete)|(?:what )?percent(?:age)? of my (?:degree|plan)|my degree (?:is )?(?:done|complete)|degree (?:progress|audit)|audit|semesters? left|terms? left|how many semesters|finish my degree|complete my degree|progress)\b|التخرج|تخرج|أتخرج|اتخرج|كم باقي|باقي لي|باقية لي|باقيه لي|ساعة باقية|ساعات باقية|المتبقية|المتبقي|متبقية|كم ترم|فصول باقية|تدقيق الخطة|شيك الخطة|انجازي|إنجازي|kam baqi|takharoj/i;

/**
 * Names the academic question in `text`, or returns null when the sentence is not one of the
 * question types handled here (commands, greetings and other questions keep their existing routes).
 */
export function classifyAcademicQuestion(text: string): AcademicQuestion | null {
  const raw = text.trim();
  if (!raw) return null;
  const courseCodes = extractCourseCodes(raw);
  const term = detectTerm(raw);
  const hasAcademicSignal = courseCodes.length > 0 || ACADEMIC_SIGNAL.test(raw);

  if (!hasAcademicSignal && (OUT_OF_SCOPE_EN.test(raw) || OUT_OF_SCOPE_AR.test(raw))) {
    return { intent: 'out_of_scope', courseCodes };
  }
  if (courseCodes.length >= 2 && COMPARISON.test(raw) && !SCHEDULE_FIT.test(raw)) {
    return { intent: 'course_comparison', courseCodes };
  }
  if (FAILED_COURSE.test(raw) && (courseCodes.length > 0 || /\b(course|class|subject)\b|مادة|مقرر/i.test(raw))) {
    return { intent: 'failed_course', courseCodes };
  }
  if (CREDIT_LIMIT.test(raw)) return { intent: 'credit_limit', courseCodes };
  if (SCHEDULE_FIT.test(raw)) return { intent: 'schedule_fit', courseCodes };
  if (TERM_OFFERINGS.test(raw) || (term && /\b(only|courses|which)\b|مواد|مقررات|فقط/i.test(raw) && !PRIORITY.test(raw))) {
    const frequency = /\b(both|every|each)\b|كل فصل|كل ترم|الفصلين|الترمين/i.test(raw)
      ? 'both'
      : /\b(only|once a year|annual(?:ly)?)\b|فقط|مرة في السنة|مره في السنه|سنوي/i.test(raw) ? 'single' : undefined;
    return { intent: 'term_offerings', courseCodes, term, frequency };
  }
  if (PRIORITY.test(raw)) return { intent: 'priority_courses', courseCodes, term };
  if (GRADUATION.test(raw) && !/\bgpa\b|معدل/i.test(raw)) return { intent: 'graduation_progress', courseCodes };
  return null;
}
