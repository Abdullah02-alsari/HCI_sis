import { useState, useMemo, useCallback, useEffect } from 'react';
import type { Course, CourseSection, EnrolledSection, ConflictResult, CalendarPreviewState } from './types/course';
import type { StudentUser } from './types/auth';
import { getAllCourses } from './data/coursesData';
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
import { FullStudyPlanView } from './components/FullStudyPlanView';
import { TranscriptModal } from './components/TranscriptModal';
import { CompletedCoursesModal } from './components/CompletedCoursesModal';
import { AiAdvisorDrawer } from './components/AiAdvisorDrawer';
import { OverridePetitionModal } from './components/OverridePetitionModal';
import { transcriptService } from './services/transcriptService';
import { getDefaultPlanId } from './data/studyPlansData';
import type { StudentTranscript } from './types/transcript';
import {
  GraduationCap,
  AlertCircle,
  CheckCircle,
  CheckCircle2,
  RotateCcw,
  CheckSquare,
  Sparkles,
  ShieldCheck,
  Award,
  LogIn,
  LogOut,
  Users,
  BookOpen,
  Calendar,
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

  // Application view mode: 'schedule' (timetable + catalog) or 'plan' (full degree study plan)
  const [activeTab, setActiveTab] = useState<'schedule' | 'plan'>('schedule');
  const [isTranscriptModalOpen, setIsTranscriptModalOpen] = useState(false);
  const [isCompletedCoursesModalOpen, setIsCompletedCoursesModalOpen] = useState(false);
  const [isAiAdvisorOpen, setIsAiAdvisorOpen] = useState(false);
  const [mobileScheduleTab, setMobileScheduleTab] = useState<'catalog' | 'schedule'>('catalog');
  const [overridePetitionData, setOverridePetitionData] = useState<{
    isOpen: boolean;
    courseCode: string;
    courseTitle: string;
    crn: string;
  }>({
    isOpen: false,
    courseCode: 'AI 418',
    courseTitle: 'Human-Computer Interaction',
    crn: '10842',
  });
  const [planId, setPlanId] = useState<string>(() => getDefaultPlanId(currentUser?.department || 'AI'));
  const [planRoute, setPlanRoute] = useState<'standard' | 'coop'>('standard');
  const [studentTranscript, setStudentTranscript] = useState<StudentTranscript | null>(() => {
    return currentUser
      ? transcriptService.getStudentTranscript(currentUser.id, currentUser.department, currentUser.name)
      : null;
  });

  // All courses loaded from centralized data layer for catalog
  const courses = useMemo(() => {
    return getAllCourses();
  }, []);

  // Initial demo schedule to showcase visual parity immediately
  const initialEnrolled: EnrolledSection[] = useMemo(() => {
    const all = getAllCourses();
    const enrolled: EnrolledSection[] = [];

    // Add AI 305 (Lecture + Lab)
    const ai305 = all.find(c => c.courseCode === 'AI 305');
    if (ai305) {
      const lec = ai305.sections.find(s => s.section.startsWith('L01'));
      if (lec) {
        enrolled.push({
          ...lec,
          courseCode: ai305.courseCode,
          courseName: ai305.courseName,
          credits: ai305.credits,
          department: ai305.department,
        });
      }
      const lab = ai305.sections.find(s => s.section.startsWith('LB01'));
      if (lab) {
        enrolled.push({
          ...lab,
          courseCode: ai305.courseCode,
          courseName: ai305.courseName,
          credits: ai305.credits,
          department: ai305.department,
        });
      }
    }

    // Add SE 311 (Lecture)
    const se311 = all.find(c => c.courseCode === 'SE 311');
    if (se311) {
      const lec = se311.sections[0];
      if (lec) {
        enrolled.push({
          ...lec,
          courseCode: se311.courseCode,
          courseName: se311.courseName,
          credits: se311.credits,
          department: se311.department,
        });
      }
    }

    return enrolled;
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

  const handleLoginSuccess = (user: StudentUser, openCoursesModal: boolean = true) => {
    setCurrentUser(user);
    const trans = transcriptService.getStudentTranscript(user.id, user.department, user.name);
    setStudentTranscript(trans);
    setPlanId(getDefaultPlanId(user.department));
    setEnrolledSections([]);
    setPreview(null);
    showToast(`Signed in as ${user.name} (${user.id}) · Academic Plan: ${user.department}`, 'success');
    if (openCoursesModal) {
      setIsCompletedCoursesModalOpen(true);
    }
  };

  const handleSaveCompletedCourses = (updatedTranscript: StudentTranscript) => {
    setStudentTranscript(updatedTranscript);
    showToast(`Academic record updated! (${updatedTranscript.totalCreditsEarned} Cr passed)`, 'success');
  };

  const handleLogout = async () => {
    await authService.logout();
    setCurrentUser(null);
    setStudentTranscript(null);
    setEnrolledSections([]);
    setPreview(null);
    showToast('Signed out of UPM Student Portal', 'info');
  };

  // Live total credits calculation
  const totalCredits = useMemo(() => {
    return calculateTotalCredits(enrolledSections);
  }, [enrolledSections]);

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
    [enrolledSections]
  );

  const handleLeaveSection = useCallback(() => {
    setPreview(null);
  }, []);

  // Handle Enroll / Select Section (Simultaneous paired registration & paired conflict prevention)
  const handleSelectSection = (section: CourseSection, course: Course) => {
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

  // Reset to initial demo schedule
  const handleResetDemo = () => {
    setEnrolledSections(initialEnrolled);
    if (currentUser) {
      scheduleService.saveStudentSchedule(currentUser.id, '2026-Fall', initialEnrolled.map(s => s.crn))
        .catch(() => showToast('Unable to save this schedule in your browser. Changes will not survive a reload.', 'error'));
    }
    showToast('Reset to demo schedule', 'info');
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
    return <LoginPage onLogin={handleLoginSuccess} />;
  }

  return (
    <div className="flex flex-col min-h-screen bg-slate-100 text-slate-900 font-sans">
      {/* Institutional SIS Header */}
      <header className="bg-slate-900 text-white border-b border-slate-800 shadow-sm sticky top-0 z-30">
        <div className="max-w-[1720px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-4">
          {/* Logo & Portal Title */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-600 flex items-center justify-center shadow-inner">
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight text-white m-0">
                  Smart SIS Portal
                </h1>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-bold px-1.5 py-0.5 rounded border border-emerald-500/30">
                  REGISTRATION LIVE
                </span>
              </div>
              <p className="text-xs text-slate-400 m-0">
                Academic Year 2026-2027 • Fall Semester
              </p>
            </div>
          </div>

          {/* Authenticated Student Profile & SSO Actions */}
          {currentUser ? (
            <div className="hidden md:flex items-center gap-3.5 bg-slate-800/80 border border-slate-700/80 rounded-lg px-3 py-1.5 shadow-xs">
              {/* Avatar with initials */}
              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white font-bold text-xs flex items-center justify-center shrink-0 border border-emerald-400 shadow-xs">
                {currentUser.name
                  .split(' ')
                  .map(n => n[0])
                  .slice(0, 2)
                  .join('')}
              </div>

              {/* Name and ID */}
              <div className="text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-slate-100">{currentUser.name}</span>
                  <span className="text-[10px] bg-emerald-500/20 text-emerald-300 font-mono px-1 rounded border border-emerald-500/30">
                    {currentUser.id}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 truncate max-w-[190px]">
                  {currentUser.program}
                </div>
              </div>

              <div className="h-6 w-px bg-slate-700 hidden lg:block" />

              {/* Standing (Desktop) */}
              <div className="hidden lg:block text-xs">
                <span className="text-slate-500 block text-[9px] uppercase font-semibold">Standing</span>
                <span className="font-medium text-emerald-400 flex items-center gap-1 text-[11px]">
                  <ShieldCheck className="w-3 h-3" /> {currentUser.standing}
                </span>
              </div>

              {/* Switch / Transcript / Logout buttons */}
              <div className="flex items-center gap-1.5 border-l border-slate-700 pl-2">
                <button
                  type="button"
                  onClick={() => setIsTranscriptModalOpen(true)}
                  className="text-[11px] text-amber-300 hover:text-amber-100 hover:bg-amber-950/40 px-2 py-1 rounded transition-colors flex items-center gap-1 cursor-pointer border border-amber-500/30"
                  title="View Official Academic Transcript"
                >
                  <GraduationCap className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden xl:inline">Transcript</span>
                  {studentTranscript && (
                    <span className="font-mono text-[9px] bg-amber-400/25 text-amber-200 px-1 rounded font-bold">
                      {studentTranscript.cumulativeGpa.toFixed(2)}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setIsLoginModalOpen(true)}
                  className="text-[11px] text-slate-300 hover:text-white hover:bg-slate-700/70 px-2 py-1 rounded transition-colors flex items-center gap-1 cursor-pointer"
                  title="Switch Student Account (Demo Profiles)"
                >
                  <Users className="w-3.5 h-3.5 text-slate-400" />
                  <span className="hidden xl:inline">Switch</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-[11px] text-red-300 hover:text-red-100 hover:bg-red-950/40 px-2 py-1 rounded transition-colors flex items-center gap-1 cursor-pointer"
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5 text-red-400" />
                  <span className="hidden xl:inline">Sign Out</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsLoginModalOpen(true)}
                className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-3.5 py-1.5 rounded-lg border border-emerald-400 shadow-sm transition-all cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In to SIS Portal</span>
              </button>
            </div>
          )}

          {/* Live Credit Hour Meter (HCI Intelligence Requirement) */}
          <div className="flex items-center gap-4 bg-slate-800/90 border border-slate-700/80 rounded-lg px-4 py-2 shadow-inner">
            <div className="flex flex-col min-w-[160px]">
              <div className="flex items-center justify-between text-xs font-bold mb-1">
                <span className="text-slate-300 flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5 text-emerald-400" />
                  Credits Meter
                </span>
                <span
                  className={`font-mono text-xs px-1.5 py-0.2 rounded ${
                    totalCredits >= MAX_CREDITS
                      ? 'bg-purple-900/60 text-purple-300 border border-purple-600'
                      : totalCredits > 12
                      ? 'bg-amber-900/60 text-amber-300 border border-amber-600'
                      : 'bg-emerald-900/60 text-emerald-300 border border-emerald-600'
                  }`}
                >
                  {totalCredits} / {MAX_CREDITS} Max
                </span>
              </div>

              {/* Progress bar */}
              <div className="w-full h-2 bg-slate-700 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${
                    totalCredits >= MAX_CREDITS
                      ? 'bg-purple-500'
                      : totalCredits > 12
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${creditPercent}%` }}
                />
              </div>
            </div>

            {/* Quick action buttons */}
            <div className="flex items-center gap-1.5 border-l border-slate-700 pl-3">
              <button
                type="button"
                onClick={handleResetDemo}
                className="text-[11px] text-slate-300 hover:text-white bg-slate-700/60 hover:bg-slate-700 px-2 py-1 rounded transition-colors flex items-center gap-1"
                title="Reset to demo schedule"
              >
                <RotateCcw className="w-3 h-3" /> Demo
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="text-[11px] text-red-300 hover:text-red-100 bg-red-950/40 hover:bg-red-900/60 border border-red-800/40 px-2 py-1 rounded transition-colors"
                title="Clear all enrolled courses"
              >
                Clear
              </button>
            </div>
          </div>

          {/* Prominent Confirm Registration Button beside Live Credit Tracker */}
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => setIsConfirmModalOpen(true)}
              disabled={enrolledSections.length === 0}
              className={`relative inline-flex items-center gap-2 px-4 py-2 rounded-lg font-bold text-xs sm:text-sm tracking-tight transition-all duration-200 cursor-pointer shadow-sm ${
                enrolledSections.length === 0
                  ? 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed opacity-60'
                  : totalCredits < 12
                  ? 'bg-emerald-700 hover:bg-emerald-600 text-white border border-emerald-500 hover:shadow-emerald-900/40 hover:shadow-md active:scale-98'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400 hover:shadow-emerald-900/50 hover:shadow-lg active:scale-98'
              }`}
              title={
                enrolledSections.length === 0
                  ? 'Add at least one course to enable registration confirmation'
                  : totalCredits < 12
                  ? 'Warning: Total credits are under the 12-credit full-time minimum load'
                  : 'Review and confirm your schedule registration'
              }
            >
              <CheckCircle2 className="w-4 h-4 text-white shrink-0" />
              <span>Confirm Registration</span>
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

      {/* Top Application Mode Navigation Bar */}
      <nav aria-label="Portal Navigation" className="bg-slate-900 border-b border-slate-800 px-4 sm:px-6 shrink-0 shadow-inner">
        <div className="max-w-[1720px] mx-auto flex items-center justify-between">
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('schedule')}
              className={`px-3.5 sm:px-5 py-2.5 text-xs font-bold transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
                activeTab === 'schedule'
                  ? 'border-emerald-400 text-white bg-slate-800/80 shadow-inner'
                  : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <Calendar className="w-4 h-4 text-emerald-400" />
              <span>Weekly Schedule & Timetable</span>
              {enrolledSections.length > 0 && (
                <span className="text-[10px] bg-emerald-500/25 text-emerald-300 px-1.5 py-0.2 rounded font-mono">
                  {enrolledSections.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('plan')}
              className={`px-3.5 sm:px-5 py-2.5 text-xs font-bold transition-all border-b-2 flex items-center gap-2 cursor-pointer ${
                activeTab === 'plan'
                  ? 'border-emerald-400 text-white bg-slate-800/80 shadow-inner'
                  : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <BookOpen className="w-4 h-4 text-emerald-400" />
              <span>Degree Study Plan (Full Matrix)</span>
              {studentTranscript && (
                <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.2 rounded font-mono hidden sm:inline">
                  {studentTranscript.totalCreditsEarned} Cr Passed
                </span>
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* Passed Courses Selector Modal Trigger */}
            <button
              type="button"
              onClick={() => setIsCompletedCoursesModalOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 hover:bg-emerald-500/25 transition-colors cursor-pointer"
              title="Select passed courses to update prerequisites and degree progress"
            >
              <CheckSquare className="w-4 h-4 text-emerald-400" />
              <span className="hidden sm:inline">المواد المجتازة (Passed)</span>
              {studentTranscript && (
                <span className="font-mono text-[10px] bg-emerald-500/30 text-emerald-200 px-1.5 py-0.2 rounded font-bold">
                  {studentTranscript.totalCreditsEarned} Cr
                </span>
              )}
            </button>

            {/* Lightweight In-Browser AI Academic Advisor Trigger */}
            <button
              type="button"
              onClick={() => setIsAiAdvisorOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-500/30 transition-colors cursor-pointer shadow-xs"
              title="Open Smart Academic Advisor (المرشد الأكاديمي الذكي)"
            >
              <Sparkles className="w-4 h-4 text-cyan-300 animate-pulse" />
              <span className="hidden md:inline">المرشد الذكي (AI Advisor)</span>
              <span className="md:hidden">AI Advisor</span>
            </button>

            {/* Quick Transcript Trigger Action */}
            <button
              type="button"
              onClick={() => setIsTranscriptModalOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-400/30 text-amber-300 hover:bg-amber-500/25 transition-colors cursor-pointer"
              title="View Official Academic Transcript"
            >
              <GraduationCap className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">Academic Transcript</span>
              {studentTranscript && (
                <span className="font-mono text-[10px] bg-amber-400/25 text-amber-200 px-1 rounded">
                  GPA {studentTranscript.cumulativeGpa.toFixed(2)}
                </span>
              )}
            </button>
          </div>
        </div>
      </nav>

      {/* Floating Notification Toast */}
      {toastMessage && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 text-xs font-semibold animate-bounce transition-all ${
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

      {/* View Switch: Schedule & Timetable vs Full Degree Study Plan */}
      {activeTab === 'schedule' ? (
        <>
          {/* Mobile Tab Switcher (Visible only on screens < lg) */}
          <div className="lg:hidden bg-slate-900 border-b border-slate-800 px-4 py-2 flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileScheduleTab('catalog')}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                mobileScheduleTab === 'catalog'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>دليل المقررات (Catalog)</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileScheduleTab('schedule')}
              className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                mobileScheduleTab === 'schedule'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>الجدول الدراسي (Schedule)</span>
              {enrolledSections.length > 0 && (
                <span className="text-[10px] bg-emerald-500/30 text-emerald-200 px-1.5 py-0.2 rounded-full font-mono font-bold">
                  {enrolledSections.length}
                </span>
              )}
            </button>
          </div>

          <main className="flex-1 max-w-[1720px] w-full mx-auto p-3 sm:p-5 flex flex-col lg:flex-row gap-4 overflow-hidden">
            {/* Left Column: Course Catalog Drawer */}
            <section className={`w-full lg:w-[420px] xl:w-[460px] h-[calc(100vh-190px)] lg:h-[calc(100vh-140px)] shrink-0 ${
              mobileScheduleTab === 'catalog' ? 'block' : 'hidden lg:block'
            }`}>
            <CourseCatalog
              key={currentUser.id}
              studentDepartment={currentUser.department}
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
              transcript={studentTranscript}
              onOpenFullPlan={() => setActiveTab('plan')}
              onOpenOverridePetition={(code, title, crn) => setOverridePetitionData({ isOpen: true, courseCode: code, courseTitle: title, crn })}
            />
          </section>

          {/* Right Column: SIS Weekly Calendar & List View */}
          <section className={`flex-1 min-w-0 h-[calc(100vh-190px)] lg:h-[calc(100vh-140px)] ${
            mobileScheduleTab === 'schedule' ? 'block' : 'hidden lg:block'
          }`}>
            <SisCalendarView
              enrolledSections={enrolledSections}
              preview={preview}
              onDropSection={handleDropSection}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
            />
          </section>
        </main>
        </>
      ) : (
        <main className="flex-1 w-full h-[calc(100vh-140px)] flex flex-col overflow-hidden">
          <FullStudyPlanView
            planId={planId}
            onSelectPlan={setPlanId}
            route={planRoute}
            onSelectRoute={setPlanRoute}
            courses={courses}
            enrolledSections={enrolledSections}
            transcript={studentTranscript}
            onSelectSection={handleSelectSection}
            onDropSection={handleDropSection}
            onOpenTranscript={() => setIsTranscriptModalOpen(true)}
          />
        </main>
      )}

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

      {/* Completed Courses Study Plan Modal (المواد المجتازة) */}
      {currentUser && (
        <CompletedCoursesModal
          key={`${currentUser.id}-${isCompletedCoursesModalOpen}`}
          isOpen={isCompletedCoursesModalOpen}
          onClose={() => setIsCompletedCoursesModalOpen(false)}
          studentId={currentUser.id}
          studentName={currentUser.name}
          department={currentUser.department}
          onSave={handleSaveCompletedCourses}
        />
      )}

      {/* Lightweight AI Academic Advisor Drawer (المرشد الأكاديمي الذكي) */}
      {currentUser && (
        <AiAdvisorDrawer
          isOpen={isAiAdvisorOpen}
          onClose={() => setIsAiAdvisorOpen(false)}
          transcript={studentTranscript}
          department={currentUser.department}
          onOpenOverrideModal={() => {
            setIsAiAdvisorOpen(false);
            setOverridePetitionData({
              isOpen: true,
              courseCode: 'AI 418',
              courseTitle: 'Human-Computer Interaction',
              crn: '10842',
            });
          }}
          onBrowseCourse={(code) => {
            setActiveTab('schedule');
            setActiveDept(code.split(' ')[0]);
          }}
        />
      )}

      {/* Department Chair Override Petition Modal (Screen S4) */}
      {currentUser && (
        <OverridePetitionModal
          isOpen={overridePetitionData.isOpen}
          onClose={() => setOverridePetitionData(prev => ({ ...prev, isOpen: false }))}
          studentId={currentUser.id}
          studentName={currentUser.name}
          department={currentUser.department}
          courseCode={overridePetitionData.courseCode}
          courseTitle={overridePetitionData.courseTitle}
          crn={overridePetitionData.crn}
          onSubmitSuccess={(msg) => showToast(msg, 'success')}
        />
      )}

      {/* Completed Courses Study Plan Modal (المواد المجتازة) */}
      {currentUser && (
        <CompletedCoursesModal
          key={`${currentUser.id}-${isCompletedCoursesModalOpen}`}
          isOpen={isCompletedCoursesModalOpen}
          onClose={() => setIsCompletedCoursesModalOpen(false)}
          studentId={currentUser.id}
          studentName={currentUser.name}
          department={currentUser.department}
          onSave={handleSaveCompletedCourses}
        />
      )}

      {/* Lightweight AI Academic Advisor Drawer (المرشد الأكاديمي الذكي) */}
      {currentUser && (
        <AiAdvisorDrawer
          isOpen={isAiAdvisorOpen}
          onClose={() => setIsAiAdvisorOpen(false)}
          transcript={studentTranscript}
          department={currentUser.department}
          onOpenOverrideModal={() => {
            setIsAiAdvisorOpen(false);
            setOverridePetitionData({
              isOpen: true,
              courseCode: 'AI 418',
              courseTitle: 'Human-Computer Interaction',
              crn: '10842',
            });
          }}
          onBrowseCourse={(code) => {
            setActiveTab('schedule');
            setActiveDept(code.split(' ')[0]);
          }}
        />
      )}

      {/* Department Chair Override Petition Modal (Screen S4) */}
      {currentUser && (
        <OverridePetitionModal
          isOpen={overridePetitionData.isOpen}
          onClose={() => setOverridePetitionData(prev => ({ ...prev, isOpen: false }))}
          studentId={currentUser.id}
          studentName={currentUser.name}
          department={currentUser.department}
          courseCode={overridePetitionData.courseCode}
          courseTitle={overridePetitionData.courseTitle}
          crn={overridePetitionData.crn}
          onSubmitSuccess={(msg) => showToast(msg, 'success')}
        />
      )}


      {/* Official Student Academic Transcript Modal */}
      <TranscriptModal
        isOpen={isTranscriptModalOpen}
        onClose={() => setIsTranscriptModalOpen(false)}
        transcript={studentTranscript}
      />
    </div>
  );
}

export default App;
