import { useState, useMemo, useCallback, useEffect } from 'react';
import type { Course, CourseSection, EnrolledSection, ConflictResult, CalendarPreviewState } from './types/course';
import type { StudentUser } from './types/auth';
import { getAllCourses, offeringSnapshot, offeringTerm, catalogIssues } from './data/coursesData';
import {
  checkSectionConflict,
  getPairedSection,
} from './utils/conflictDetector';
import { authService } from './services/authService';
import { scheduleService } from './services/scheduleService';
import { loadPlanSelection, savePlanSelection, type PlanSelection } from './services/planPreference';
import { CourseCatalog } from './components/CourseCatalog';
import { SisCalendarView } from './components/SisCalendarView';
import { RegistrationConfirmModal } from './components/RegistrationConfirmModal';
import { LoginModal } from './components/LoginModal';
import { LoginPage } from './components/LoginPage';
import type { Transcript } from './types/transcript';
import { isUsableTranscript } from './utils/transcript';
import { studyPlans, getDefaultPlanId } from './data/studyPlansData';
import { TERM_LABELS } from './utils/majorTerm';
import { creditPolicy } from './utils/creditPolicy';
import { selectCanonicalSection, validateSchedule } from './services/registrationService';
import { resolveStudyPlanIdentities } from './utils/studyPlan';
import {
  GraduationCap,
  AlertCircle,
  CheckCircle,
  CheckCircle2,
  LogOut,
  Users,
} from 'lucide-react';


