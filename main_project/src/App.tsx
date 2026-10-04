import { useState, useMemo, useCallback, useEffect } from 'react';
import type { Course, CourseSection, EnrolledSection, ConflictResult, CalendarPreviewState } from './types/course';
import type { StudentUser } from './types/auth';
import { getAllCourses, offeringSnapshot } from './data/coursesData';
import {
  checkSectionConflict,
  calculateTotalCredits,
  getPairedSection,
  checkCoupledSectionConflict,
} from './utils/conflictDetector';
import { authService } from './services/authService';
import { scheduleService } from './services/scheduleService';
import { CourseCatalog } from './components/CourseCatalog';
import { SisCalendarView } from './components/SisCalendarView';
import { RegistrationConfirmModal } from './components/RegistrationConfirmModal';
import { LoginModal } from './components/LoginModal';
import { LoginPage } from './components/LoginPage';
import type { Transcript } from './types/transcript';
import { studyPlans, getDefaultPlanId } from './data/studyPlansData';
import { getCourseEligibility, sectionAvailability, missingComponents } from './utils/eligibility';
import { resolveStudyPlanIdentities } from './utils/studyPlan';
import {
  GraduationCap,
  AlertCircle,
  CheckCircle,
  CheckCircle2,
  LogOut,
  Users,
} from 'lucide-react';

const MAX_CREDITS = 18;

