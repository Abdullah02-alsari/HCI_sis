import { TextSizeControl } from './components/TextSizeControl';
import { useState, useMemo, useCallback, useEffect } from 'react';
import type { Course, CourseSection, EnrolledSection, ConflictResult, CalendarPreviewState } from './types/course';
import type { StudentUser } from './types/auth';
import { getAllCourses } from './data/coursesData';
import {
  checkSectionConflict,
  calculateTotalCredits,
  getPairedSection,
  checkCoupledSectionConflict,
  getMissingCompanionComponents,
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
import { AiAdvisorDrawer } from './components/AiAdvisorDrawer';
import { OverridePetitionModal } from './components/OverridePetitionModal';
import { ZiyadAssistant } from './components/ziyad/ZiyadAssistant';
import type { VoiceAgentAppContext } from './services/voiceAgentEngine';
import { transcriptService } from './services/transcriptService';
import { studyPlans, getDefaultPlanId } from './data/studyPlansData';
import { loadPlanSelection, savePlanSelection } from './services/planPreference';
import type { StudentTranscript } from './types/transcript';
import { checkCoursePrerequisites, isCourseCompleted } from './utils/prerequisites';
import { getGraduationProgress, getPlanPeriods, getRequirementCodes, normalizeCourseCode } from './utils/studyPlan';
import { creditPolicy, creditLimitIssue } from './utils/creditPolicy';
import {
  GraduationCap,
  AlertCircle,
  CheckCircle,
  CheckCircle2,
  Sparkles,
  Users,
  BookOpen,
  Calendar,
  Languages,
  FileText,
  ChevronRight,
  Moon,
  Sun,
  Bot,
  X,
} from 'lucide-react';

export function App() {
  const [currentUser, setCurrentUser] = useState<StudentUser | null>(() => {
    return authService.getCurrentUser();
  });
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [activeDept, setActiveDept] = useState<string>(() => authService.getCurrentUser()?.department || 'AI');
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');
  const [language, setLanguage] = useState<'ar' | 'en'>('ar');
  const [darkTheme, setDarkTheme] = useState(() => {
    try {
      return localStorage.getItem('upm_dark_theme') === 'true';
    } catch {
      return false;
    }
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);

  // Application view mode: 'schedule' (timetable + catalog) or 'plan' (full degree study plan)
  const [activeTab, setActiveTab] = useState<'schedule' | 'plan'>('schedule');
  const [isTranscriptModalOpen, setIsTranscriptModalOpen] = useState(false);
  const [isAiAdvisorOpen, setIsAiAdvisorOpen] = useState(false);
  const [isVoiceAgentOpen, setIsVoiceAgentOpen] = useState(false);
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
    crn: '',
  });
  /** Opens the petition for a course, using a CRN that really exists in the catalog (or none). */
  const openOverridePetition = (courseCode: string, courseTitle?: string, crn?: string) => {
    const course = getAllCourses().find(c => c.courseCode.toUpperCase() === courseCode.trim().toUpperCase());
    const knownCrn = course?.sections.some(s => s.crn === crn) ? crn : undefined;
    const section = course?.sections.find(s => s.status.toLowerCase() !== 'open') ?? course?.sections[0];
    setOverridePetitionData({
      isOpen: true,
      courseCode: course?.courseCode ?? courseCode,
      courseTitle: courseTitle || course?.courseName || '',
      crn: knownCrn ?? section?.crn ?? '',
    });
  };

  const [academicSelection, setAcademicSelection] = useState(() =>
    loadPlanSelection(currentUser, studyPlans, getDefaultPlanId(currentUser?.department || 'AI'))
  );
  const planId = academicSelection.id;
  const planRoute = academicSelection.route;

  const handleSelectPlan = (id: string) => {
    const updated = { id, route: 'standard' as const };
    setAcademicSelection(updated);
    if (currentUser) savePlanSelection(currentUser, updated);
  };

  const handleSelectRoute = (route: 'standard' | 'coop') => {
    const updated = { ...academicSelection, route };
    setAcademicSelection(updated);
    if (currentUser) savePlanSelection(currentUser, updated);
  };

  const [studentTranscript, setStudentTranscript] = useState<StudentTranscript | null>(() => {
    return currentUser
      ? transcriptService.getStudentTranscript(currentUser.id, currentUser.department, currentUser.name)
      : null;
  });

  const policy = creditPolicy(studentTranscript);
  const maxCredits = policy.maxCredits ?? 18;
  const activeDegreePlan = studyPlans.find((plan) => plan.id === planId) ?? studyPlans[0];
  const selectedPeriods = useMemo(() => getPlanPeriods(activeDegreePlan, planRoute), [activeDegreePlan, planRoute]);
  const courseLevels = useMemo(() => {
    const levels = new Map<string, number>();
    for (const period of selectedPeriods) {
      if (period.level === null) continue;
      for (const requirement of period.requirements) {
        for (const code of getRequirementCodes(requirement)) levels.set(normalizeCourseCode(code), period.level);
      }
    }
    return levels;
  }, [selectedPeriods]);
  const graduationProgress = getGraduationProgress(activeDegreePlan, selectedPeriods, studentTranscript);
  const statedGraduationCredits = graduationProgress.required;
  const earnedGraduationCredits = graduationProgress.earned;
  const remainingGraduationCredits = graduationProgress.remaining;

  const [showQuickGuide, setShowQuickGuide] = useState<boolean>(() => {
    try {
      return localStorage.getItem('upm_hide_quick_guide') !== 'true';
    } catch {
      return true;
    }
  });

  const handleToggleQuickGuide = (visible: boolean) => {
    setShowQuickGuide(visible);
    try {
      localStorage.setItem('upm_hide_quick_guide', visible ? 'false' : 'true');
    } catch {
      // Guide visibility still updates for this session without persistent storage.
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem('upm_dark_theme', String(darkTheme));
    } catch {
      // The theme still applies for this session when browser storage is unavailable.
    }
  }, [darkTheme]);

  // Global Keyboard Shortcuts: Alt+V toggles Voice AI Agent Studio
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === 'v' || e.key === 'V')) {
        e.preventDefault();
        setIsVoiceAgentOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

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

  const handleLoginSuccess = (user: StudentUser) => {
    setCurrentUser(user);
    const trans = transcriptService.getStudentTranscript(user.id, user.department, user.name);
    setStudentTranscript(trans);
    setActiveDept(user.department || 'AI');
    const selection = loadPlanSelection(user, studyPlans, getDefaultPlanId(user.department));
    setAcademicSelection(selection);
    setPreview(null);
    showToast(`Signed in as ${user.name} (${user.id}) · ${user.program}`, 'success');

    // Beginning of semester registration: student starts with clean schedule (0 Cr)
    setEnrolledSections([]);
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
  const getSectionIssue = useCallback((section: CourseSection, course: Course) => {
    if (isCourseCompleted(course.courseCode, studentTranscript)) {
      return language === 'ar' ? 'تم اجتياز هذا المقرر مسبقاً' : 'Course already completed';
    }
    const prerequisites = checkCoursePrerequisites(course.courseCode, studentTranscript);
    if (!prerequisites.isMet) {
      return (language === 'ar' ? 'المتطلبات السابقة: ' : 'Missing prerequisites: ') + prerequisites.missingCodes.join(', ');
    }
    const conflict = checkCoupledSectionConflict(section, course, enrolledSections);
    if (conflict.hasConflict) return conflict.conflictReason || (language === 'ar' ? 'تعارض في الجدول' : 'Schedule conflict');
    const alreadyScheduled = enrolledSections.some(item => item.courseCode === course.courseCode);
    return creditLimitIssue(totalCredits + (alreadyScheduled ? 0 : course.credits), studentTranscript, language);
  }, [studentTranscript, enrolledSections, totalCredits, language]);

  const handleSelectSection = useCallback(
    (section: CourseSection, course: Course) => {
      const issue = getSectionIssue(section, course);
      if (issue) {
        showToast(issue, 'error');
        return issue;
      }
      const paired = getPairedSection(section, course);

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
      const stillMissing = getMissingCompanionComponents(course, [...enrolledSections, ...newItems]);
      if (stillMissing.length > 0) {
        const parts = stillMissing.join(' & ');
        const partsAr = stillMissing.map(part => ({ lecture: 'محاضرة', lab: 'معمل', tutorial: 'تمارين', other: part }[part])).join(' و');
        showToast(
          language === 'ar'
            ? `تمت إضافة ${course.courseCode} (${section.section}). اختر أيضاً شعبة ${partsAr} لهذا المقرر.`
            : `Added ${course.courseCode} (${section.section}). Also choose a ${parts} section for this course.`,
          'info'
        );
      } else if (paired) {
        showToast(`Successfully added ${course.courseCode} (${section.section} & paired ${paired.section})`, 'success');
      } else {
        showToast(`Successfully added ${course.courseCode} (${section.section})`, 'success');
      }
      setPreview(null);
      return null;
    },
    [getSectionIssue, currentUser, enrolledSections, language]
  );

  // Handle Drop Section (Coupled drop: drops paired tutorial or lecture together)
  const handleDropSection = useCallback(
    (crn: string) => {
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
      setPreview(null);
      if (pairedEnrolled) {
        showToast(`Dropped ${dropped.courseCode} (${dropped.section} & paired ${pairedEnrolled.section})`, 'info');
      } else {
        showToast(`Dropped ${dropped.courseCode} - ${dropped.section}`, 'info');
      }
    },
    [enrolledSections, courses, currentUser]
  );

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

  const voiceAppContext: VoiceAgentAppContext = useMemo(
    () => ({
      currentUser: currentUser
        ? { id: currentUser.id, name: currentUser.name, department: currentUser.department }
        : null,
      transcript: studentTranscript,
      enrolledSections,
      totalCredits,
      maxCredits,
      language,
      darkTheme,
      activeTab: activeTab === 'plan' ? 'plan' : 'schedule',
      activeDept,
      activePlan: activeDegreePlan,
      planPeriods: selectedPeriods,
      setActiveTab: (tab: 'schedule' | 'plan') => setActiveTab(tab),
      setActiveDept: (dept: string) => setActiveDept(dept),
      setLanguage: (lang: 'ar' | 'en') => setLanguage(lang),
      setDarkTheme: (dark: boolean | ((v: boolean) => boolean)) => {
        setDarkTheme(dark);
      },
      setIsTranscriptModalOpen: (open: boolean) => setIsTranscriptModalOpen(open),
      setIsConfirmModalOpen: (open: boolean) => setIsConfirmModalOpen(open),
      setIsAiAdvisorOpen: (open: boolean) => {
        setIsAiAdvisorOpen(open);
      },
      onOpenOverrideModal: (courseCode?: string, title?: string, crn?: string) => {
        openOverridePetition(courseCode || 'AI 418', title, crn);
      },
      onSelectSection: handleSelectSection,
      onDropSection: (crn: string) => {
        handleDropSection(crn);
      },
      onClearSchedule: () => {
        setEnrolledSections([]);
        if (currentUser) {
          scheduleService.clearStudentSchedule(currentUser.id, '2026-Fall').catch(() => {});
        }
        showToast('All registered sections cleared', 'info');
      },
      showToast: (text: string, type: 'success' | 'error' | 'info' = 'info') => showToast(text, type),
    }),
    [
      currentUser,
      studentTranscript,
      enrolledSections,
      totalCredits,
      maxCredits,
      language,
      darkTheme,
      activeTab,
      activeDept,
      activeDegreePlan,
      selectedPeriods,
      handleSelectSection,
      handleDropSection,
    ]
  );

  // Credit bar percentage
  const creditPercent = Math.min((totalCredits / maxCredits) * 100, 100);

  const closeAllOverlays = () => {
    setIsVoiceAgentOpen(false);
    setIsAiAdvisorOpen(false);
    setIsTranscriptModalOpen(false);
    setIsConfirmModalOpen(false);
    setIsLoginModalOpen(false);
    setOverridePetitionData(prev => ({ ...prev, isOpen: false }));
  };

  // If unauthenticated, render the authentic UPM SIS Login Page
  if (!currentUser) {
    return (
      <LoginPage
        onLogin={handleLoginSuccess}
        language={language}
        onLanguageChange={setLanguage}
        darkTheme={darkTheme}
        onToggleDarkTheme={() => setDarkTheme(value => !value)}
      />
    );
  }

  return (
    <div className={`portal-shell flex flex-col min-h-screen font-sans ${darkTheme ? 'portal-dark' : ''}`} dir={language === 'ar' ? 'rtl' : 'ltr'} lang={language}>
      <header className="portal-header">
        <div className="portal-header-inner flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img className="portal-logo" src="/branding/upm-mark.png" alt="University of Prince Mugrin" />
            <div className="leading-tight">
              <strong className="block text-[12px]">{language === 'ar' ? 'بوابة الطالب' : 'Student Portal'}</strong>
              <span className="block text-[9px] text-cyan-100">{language === 'ar' ? 'جامعة الأمير مقرن بن عبد العزيز' : 'University of Prince Mugrin'} · 2026–2027</span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="hidden sm:flex items-center gap-1 text-[9px] text-white/75"><span>{currentUser.name}</span><span className="bg-[#00a69c] text-white px-1.5 py-0.5 rounded">{currentUser.id}</span></div>
          <TextSizeControl language={language} />
            <button type="button" className="portal-dark-toggle" onClick={() => setDarkTheme(v => !v)} title={language === 'ar' ? 'تغيير المظهر' : 'Toggle appearance'} aria-label={language === 'ar' ? (darkTheme ? 'تفعيل المظهر الفاتح' : 'تفعيل المظهر الداكن') : (darkTheme ? 'Switch to light mode' : 'Switch to dark mode')}>
              {darkTheme ? <Sun className="inline h-4 w-4" /> : <Moon className="inline h-4 w-4" />}
              <span>{language === 'ar' ? (darkTheme ? 'فاتح' : 'داكن') : (darkTheme ? 'Light' : 'Dark')}</span>
            </button>
            <button type="button" onClick={() => setLanguage(v => v === 'ar' ? 'en' : 'ar')} className="inline-flex items-center gap-1 rounded bg-white/10 px-2 py-1 text-[9px] text-white hover:bg-white/20" aria-label="Change language"><Languages className="h-3 w-3" />{language === 'ar' ? 'English' : 'العربية'}</button>
            <button type="button" onClick={() => setIsLoginModalOpen(true)} className="rounded bg-white/10 px-2 py-1 text-[9px] text-white hover:bg-white/20" title={language === 'ar' ? 'تبديل الحساب' : 'Switch account'} aria-label={language === 'ar' ? 'تبديل الحساب' : 'Switch account'}><Users className="inline h-3 w-3" /></button>
          </div>
        </div>
      </header>
      <div className="portal-main">
        <aside className={`portal-sidebar ${sidebarCollapsed ? 'portal-sidebar-collapsed' : ''}`} aria-label={language === 'ar' ? 'القائمة الرئيسية' : 'Main menu'}>
          <button type="button" onClick={() => setSidebarCollapsed(value => !value)} aria-expanded={!sidebarCollapsed} className="portal-side-link"><ChevronRight className="h-4 w-4" />{language === 'ar' ? (sidebarCollapsed ? 'توسيع القائمة' : 'طي القائمة') : (sidebarCollapsed ? 'Expand menu' : 'Collapse menu')}</button>
          <button type="button" onClick={() => { closeAllOverlays(); setActiveTab('schedule'); }} className={`portal-side-link ${activeTab === 'schedule' ? 'active' : ''}`}><Calendar className="h-4 w-4" />{language === 'ar' ? 'التسجيل' : 'Registration'}</button>
          <button type="button" onClick={() => { closeAllOverlays(); setActiveTab('plan'); }} className={`portal-side-link ${activeTab === 'plan' ? 'active' : ''}`}><BookOpen className="h-4 w-4" />{language === 'ar' ? 'الخطة الدراسية' : 'Study plan'}</button>
          <button type="button" onClick={() => { closeAllOverlays(); setIsTranscriptModalOpen(true); }} className="portal-side-link"><FileText className="h-4 w-4" />{language === 'ar' ? 'السجل الأكاديمي' : 'Transcript'}</button>
          <button type="button" onClick={() => { closeAllOverlays(); setIsAiAdvisorOpen(true); }} className="portal-side-link"><Sparkles className="h-4 w-4" />{language === 'ar' ? 'رؤى الخطة' : 'Plan insights'}</button>
          <button type="button" onClick={() => { closeAllOverlays(); setIsVoiceAgentOpen(true); }} className="portal-side-link"><Bot className="h-4 w-4" />{language === 'ar' ? 'المساعد الصوتي زياد' : 'Voice Assistant Ziyad'}</button>
          <div className="portal-sidebar-stats">
            <div className="flex justify-between"><span>{language === 'ar' ? 'السجل التراكمي' : 'Cumulative GPA'}</span><b>{studentTranscript?.cumulativeGpa.toFixed(2) ?? '—'}</b></div>
            <div className="mt-1 flex justify-between"><span>{language === 'ar' ? 'الساعات المكتسبة' : 'Credits earned'}</span><b>{earnedGraduationCredits}</b></div>
            <div className="mt-1 flex justify-between"><span>{language === 'ar' ? 'الساعات المتبقية' : 'Credits remaining'}</span><b>{remainingGraduationCredits}</b></div>
            <button type="button" onClick={handleLogout} className="mt-2 w-full rounded bg-[#dff3ee] py-1 text-[10px] font-bold text-[#08766f]">{language === 'ar' ? 'تسجيل خروج' : 'Sign out'}</button>
          </div>
        </aside>
        <div className="portal-workspace">
          <div className="portal-summary">
            <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
              <div className="flex flex-wrap items-center gap-2 text-[10px]">
                <strong className="text-sm text-[#063b5e]">{totalCredits}</strong>
                <span>{language === 'ar' ? `من ${maxCredits} ساعة معتمدة` : `of ${maxCredits} credits`}</span>
                <div className="hidden sm:block h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full bg-[#00a69c]" style={{ width: `${creditPercent}%` }} />
                </div>
                <button
                  type="button"
                  onClick={() => setIsTranscriptModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#dff3ee] px-2.5 py-0.5 text-[10px] font-bold text-[#08766f] hover:opacity-90 cursor-pointer"
                  title={language === 'ar' ? 'عرض السجل الأكاديمي وساعات التخرج' : 'Open Academic Record & graduation progress'}
                >
                  <GraduationCap className="h-3 w-3 shrink-0" />
                  <span>
                    {language === 'ar'
                      ? `المكتسب ${earnedGraduationCredits}/${statedGraduationCredits} س · المتبقي للتخرج ${remainingGraduationCredits} س`
                      : `Earned ${earnedGraduationCredits}/${statedGraduationCredits} cr · Remaining ${remainingGraduationCredits} cr`}
                  </span>
                </button>
              </div>
              {maxCredits === 11 && (
                <span dir="rtl" className="text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                  {policy.reason}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {!showQuickGuide && activeTab === 'schedule' && (
                <button
                  type="button"
                  onClick={() => handleToggleQuickGuide(true)}
                  className="rounded border border-teal-500/40 bg-[#dff3ee] px-2 py-1 text-[9px] font-bold text-[#08766f] cursor-pointer hover:opacity-90"
                >
                  {language === 'ar' ? 'دليل سريع' : 'Quick guide'}
                </button>
              )}
              <button type="button" onClick={handleClearAll} className="rounded border border-slate-200 px-2 py-1 text-[9px] text-slate-600 cursor-pointer hover:bg-slate-50">{language === 'ar' ? 'مسح الكل' : 'Clear all'}</button>
              <button type="button" onClick={() => setIsConfirmModalOpen(true)} disabled={!enrolledSections.length} className="rounded bg-[#00a69c] px-2.5 py-1 text-[9px] font-bold text-white disabled:opacity-50"><CheckCircle2 className="inline h-3 w-3" /> {language === 'ar' ? 'تأكيد التسجيل' : 'Confirm registration'}</button>
            </div>
          </div>
          <nav aria-label={language === 'ar' ? 'التنقل في البوابة' : 'Portal navigation'} className="portal-nav shrink-0">
            <div className="mx-auto flex items-center justify-between px-3 py-1">
              <div className="flex gap-1">
                <button type="button" onClick={() => setActiveTab('schedule')} className={`px-3 py-1 text-[10px] font-bold ${activeTab === 'schedule' ? 'bg-[#e0f2ef] text-[#03587f]' : 'text-slate-500'}`}><Calendar className="inline h-3 w-3" /> {language === 'ar' ? 'الجدول الدراسي' : 'Weekly schedule'}</button>
                <button type="button" onClick={() => setActiveTab('plan')} className={`px-3 py-1 text-[10px] font-bold ${activeTab === 'plan' ? 'bg-[#e0f2ef] text-[#03587f]' : 'text-slate-500'}`}><BookOpen className="inline h-3 w-3" /> {language === 'ar' ? 'الخطة الدراسية' : 'Study plan'}</button>
              </div>
              <div className="flex gap-1">
                <button type="button" onClick={() => setIsVoiceAgentOpen(true)} className="rounded px-2 py-1 text-[9px] text-[#00a69c] font-semibold hover:bg-slate-50 inline-flex items-center gap-1"><Bot className="inline h-3 w-3" /> {language === 'ar' ? 'المساعد زياد' : 'Assistant Ziyad'}</button>
                <button type="button" onClick={() => setIsAiAdvisorOpen(true)} className="rounded px-2 py-1 text-[9px] text-[#03587f] hover:bg-slate-50"><Sparkles className="inline h-3 w-3" /> {language === 'ar' ? 'رؤى الخطة' : 'Plan insights'}</button>
                <button type="button" onClick={() => setIsTranscriptModalOpen(true)} className="rounded px-2 py-1 text-[9px] text-[#03587f] hover:bg-slate-50"><GraduationCap className="inline h-3 w-3" /> {language === 'ar' ? 'السجل' : 'Transcript'}</button>
              </div>
            </div>
          </nav>
          <div className="portal-view">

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
          {showQuickGuide && (
            <div
              role="region"
              aria-label={language === 'ar' ? 'إرشاد البدء السريع' : 'Quick start onboarding guide'}
              className="mx-3 sm:mx-5 mt-2 rounded-lg border border-teal-500/30 bg-[#dff3ee] px-3 py-1.5 text-[10px] text-[#063b5e] flex flex-wrap items-center justify-between gap-2 shrink-0"
            >
              <div className="flex flex-wrap items-center gap-2 font-medium">
                <span className="inline-flex items-center gap-1 rounded bg-[#08766f] px-2 py-0.5 text-[9px] font-bold text-white">
                  {language === 'ar' ? 'دليل التسجيل السريع' : 'Quick Guide'}
                </span>
                <span>
                  {language === 'ar'
                    ? '1) اختر مقرراً متاحاً من الدليل  ←  2) عاين وأضف للجدول بدون تعارض  ←  3) اسأل زياد عند الشُعب المغلقة'
                    : '1) Filter eligible courses  →  2) Preview & add sections conflict-free  →  3) Ask Ziyad if a section is blocked'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleToggleQuickGuide(false)}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-bold text-[#08766f] hover:bg-teal-900/10 cursor-pointer"
                aria-label={language === 'ar' ? 'إخفاء دليل التسجيل السريع' : 'Dismiss quick guide'}
              >
                <span>{language === 'ar' ? 'إخفاء' : 'Hide'}</span>
                <X className="h-3 w-3" />
              </button>
            </div>
          )}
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
              <span>{language === 'ar' ? 'دليل المقررات' : 'Course catalog'}</span>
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
              <span>{language === 'ar' ? 'الجدول الدراسي' : 'Schedule'}</span>
              {enrolledSections.length > 0 && (
                <span className="text-[10px] bg-emerald-500/30 text-emerald-200 px-1.5 py-0.2 rounded-full font-mono font-bold">
                  {enrolledSections.length}
                </span>
              )}
            </button>
          </div>

          <main className="portal-content flex-1 max-w-[1720px] w-full mx-auto p-3 sm:p-5 flex flex-col lg:flex-row gap-4 overflow-hidden min-h-0">
            {/* Left Column: Course Catalog Drawer */}
            <section className={`portal-catalog-column w-full lg:w-[460px] xl:w-[500px] h-[calc(100vh-190px)] lg:h-[calc(100vh-140px)] shrink-0 flex flex-col min-h-0 ${
              mobileScheduleTab === 'catalog' ? 'block' : 'hidden lg:block'
            }`}>
            <CourseCatalog
              key={currentUser.id}
              language={language}
              courseLevels={courseLevels}
              studentDepartment={currentUser.department}
              courses={courses}
              enrolledSections={enrolledSections}
              getSectionIssue={getSectionIssue}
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
              onOpenOverridePetition={(code, title, crn) => openOverridePetition(code, title, crn)}
            />
          </section>

          {/* Right Column: SIS Weekly Calendar & List View */}
          <section className={`portal-calendar-column flex-1 min-w-0 h-[calc(100vh-190px)] lg:h-[calc(100vh-140px)] flex flex-col min-h-0 ${
            mobileScheduleTab === 'schedule' ? 'block' : 'hidden lg:block'
          }`}>
            <SisCalendarView
              language={language}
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
            language={language}
            planId={planId}
            onSelectPlan={handleSelectPlan}
            route={planRoute}
            onSelectRoute={handleSelectRoute}
            courses={courses}
            enrolledSections={enrolledSections}
            transcript={studentTranscript}
            getSectionIssue={getSectionIssue}
            onSelectSection={handleSelectSection}
            onDropSection={handleDropSection}
            onOpenTranscript={() => setIsTranscriptModalOpen(true)}
          />
        </main>
      )}
          </div>
        </div>
      </div>

      {/* Schedule Verification & Registration Confirmation Modal */}
      <RegistrationConfirmModal
        isOpen={isConfirmModalOpen}
        onClose={() => setIsConfirmModalOpen(false)}
        enrolledSections={enrolledSections}
        totalCredits={totalCredits}
        onConfirmSuccess={handleConfirmSuccess}
        currentUser={currentUser}
        maxCredits={maxCredits}
      />

      {/* UPM Student Portal SSO Login Modal */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onLoginSuccess={handleLoginSuccess}
        currentUser={currentUser}
      />

      {/* Completed Courses Study Plan Modal (المواد المجتازة) */}
      

      {/* Plan insights: priority courses and term offerings (the advisor's chat was merged into Ziyad) */}
      {currentUser && (
        <AiAdvisorDrawer
          isOpen={isAiAdvisorOpen}
          onClose={() => setIsAiAdvisorOpen(false)}
          transcript={studentTranscript}
          activePlan={activeDegreePlan}
          periods={selectedPeriods}
          department={activeDegreePlan.majorCode}
          language={language}
          onOpenOverrideModal={() => {
            setIsAiAdvisorOpen(false);
            openOverridePetition('AI 418');
          }}
          onBrowseCourse={(code) => {
            setActiveTab('schedule');
            setActiveDept(code.split(' ')[0]);
          }}
          onAskZaid={() => setIsVoiceAgentOpen(true)}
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

      {/* Ziyad: floating voice orb that opens into the assistant panel (Alt+V) */}
      <ZiyadAssistant
        isOpen={isVoiceAgentOpen}
        onOpenChange={setIsVoiceAgentOpen}
        appContext={voiceAppContext}
        language={language}
      />
    </div>
  );
}

export default App;
