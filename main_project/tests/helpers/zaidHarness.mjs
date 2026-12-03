/**
 * Runs the real Zaid code (voiceAgentEngine -> cognitiveAgent) in Node, through Vite's SSR loader
 * so Vite-only features (import.meta.glob course data) work exactly as in the app.
 *
 * Use createZaidSession() to get a `say(text)` function bound to a mock app context with a real
 * student transcript, schedule and the app's own registration checks.
 */
import { createServer } from 'vite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function installBrowserGlobals() {
  const store = new Map();
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    clear: () => store.clear(),
  };
  globalThis.window = globalThis.window || {
    speechSynthesis: { cancel() {}, speak() {}, getVoices: () => [], paused: false, resume() {} },
    localStorage: globalThis.localStorage,
    open() {},
  };
  globalThis.document = globalThis.document || {
    createElement: () => ({ href: '', download: '', click() {}, target: '', style: {} }),
    body: { appendChild() {}, removeChild() {} },
  };
  globalThis.requestAnimationFrame = globalThis.requestAnimationFrame || ((cb) => setTimeout(() => cb(Date.now()), 1000 * 60 * 60).unref());
  globalThis.cancelAnimationFrame = globalThis.cancelAnimationFrame || ((t) => clearTimeout(t));
  if (!globalThis.URL.createObjectURL) {
    globalThis.URL.createObjectURL = () => 'blob:mock';
    globalThis.URL.revokeObjectURL = () => {};
  }
  // The language-model gateway is not configured in tests: deterministic mode.
  globalThis.fetch = async () => new Response(JSON.stringify({ success: false, code: 'NO_API_KEY' }), {
    status: 200, headers: { 'Content-Type': 'application/json' },
  });
}

let loaded;
export async function loadZaid() {
  if (loaded) return loaded;
  installBrowserGlobals();
  const server = await createServer({
    configFile: false,
    root,
    logLevel: 'error',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  const load = (p) => server.ssrLoadModule(p);
  loaded = {
    server,
    engine: (await load('/src/services/voiceAgentEngine.ts')).voiceAgentEngine,
    cognitive: (await load('/src/services/cognitiveAgent.ts')).cognitiveAgent,
    tools: (await load('/src/services/agentToolManager.ts')).agentToolManager,
    transcripts: (await load('/src/services/transcriptService.ts')).transcriptService,
    courses: await load('/src/data/coursesData.ts'),
    plans: await load('/src/data/studyPlansData.ts'),
    conflicts: await load('/src/utils/conflictDetector.ts'),
    credit: await load('/src/utils/creditPolicy.ts'),
    prereqs: await load('/src/utils/prerequisites.ts'),
    load,
  };
  return loaded;
}

export async function closeZaid() {
  if (loaded) await loaded.server.close();
  loaded = undefined;
}

/** A conversation with Zaid as one signed-in student. */
export async function createZaidSession({ id = '441019283', name = 'Sarah Al-Harbi', department = 'AI', language = 'en' } = {}) {
  const z = await loadZaid();
  z.cognitive.resetMemory(department);
  z.tools.setPendingMutation(null);
  const transcript = z.transcripts.getStudentTranscript(id, department, name);
  const state = { enrolled: [], language, tab: 'schedule', dept: department, toasts: [], opened: [] };
  const allCourses = z.courses.getAllCourses();

  const context = {
    currentUser: { id, name, department },
    transcript,
    get enrolledSections() { return state.enrolled; },
    get totalCredits() { return z.conflicts.calculateTotalCredits(state.enrolled); },
    get maxCredits() { return z.credit.creditPolicy(transcript).maxCredits ?? 18; },
    get language() { return state.language; },
    darkTheme: false,
    get activeTab() { return state.tab; },
    get activeDept() { return state.dept; },
    setActiveTab: (tab) => { state.tab = tab; },
    setActiveDept: (dept) => { state.dept = dept; },
    setLanguage: (lang) => { state.language = lang; },
    setDarkTheme: () => {},
    setIsTranscriptModalOpen: (open) => open && state.opened.push('transcript'),
    setIsConfirmModalOpen: (open) => open && state.opened.push('confirm'),
    setIsAiAdvisorOpen: (open) => open && state.opened.push('insights'),
    onOpenOverrideModal: (code) => state.opened.push(`override:${code}`),
    onSelectSection: (section, course) => {
      // Same order of checks as App.getSectionIssue.
      if (z.prereqs.isCourseCompleted(course.courseCode, transcript)) return 'Course already completed';
      const pre = z.prereqs.checkCoursePrerequisites(course.courseCode, transcript);
      if (!pre.isMet) return 'Missing prerequisites: ' + pre.missingCodes.join(', ');
      const conflict = z.conflicts.checkCoupledSectionConflict(section, course, state.enrolled);
      if (conflict.hasConflict) return conflict.conflictReason;
      const add = (s) => ({ ...s, courseCode: course.courseCode, courseName: course.courseName, credits: course.credits, department: course.department });
      state.enrolled.push(add(section));
      const paired = z.conflicts.getPairedSection(section, course);
      if (paired) state.enrolled.push(add(paired));
      return null;
    },
    onDropSection: (crn) => { state.enrolled = state.enrolled.filter((s) => s.crn !== crn); },
    onClearSchedule: () => { state.enrolled = []; },
    onSetSearchQuery: () => {},
    showToast: (text, type) => state.toasts.push({ text, type }),
  };

  const say = async (text) => {
    const result = await z.engine.executeCommand(text, context);
    const reply = /[؀-ۿ]/.test(text) || state.language === 'ar' && !/^[\x00-\x7F]*$/.test(text)
      ? result.messageAr : result.messageEn;
    return { ...result, reply: reply ?? result.messageEn ?? '' };
  };

  const plan = z.plans.studyPlans.find((p) => p.id === z.plans.getDefaultPlanId(department));
  return { say, state, transcript, context, plan, z, allCourses };
}
