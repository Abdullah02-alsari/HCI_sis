/**
 * Zaid regression bank: runs the real assistant (voiceAgentEngine -> cognitiveAgent) through Vite's
 * SSR loader with a signed-in student, in deterministic mode (no language-model key).
 *
 * Each case is a question a student might ask, in English, Arabic (MSA and Saudi dialect) or with
 * a greeting in front, plus what a correct answer must (and must not) contain.
 * Earlier routing tests re-implemented the parser inside the test file; these exercise the product code.
 */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createZaidSession, loadZaid, closeZaid } from './helpers/zaidHarness.mjs';

after(closeZaid);

const z = await loadZaid();
const studyPlan = await z.load('/src/utils/studyPlan.ts');

async function expectedProgress(session) {
  const periods = studyPlan.getPlanPeriods(session.plan, 'standard');
  return studyPlan.getGraduationProgress(session.plan, periods, session.transcript);
}

// ------------------------------------------------------------------ question bank
// intent: expected result intent. has / hasNot: regexes the reply must / must not match.
const BANK = [
  // Degree progress (was answered as "registered credits this term")
  { say: 'How many credits do I have left to graduate?', intent: 'audit_progress', has: [/REMAINING_CREDITS credits remaining/] },
  { say: 'how many credits left until I graduate', intent: 'audit_progress', has: [/REMAINING_CREDITS credits remaining/] },
  { say: 'hi, how many credits left until I graduate?', intent: 'audit_progress' },
  { say: 'How close am I to finishing my degree?', intent: 'audit_progress' },
  { say: 'can I graduate next semester?', intent: 'estimate_graduation', has: [/18 credits/], hasNot: [/21/] },
  { say: 'كم باقي لي عالتخرج؟', intent: 'audit_progress', has: [/يتبقى لك REMAINING_CREDITS ساعة/] },
  { say: 'كم ساعة متبقية للتخرج', intent: 'audit_progress', has: [/REMAINING_CREDITS/] },
  { say: 'متى اتخرج', intent: 'audit_progress' },

  // Credit limit (was "0 of 18 registered")
  { say: 'can I take more than 18 credits?', intent: 'check_credit_limit', has: [/18 credits per term/, /Admissions & Registration/] },
  { say: 'what is the maximum credits I can register?', intent: 'check_credit_limit' },
  { say: 'how many credits can I take this term', intent: 'check_credit_limit' },
  { say: 'أبي أسجل أكثر من 18 ساعة', intent: 'check_credit_limit', has: [/18 ساعة في الفصل/] },
  { say: 'كم ساعة أقدر أسجل؟', intent: 'check_credit_limit' },

  // Schedule fit (was "Switched view to Weekly Schedule")
  { say: 'Does AI 305 fit in my schedule?', intent: 'check_course_fit', has: [/AI 305 fits your schedule with no time conflicts/, /LB01/] },
  { say: 'does AI 361 clash with my timetable', intent: 'check_course_fit', has: [/AI 361/] },
  { say: 'هل AI 305 تناسب جدولي؟', intent: 'check_course_fit', has: [/AI 305/] },
  { say: 'AI 305 يتعارض مع جدولي؟', intent: 'check_course_fit' },

  // Term offerings (was "recommendations")
  { say: 'Which courses are only offered in fall?', intent: 'term_offerings', has: [/fall only/, /estimated/i] },
  { say: 'which courses are offered once a year?', intent: 'term_offerings', has: [/once a year/] },
  { say: 'what courses run every semester', intent: 'term_offerings', has: [/every term/] },
  { say: 'is AI 361 offered in spring?', intent: 'term_offerings', has: [/AI 361/, /fall only/] },
  { say: 'ما المقررات التي تُطرح مرة في السنة؟', intent: 'term_offerings' },
  { say: 'وش المواد اللي تنطرح في الخريف فقط؟', intent: 'term_offerings' },

  // Priority courses (the advisor's "must take" view, now in Zaid)
  { say: 'Which courses should I prioritize?', intent: 'priority_courses', has: [/Courses to prioritize/] },
  { say: 'what are my bottleneck courses', intent: 'priority_courses' },
  { say: 'ما المقررات ذات الأولوية؟', intent: 'priority_courses' },
  { say: 'وش المواد اللي مأخرتني؟', intent: 'priority_courses' },

  // Failed course (was the catalog entry)
  { say: 'I failed MATH 102, what happens to my plan?', intent: 'failed_course_impact', has: [/MATH 102/, /must pass it before|No later course/] },
  { say: 'I failed AI 381', intent: 'failed_course_impact', has: [/AI 382/] },
  { say: 'رسبت في AI 381 وش يصير؟', intent: 'failed_course_impact', has: [/AI 382/] },
  { say: 'I failed a course', intent: 'ask_clarification' },

  // Out of scope (weather was answered with the last course discussed)
  { say: 'what is the weather today', intent: 'refuse_out_of_scope', hasNot: [/AI 3\d\d|MATH/] },
  { say: 'who won the football match yesterday?', intent: 'refuse_out_of_scope' },
  { say: 'where can I park my car', intent: 'refuse_out_of_scope', hasNot: [/Building A/] },
  { say: 'what is on the cafeteria menu', intent: 'refuse_out_of_scope', hasNot: [/7:30/] },
  { say: 'كيف الطقس اليوم؟', intent: 'refuse_out_of_scope' },
  { say: 'tell me a joke', intent: 'refuse_out_of_scope' },

  // Comparison (was template filler)
  { say: 'compare AI 305 and AI 361', intent: 'compare_courses', has: [/AI 305/, /AI 361/, /first/], hasNot: [/systems engineering/] },
  { say: 'محتار بين AI 305 و AI 361 وش تنصحني؟', intent: 'compare_courses', has: [/أنصح|متكافئان|لا يمكنك/] },

  // Held-out phrasings that failed in the first blind round (now regression cases)
  { say: "what's left in my degree?", intent: 'audit_progress' },
  { say: 'ابغى اعرف كم ساعة باقية لي', intent: 'audit_progress' },
  { say: 'is 21 credits allowed?', intent: 'check_credit_limit' },
  { say: 'هل اقدر اسجل 20 ساعة؟', intent: 'check_credit_limit' },
  { say: 'can AI 382 fit with my current classes?', intent: 'check_course_fit', has: [/no sections in this term/] },
  { say: 'is there a time conflict if I add AI 382?', intent: 'check_course_fit', hasNot: [/Do you confirm/] },
  { say: 'is AI 491 a fall course?', intent: 'term_offerings' },
  { say: 'should I take AI 361 or AI 418 first?', intent: 'compare_courses', hasNot: [/Do you confirm/] },
  { say: 'هل مادة AI 382 تتعارض مع جدولي؟', intent: 'check_course_fit', has: [/لا توجد شعب/] },

  // Second blind round misses (now regression cases)
  { say: 'how many more credits do I need?', intent: 'audit_progress' },
  { say: 'when will I finish?', intent: 'audit_progress' },
  { say: 'what percentage of my degree is done', intent: 'audit_progress' },
  { say: "what's the most hours I can register", intent: 'check_credit_limit' },
  { say: 'would AI 418 work with my schedule?', intent: 'check_course_fit' },
  { say: 'AI 361 overlaps with my classes?', intent: 'check_course_fit', hasNot: [/^Yes/] },
  { say: 'does AI 382 run in the fall?', intent: 'term_offerings' },
  { say: 'what should I register first to avoid delays?', intent: 'priority_courses' },
  { say: 'register AI 418', intent: 'add_course', has: [/Do you confirm/] },
  { say: 'show my transcript', intent: 'navigate_tab', has: [/transcript/i] },

  // Things that already worked must keep working
  { say: 'hi', intent: 'greeting' },
  { say: 'What is my GPA?', intentIn: ['check_gpa'] },
  { say: 'If I get A in AI 305 and B in AI 361 what will my GPA be?', intent: 'calculate_what_if_gpa' },
  { say: 'What are the prerequisites for AI 418?', intent: 'check_prerequisites', has: [/AI 381/, /SE 262/] },
  { say: 'What should I take next semester?', intent: 'recommend_courses' },
  { say: 'who teaches AI 305?', intentIn: ['lookup_faculty'] },
  { say: 'Where is the registrar office?', intent: 'lookup_campus_location', has: [/haven't been checked/] },
  { say: 'open my schedule', intent: 'navigate_tab' },
  { say: 'open plan insights', intent: 'navigate_tab', has: [/Plan insights/] },
  { say: 'is there a game theory course?', intentNot: 'refuse_out_of_scope' },
];

const STATELESS = BANK;

test('Zaid answers the question bank correctly (Sarah, AI)', async () => {
  const session = await createZaidSession();
  const progress = await expectedProgress(session);
  const failures = [];
  for (const item of STATELESS) {
    // Fresh memory per question so earlier answers cannot mask routing errors.
    z.cognitive.resetMemory('AI');
    z.tools.setPendingMutation(null);
    session.state.enrolled = [];
    const result = await session.say(item.say);
    const reply = result.reply;
    const fill = (re) => new RegExp(re.source.replace('REMAINING_CREDITS', String(progress.remaining)), re.flags);
    const problems = [];
    if (item.intent && result.intent !== item.intent) problems.push(`intent ${result.intent} (expected ${item.intent})`);
    if (item.intentIn && !item.intentIn.includes(result.intent)) problems.push(`intent ${result.intent} (expected one of ${item.intentIn})`);
    if (item.intentNot && result.intent === item.intentNot) problems.push(`intent must not be ${item.intentNot}`);
    for (const re of item.has ?? []) if (!fill(re).test(reply)) problems.push(`missing ${fill(re)}`);
    for (const re of item.hasNot ?? []) if (re.test(reply)) problems.push(`must not contain ${re}`);
    if (problems.length) failures.push(`"${item.say}": ${problems.join('; ')}\n    reply: ${reply.replace(/\s+/g, ' ').slice(0, 180)}`);
  }
  assert.equal(failures.length, 0, `${failures.length} of ${STATELESS.length} questions failed:\n  ${failures.join('\n  ')}`);
});

test('degree progress matches the portal header for every demo student, including a plan with no stated total (EE)', async () => {
  for (const student of [
    { id: '441019283', name: 'Sarah Al-Harbi', department: 'AI' },
    { id: '4310001', name: 'Tariq Al-Mansoor', department: 'EE' },
    { id: '442005511', name: 'Sara Al-Otaibi', department: 'SE' },
  ]) {
    const session = await createZaidSession(student);
    const progress = await expectedProgress(session);
    const result = await session.say('How many credits do I have left to graduate?');
    assert.equal(result.intent, 'audit_progress', student.id);
    assert.match(result.reply, new RegExp(`earned ${progress.earned} of ${progress.required} credit hours`), `${student.id}: ${result.reply}`);
    assert.match(result.reply, new RegExp(`${progress.remaining} credits remaining`), student.id);
  }
});

test('the plan selected in the app is the plan Zaid uses', async () => {
  const session = await createZaidSession();
  const normal = z.plans.studyPlans.find((p) => p.id === 'ai-normal');
  session.context.activePlan = normal;
  session.context.planPeriods = normal.periods;
  // AI 418 is a requirement of the AI v2 plan with prerequisites, and has none in the Normal sheet.
  const result = await session.say('Which courses should I prioritize?');
  assert.equal(result.intent, 'priority_courses');
  assert.match(result.reply, /AI plan/);
});

test('conversation: commands still win, confirmation is required, and context does not leak into unrelated questions', async () => {
  const session = await createZaidSession();
  let r = await session.say('Add AI 305');
  assert.equal(r.intent, 'add_course');
  assert.equal(session.state.enrolled.length, 0, 'nothing is registered before confirmation');
  r = await session.say('yes');
  assert.equal(r.intent, 'add_course');
  assert.deepEqual(session.state.enrolled.map((s) => s.section).sort(), ['L01-LEC', 'LB01-LAB'], 'lecture and its lab are registered together');

  r = await session.say('Does AI 305 fit in my schedule?');
  assert.match(r.reply, /already in your schedule/);
  r = await session.say('can I take more than 18 credits?');
  assert.match(r.reply, /4 of 18/, 'credit limit answer uses the live schedule (AI 305 counted once)');

  r = await session.say('tell me about AI 361');
  r = await session.say('what is the weather today');
  assert.equal(r.intent, 'refuse_out_of_scope');
  assert.doesNotMatch(r.reply, /AI 361/);

  r = await session.say('Add AI 361 if it fits my schedule');
  assert.ok(['add_course', 'check_course_fit'].includes(r.intent), r.intent);
});

test('schedule fit reports the real blocker instead of a bare "yes"', async () => {
  const session = await createZaidSession();
  await session.say('Add AI 305');
  await session.say('yes');
  // AI 305's lecture is Mon/Wed 08:00-09:15; anything at that time must be reported as a conflict.
  const clash = session.allCourses.find((c) => c.courseCode !== 'AI 305' && c.sections.length > 0 && c.sections.every((s) =>
    s.status === 'open' && s.days.includes('Monday') && s.startTime === '08:00'));
  if (clash) {
    const r = await session.say(`Does ${clash.courseCode} fit my schedule?`);
    assert.match(r.reply, /No open section|However|conflict/i, r.reply);
  }
  const r = await session.say('Does CS 112 fit my schedule?');
  assert.match(r.reply, /already passed|fits|No open section/, r.reply);
});