export function App() {
  const [currentUser, setCurrentUser] = useState<StudentUser | null>(() => {
    const user = authService.getCurrentUser();
    if (!user || user.profileMode === 'demo') return user;
    try {
      const imported = JSON.parse(localStorage.getItem('upm_transcripts') ?? '{}')?.[user.id];
      return isUsableTranscript(imported) && imported.parserVersion === 2 ? user : null;
    } catch { return null; }
  });
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [activeDept, setActiveDept] = useState<string>('');
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [transcripts, setTranscripts] = useState<Record<string, Transcript>>(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem('upm_transcripts') ?? '{}');
      return stored && typeof stored === 'object' && !Array.isArray(stored)
        ? Object.fromEntries(Object.entries(stored).filter(([id, value]) => /^\d{7,10}$/.test(id) && isUsableTranscript(value) && value.parserVersion === 2)) : {};
    } catch { return {}; }
  });
  const [academicSelection, setAcademicSelection] = useState(() => loadPlanSelection(currentUser, studyPlans, getDefaultPlanId(currentUser?.department ?? 'AI')));
  const [planId, setPlanId] = useState(academicSelection.id);
  const [planRoute, setPlanRoute] = useState(academicSelection.route);
  const transcript = currentUser ? transcripts[currentUser.id] ?? null : null;
  const resolvedPlans = resolveStudyPlanIdentities(studyPlans, getAllCourses());
  const selectedPlan = resolvedPlans.find(plan => plan.id === academicSelection.id && plan.majorCode === currentUser?.department);
  const academicRoute = academicSelection.route;
  const updateAcademicSelection = (value: PlanSelection) => {
    setAcademicSelection(value);
    if (currentUser && !savePlanSelection(currentUser, value)) showToast('Unable to save your plan version and route. These choices will not survive a reload.', 'error');
  };
  const selectPlan = (id: string) => {
    const next = resolvedPlans.find(plan => plan.id === id);
    const previous = resolvedPlans.find(plan => plan.id === planId);
    if (next?.majorCode === currentUser?.department) {
      if (previous?.majorCode !== currentUser?.department) {
        setPlanId(academicSelection.id);
        setPlanRoute(academicSelection.route);
        return;
      }
      updateAcademicSelection({ id, route: 'standard' });
    }
    setPlanId(id);
    setPlanRoute('standard');
  };
  const selectRoute = (route: 'standard' | 'coop') => {
    setPlanRoute(route);
    if (planId === academicSelection.id) updateAcademicSelection({ id: planId, route });
  };
  const policy = creditPolicy(transcript);
  const MAX_CREDITS = policy.maxCredits ?? 0;
  const [loadIssues, setLoadIssues] = useState<string[]>([]);
  const [browsingMode, setBrowsingMode] = useState<'plan' | 'catalog'>('plan');
  const updateTranscript = (value: Transcript | null, id = currentUser?.id) => {
    if (!id) return;
    const updated = { ...transcripts };
    if (value) updated[id] = value; else delete updated[id];
    try { localStorage.setItem('upm_transcripts', JSON.stringify(updated)); }
    catch { showToast('Transcript could not be saved. Your current upload will be available only until reload.', 'error'); }
    setTranscripts(updated);
  };

  // All courses loaded from centralized data layer for catalog
  const courses = useMemo(() => {
    return getAllCourses();
  }, []);

  const [enrolledSections, setEnrolledSections] = useState<EnrolledSection[]>([]);

  // Ghost preview state when hovering over sections in the catalog (supports paired preview)
  const [preview, setPreview] = useState<CalendarPreviewState | null>(null);

  // Show transient toast
  const showToast = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  // Hydrate student schedule from local persistence when currentUser loads or changes
  useEffect(() => {
    let isCancelled = false;

    if (!currentUser) {
      Promise.resolve().then(() => {
        if (!isCancelled) setEnrolledSections([]);
      });
      return () => {
        isCancelled = true;
      };
    }

    scheduleService.getStudentSchedule(currentUser.id, '2026-Fall', currentUser.profileMode === 'demo').then((crnList) => {
      if (isCancelled) return;
      const rehydrated = scheduleService.rehydrateSectionsFromCrns(crnList, courses);
      setEnrolledSections(rehydrated);
      setLoadIssues(crnList.filter(crn => !rehydrated.some(section => section.crn === crn)).map(crn => `Saved class ${crn} is not in the verified semester catalog. Clear the old schedule before continuing.`));
    });

    return () => {
      isCancelled = true;
    };
  }, [currentUser, courses]);

  const handleLoginSuccess = (user: StudentUser, uploaded?: Transcript) => {
    if (uploaded) updateTranscript(uploaded, user.id);
    const selection = loadPlanSelection(user, studyPlans, getDefaultPlanId(user.department));
    setPlanId(selection.id);
    setPlanRoute(selection.route);
    setAcademicSelection(selection);
    setCurrentUser(user);
    setEnrolledSections([]);
    setPreview(null);
    showToast(`Opened planning profile for ${user.name} (${user.id})`, 'success');
  };

  const handleLogout = async () => {
    await authService.logout();
    setCurrentUser(null);
    setEnrolledSections([]);
    setPreview(null);
    showToast('Planning profile closed', 'info');
  };

  const registrationContext = { courses, transcript, plan: selectedPlan, route: academicRoute, studentId: currentUser?.id, majorCode: currentUser?.department };
  const validation = validateSchedule(enrolledSections.map(section => section.crn), registrationContext);
  const totalCredits = validation.credits;
  const scheduleIssues = [...catalogIssues, ...loadIssues, ...validation.issues];
  const saveCurrentSchedule = async () => {
    if (!currentUser) throw new Error('Open your planning profile first.');
    const checked = validateSchedule(enrolledSections.map(section => section.crn), registrationContext);
    const issues = [...catalogIssues, ...loadIssues, ...checked.issues];
    if (!checked.sections.length || issues.length) throw new Error(issues[0] ?? 'Add courses before saving.');
    try { await scheduleService.saveStudentSchedule(currentUser.id, '2026-Fall', checked.sections.map(section => section.crn), currentUser.profileMode === 'demo'); }
    catch { throw new Error('Unable to save your schedule in this browser. Allow browser storage and try again.'); }
  };

  // Handle Hover Section (HCI Ghost Preview & Real-time Conflict Computation with paired support)
  const handleHoverSection = useCallback(
    (section: CourseSection, course: Course) => {
      const primaryConflict = checkSectionConflict(section, enrolledSections);
      const paired = getPairedSection(section, course);
      let pairedInfo: { section: CourseSection; conflict: ConflictResult } | undefined = undefined;

      if (paired) {
        const pairedConflict = checkSectionConflict(paired, enrolledSections);
        pairedInfo = {
          section: paired,
          conflict: pairedConflict,
        };
      }

      setPreview({
        section,
        course,
        conflict: primaryConflict,
        paired: pairedInfo,
      });
    },
    [enrolledSections, setPreview]
  );

  const handleLeaveSection = useCallback(() => {
    setPreview(null);
  }, [setPreview]);

  // Handle Enroll / Select Section (Simultaneous paired registration & paired conflict prevention)
  const handleSelectSection = (section: CourseSection, course: Course) => {
    if (catalogIssues.length || loadIssues.length) { showToast([...catalogIssues, ...loadIssues][0], 'error'); return; }
    const result = selectCanonicalSection(enrolledSections.map(item => item.crn), course.courseCode, section.crn, registrationContext);
    if (result.issues.length) { showToast(result.issues[0], 'error'); return; }
    setEnrolledSections(result.sections);
    if (currentUser) scheduleService.saveStudentSchedule(currentUser.id, '2026-Fall', result.sections.map(item => item.crn), currentUser.profileMode === 'demo')
      .catch(() => showToast('Unable to save this schedule in your browser. Changes will not survive a reload.', 'error'));
    showToast(`Added ${course.courseCode} to your local plan`, 'success');
  };

  // Handle Drop Section (Coupled drop: drops paired tutorial or lecture together)
  const handleDropSection = (crn: string) => {
    const dropped = enrolledSections.find(s => s.crn === crn);
    if (!dropped) return;

    // Check if this dropped section belongs to a course with a paired section
    const course = courses.find(c => c.courseCode === dropped.courseCode);
    const paired = course ? getPairedSection(dropped, course) : undefined;
    const pairedEnrolled = paired ? enrolledSections.find(s => s.crn === paired.crn) : undefined;

    const crnsToRemove = new Set<string>([crn]);
    if (pairedEnrolled) {
      crnsToRemove.add(pairedEnrolled.crn);
    }

    setEnrolledSections(prev => {
      const updated = prev.filter(s => !crnsToRemove.has(s.crn));
      if (currentUser) {
        scheduleService.saveStudentSchedule(currentUser.id, '2026-Fall', updated.map(s => s.crn), currentUser.profileMode === 'demo')
          .catch(() => showToast('Unable to save this schedule in your browser. Changes will not survive a reload.', 'error'));
      }
      return updated;
    });
    if (pairedEnrolled) {
      showToast(`Dropped ${dropped.courseCode} (${dropped.section} & paired ${pairedEnrolled.section})`, 'info');
    } else {
      showToast(`Dropped ${dropped.courseCode} - ${dropped.section}`, 'info');
    }
  };

  // Clear all registered courses
  const handleClearAll = () => {
    if (window.confirm('Are you sure you want to clear your registered schedule?')) {
      setEnrolledSections([]);
      setLoadIssues([]);
      if (currentUser) {
        scheduleService.clearStudentSchedule(currentUser.id, '2026-Fall', currentUser.profileMode === 'demo')
          .catch(() => showToast('Unable to save the cleared schedule in your browser. It may return after a reload.', 'error'));
      }
      showToast('All registered sections cleared', 'info');
    }
  };

  // Handle successful schedule confirmation submission
  const handleConfirmSuccess = () => {
    showToast(
      'Your schedule has been confirmed in this browser.',
      'success'
    );
  };

  // Credit bar percentage
  const creditPercent = Math.min((MAX_CREDITS ? totalCredits / MAX_CREDITS : 0) * 100, 100);

  // If unauthenticated, render the authentic UPM SIS Login Page
  if (!currentUser) {
    return <LoginPage onLogin={handleLoginSuccess} savedTranscripts={transcripts} onRemoveTranscript={id => updateTranscript(null, id)} />;
  }

  return (
    <div className="flex flex-col min-h-screen bg-slate-100 text-slate-900 font-sans">
      {/* Institutional SIS Header */}
      <header className="bg-slate-900 text-white border-b border-slate-800 shadow-sm sticky top-0 z-30">
        <div className="max-w-[1720px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3"><GraduationCap className="size-7 text-emerald-400"/><div><h1 className="font-semibold">UPM Course Planner</h1><p className="text-xs text-slate-400">Fall 2026–2027</p></div></div>
          <div className="flex flex-wrap items-center gap-3 text-xs"><span>{currentUser.name}{currentUser.profileMode === 'demo' ? ' · Demo data' : ''}</span><button type="button" onClick={() => setIsLoginModalOpen(true)} className="flex items-center gap-1 text-slate-300 hover:text-white"><Users className="size-3.5"/>Switch</button><button type="button" onClick={handleLogout} className="flex items-center gap-1 text-slate-300 hover:text-white"><LogOut className="size-3.5"/>Sign Out</button></div>
          <div className="flex items-center gap-3 text-xs"><span className="font-mono">{totalCredits} / {policy.maxCredits ?? '—'} Max</span><div className="w-20 h-1.5 rounded bg-slate-700"><div className="h-full rounded bg-emerald-400" style={{width: `${Math.min(100, creditPercent)}%`}}/></div><button type="button" onClick={handleClearAll} className="text-slate-300 hover:text-white">Clear</button></div>

          {/* Save the planned schedule beside the credit tracker. */}
          <div className="flex items-center">
            <button
              type="button"
              aria-label="Save schedule"
              onClick={() => { if (scheduleIssues.length) showToast(scheduleIssues[0], 'error'); else setIsConfirmModalOpen(true); }}
              disabled={enrolledSections.length === 0 || scheduleIssues.length > 0}
              className={`relative inline-flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-xs sm:text-sm tracking-tight transition-all duration-200 cursor-pointer shadow-sm ${
                enrolledSections.length === 0 || scheduleIssues.length > 0
                  ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed opacity-60'
                  : totalCredits < 12
                  ? 'bg-emerald-700 hover:bg-emerald-600 text-white border border-emerald-500 hover:shadow-emerald-900/40 hover:shadow-md active:scale-98'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400 hover:shadow-emerald-900/50 hover:shadow-lg active:scale-98'
              }`}
              title={
                scheduleIssues.length ? scheduleIssues[0] : enrolledSections.length === 0 ? 'Add a course to save a schedule' : 'Review and save your planned schedule in this browser'
              }
            >
              <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
              <span>Save schedule</span>
              {totalCredits > 0 && totalCredits < 12 && (
                <span className="text-[10px] bg-amber-400/25 text-amber-200 border border-amber-400/40 px-1.5 py-0.5 rounded font-mono">
                  {totalCredits} Cr
                </span>
              )}
              {totalCredits >= 12 && (
                <span className="text-[10px] bg-emerald-950/40 text-emerald-200 border border-emerald-400/30 px-1.5 py-0.5 rounded font-mono">
                  {totalCredits} Cr
                </span>
              )}
            </button>
          </div>
        </div>
      </header>
      <div className="max-w-[1720px] w-full mx-auto px-4 pt-3 space-y-3">
        <p className="text-[11px] text-slate-500">{!catalogIssues.length && offeringSnapshot?.complete ? `${offeringSnapshot.termLabel} · SIS snapshot ${new Date(offeringSnapshot.collectedAt).toLocaleDateString('en-GB', { timeZone: 'Asia/Riyadh' })} · ${offeringSnapshot.scope}. Seat counts may change.` : 'Verified semester offerings unavailable; only study-plan requirements are shown.'}</p>
        <div className="flex flex-wrap gap-3 items-center text-xs"><span className="text-emerald-800">● Passed</span><span className="text-red-700">● Unavailable / requirements missing</span><span className="border rounded px-2 py-1 bg-white">Eligible</span></div>
        {offeringTerm && <p dir="rtl" className="text-xs text-slate-600">الفصل الحالي: {TERM_LABELS[offeringTerm]}. مواد تخصصك متاحة فقط في فصلها المحدد بالخطة؛ المواد المشتركة حسب الشعب المعروضة.</p>}
        {transcript?.cumulativeGpa !== undefined && <p className="text-xs text-slate-600">GPA: {transcript.cumulativeGpa} · {transcript.gpaSource === 'transcript' ? 'Read from transcript' : 'Student-provided'}</p>}
        {policy.maxCredits === 11 && <p dir="rtl" className="text-sm text-amber-900 font-semibold">{policy.reason}</p>}
        {!transcript?.confirmed && <p className="text-xs text-slate-600">Browsing without a transcript. Sign out and upload on the sign-in page to check your eligibility.</p>}
        {scheduleIssues.length > 0 && <details className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs"><summary className="cursor-pointer font-semibold">Schedule needs attention ({new Set(scheduleIssues).size})</summary><ul className="mt-2 space-y-1">{[...new Set(scheduleIssues)].map(issue => <li key={issue}>{issue}</li>)}</ul></details>}
      </div>

      {/* Floating Notification Toast */}
      {toastMessage && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 text-xs font-semibold transition-all ${
            toastMessage.type === 'error'
              ? 'bg-red-700 text-white border border-red-800'
              : toastMessage.type === 'info'
              ? 'bg-slate-800 text-white border border-slate-700'
              : 'bg-emerald-700 text-white border border-emerald-800'
          }`}
        >
          {toastMessage.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-red-200" />
          ) : (
            <CheckCircle className="w-4 h-4 text-emerald-200" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Split View Layout: Course Catalog (Left) + SIS Calendar View (Right) */}
      <main className="flex-1 max-w-[1720px] w-full mx-auto p-3 sm:p-5 flex flex-col lg:flex-row gap-4 overflow-hidden">
        {/* Left Column: Course Catalog Drawer */}
        <section className={`w-full ${browsingMode === 'plan' ? 'lg:w-[62%]' : 'lg:w-[420px] xl:w-[460px]'} h-[700px] lg:h-[calc(100vh-150px)] shrink-0`}>
          <CourseCatalog
            key={currentUser.id}
            onModeChange={setBrowsingMode}
            studentDepartment={currentUser.department}
            transcript={transcript}
            planId={planId}
            onSelectPlan={selectPlan}
            planRoute={planRoute}
            onSelectRoute={selectRoute}
            academicPlan={selectedPlan}
            academicRoute={academicRoute}
            courses={courses}
            enrolledSections={enrolledSections}
            onSelectSection={handleSelectSection}
            onDropSection={handleDropSection}
            onHoverSection={handleHoverSection}
            onLeaveSection={handleLeaveSection}
            hoveredSectionCrn={preview?.section.crn || null}
            pairedHoveredSectionCrn={preview?.paired?.section.crn || null}
            activeDept={activeDept}
            onSelectDept={setActiveDept}
          />
        </section>

        {/* Right Column: SIS Weekly Calendar & List View */}
        <section className="flex-1 min-w-0 h-[700px] lg:h-[calc(100vh-100px)]">
          <SisCalendarView
            enrolledSections={enrolledSections}
            preview={preview}
            onDropSection={handleDropSection}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
          />
        </section>
      </main>

      {/* Schedule Verification & Registration Confirmation Modal */}
      <RegistrationConfirmModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        enrolledSections={enrolledSections}
        totalCredits={totalCredits}
        onConfirmSuccess={handleConfirmSuccess}
        onSave={saveCurrentSchedule}
        maxCredits={policy.maxCredits}
        currentUser={currentUser}
      />

      {/* UPM Student Portal SSO Login Modal */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onLoginSuccess={handleLoginSuccess}
        currentUser={currentUser}
      />
    </div>
  );
}

export default App;