export function App() {
  const [currentUser, setCurrentUser] = useState<StudentUser | null>(() => {
    return authService.getCurrentUser();
  });
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [activeDept, setActiveDept] = useState<string>('');
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [transcripts, setTranscripts] = useState<Record<string, Transcript>>(() => {
    try { return JSON.parse(localStorage.getItem('upm_transcripts') ?? '{}'); } catch { return {}; }
  });
  const [planId, setPlanId] = useState(() => getDefaultPlanId(currentUser?.department ?? 'AI'));
  const [planRoute, setPlanRoute] = useState<'standard' | 'coop'>('standard');
  const transcript = currentUser ? transcripts[currentUser.id] ?? null : null;
  const selectedPlan = resolveStudyPlanIdentities(studyPlans, getAllCourses()).find(plan => plan.id === planId);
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

    scheduleService.getStudentSchedule(currentUser.id, '2026-Fall').then((crnList) => {
      if (isCancelled) return;
      const rehydrated = scheduleService.rehydrateSectionsFromCrns(crnList, courses);
      setEnrolledSections(rehydrated);
    });

    return () => {
      isCancelled = true;
    };
  }, [currentUser, courses]);

  const handleLoginSuccess = (user: StudentUser, uploaded?: Transcript) => {
    if (uploaded) updateTranscript(uploaded, user.id);
    setPlanId(getDefaultPlanId(user.department));
    setPlanRoute('standard');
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

  // Live total credits calculation
  const totalCredits = useMemo(() => {
    return calculateTotalCredits(enrolledSections);
  }, [enrolledSections]);
  const scheduleIssues = [...missingComponents(enrolledSections), ...enrolledSections.flatMap(section => {
    const course = courses.find(item => item.courseCode === section.courseCode);
    if (!course) return [`${section.courseCode}: offering no longer exists`];
    const status = getCourseEligibility({ ...course, prerequisites: section.prerequisites ?? course.prerequisites }, transcript, selectedPlan, planRoute, enrolledSections);
    const availability = sectionAvailability(section);
    const conflict = checkSectionConflict(section, enrolledSections.filter(item => item.crn !== section.crn));
    return status.state !== 'eligible' ? [`${section.courseCode}: ${status.reason}`] : availability.state !== 'eligible' ? [`${section.courseCode}: ${availability.reason}`] : conflict.hasConflict ? [`${section.courseCode}: ${conflict.conflictReason}`] : [];
  }), ...(totalCredits > MAX_CREDITS ? [`Planned credits exceed ${MAX_CREDITS}`] : [])];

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
    const eligibility = getCourseEligibility({ ...course, prerequisites: section.prerequisites ?? course.prerequisites }, transcript, selectedPlan, planRoute, enrolledSections);
    const availability = sectionAvailability(section);
    if (eligibility.state !== 'eligible' || availability.state !== 'eligible') {
      showToast(eligibility.state !== 'eligible' ? eligibility.reason : availability.reason, 'error');
      return;
    }
    // 1. Paired Conflict check (checks primary and paired co-requisite)
    const conflict = checkCoupledSectionConflict(section, course, enrolledSections);
    if (conflict.hasConflict) {
      showToast(conflict.conflictReason || 'Time conflict detected!', 'error');
      return;
    }

    const paired = getPairedSection(section, course);

    // 2. Credit hour limit check
    const isNewCourse = !enrolledSections.some(s => s.courseCode === course.courseCode);
    const prospectiveCredits = isNewCourse ? totalCredits + course.credits : totalCredits;
    if (prospectiveCredits > MAX_CREDITS) {
      showToast(
        `Cannot enroll: Exceeds maximum allowance of ${MAX_CREDITS} credit hours (${prospectiveCredits} cr requested)`,
        'error'
      );
      return;
    }

    // 3. Simultaneous Registration: Add primary + paired (if present)
    const newItems: EnrolledSection[] = [
      {
        ...section,
        courseCode: course.courseCode,
        courseName: course.courseName,
        credits: course.credits,
        department: course.department,
        enrolledAt: Date.now(),
      },
    ];

    if (paired) {
      newItems.push({
        ...paired,
        courseCode: course.courseCode,
        courseName: course.courseName,
        credits: course.credits,
        department: course.department,
        enrolledAt: Date.now(),
      });
    }

    setEnrolledSections(prev => {
      const updated = [...prev, ...newItems];
      if (currentUser) {
        scheduleService.saveStudentSchedule(currentUser.id, '2026-Fall', updated.map(s => s.crn))
          .catch(() => showToast('Unable to save this schedule in your browser. Changes will not survive a reload.', 'error'));
      }
      return updated;
    });
    if (paired) {
      showToast(`Successfully added ${course.courseCode} (${section.section} & paired ${paired.section})`, 'success');
    } else {
      showToast(`Successfully added ${course.courseCode} (${section.section})`, 'success');
    }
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
        scheduleService.saveStudentSchedule(currentUser.id, '2026-Fall', updated.map(s => s.crn))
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
      if (currentUser) {
        scheduleService.clearStudentSchedule(currentUser.id, '2026-Fall')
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
  const creditPercent = Math.min((totalCredits / MAX_CREDITS) * 100, 100);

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
          <div className="flex flex-wrap items-center gap-3 text-xs"><span>{currentUser.name}</span><button type="button" onClick={() => setIsLoginModalOpen(true)} className="flex items-center gap-1 text-slate-300 hover:text-white"><Users className="size-3.5"/>Switch</button><button type="button" onClick={handleLogout} className="flex items-center gap-1 text-slate-300 hover:text-white"><LogOut className="size-3.5"/>Sign Out</button></div>
          <div className="flex items-center gap-3 text-xs"><span className="font-mono">{totalCredits} / {MAX_CREDITS} Max</span><div className="w-20 h-1.5 rounded bg-slate-700"><div className="h-full rounded bg-emerald-400" style={{width: `${Math.min(100, creditPercent)}%`}}/></div><button type="button" onClick={handleClearAll} className="text-slate-300 hover:text-white">Clear</button></div>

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
        <p className="text-[11px] text-slate-500">{offeringSnapshot?.complete ? `${offeringSnapshot.termLabel} · SIS snapshot ${new Date(offeringSnapshot.collectedAt).toLocaleDateString('en-GB', { timeZone: 'Asia/Riyadh' })} · ${offeringSnapshot.scope}. Seat counts may change.` : 'Existing offering dataset · live SIS collection not yet complete'}</p>
        <div className="flex flex-wrap gap-3 items-center text-xs"><span className="text-emerald-800">● Passed</span><span className="text-red-700">● Unavailable / requirements missing</span><span className="border rounded px-2 py-1 bg-white">Eligible</span></div>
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
            onSelectPlan={setPlanId}
            planRoute={planRoute}
            onSelectRoute={setPlanRoute}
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
