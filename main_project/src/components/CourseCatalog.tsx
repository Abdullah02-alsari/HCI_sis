import type { DepartmentOption } from '../data/departments';
import {
  KNOWN_DEPARTMENT_NAMES,
  ENGINEERING_CODES,
  COMPUTING_CODES,
  BASE_DEPARTMENT_OPTIONS,
} from '../data/departments';
import React, { useState, useMemo, useEffect } from 'react';
import type { Course, CourseSection, EnrolledSection } from '../types/course';
import { checkCoupledSectionConflict, getPairedSection } from '../utils/conflictDetector';
import { determineOfferingFrequency } from '../utils/courseOffering';
import {
  checkCoursePrerequisites,
  isCourseCompleted,
  getCoursePrerequisites,
} from '../utils/prerequisites';
import {
  Search,
  X,
  ChevronDown,
  ChevronRight,
  BookOpen,
  Clock,
  MapPin,
  User,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Trash2,
  Link2,
  FileText,
  RotateCcw,
  ExternalLink,
  Lock,
} from 'lucide-react';

import type { StudentTranscript } from '../types/transcript';

interface CourseCatalogProps {
  language: 'ar' | 'en';
  courses: Course[];
  enrolledSections: EnrolledSection[];
  onSelectSection: (section: CourseSection, course: Course) => void;
  onDropSection: (crn: string) => void;
  onHoverSection: (section: CourseSection, course: Course) => void;
  onLeaveSection: () => void;
  hoveredSectionCrn: string | null;
  pairedHoveredSectionCrn?: string | null;
  activeDept: string;
  onSelectDept: (dept: string) => void;
  studentDepartment?: string;
  transcript?: StudentTranscript | null;
  onOpenFullPlan?: () => void;
  onOpenOverridePetition?: (courseCode: string, courseTitle: string, crn: string) => void;
}

export type CreditSortOption = 'DEFAULT' | 'LOW_TO_HIGH' | 'HIGH_TO_LOW';
export type TimeFilterOption = 'ALL' | 'MORNING' | 'AFTERNOON' | 'EVENING';

interface CuratedDept {
  code: string;
  name: string;
  label: string;
  isPrimary?: boolean;
}

/**
 * Curates degree-relevant departments based on the student's primary major.
 * Eliminates 25 irrelevant pills (e.g. ME/CE for AI students) while keeping essential degree courses.
 */
const getCuratedDepartments = (studentDept: string): CuratedDept[] => {
  const dept = (studentDept || 'AI').toUpperCase();

  if (dept === 'AI') {
    return [
      { code: 'AI', name: 'Artificial Intelligence', label: 'AI (تخصصي)', isPrimary: true },
      { code: 'CS', name: 'Computer Science', label: 'CS (حاسب)' },
      { code: 'SE', name: 'Software Engineering', label: 'SE (برمجيات)' },
      { code: 'MATH', name: 'Mathematics', label: 'MATH (رياضيات)' },
      { code: 'STAT', name: 'Statistics', label: 'STAT (إحصاء)' },
      { code: 'ISLM', name: 'Islamic Studies', label: 'ISLM (إسلامية)' },
      { code: 'HAL', name: 'Humanities & Languages', label: 'HAL (متطلبات)' },
    ];
  }

  if (dept === 'CS') {
    return [
      { code: 'CS', name: 'Computer Science', label: 'CS (تخصصي)', isPrimary: true },
      { code: 'AI', name: 'Artificial Intelligence', label: 'AI (ذكاء اصطناعي)' },
      { code: 'SE', name: 'Software Engineering', label: 'SE (برمجيات)' },
      { code: 'MATH', name: 'Mathematics', label: 'MATH (رياضيات)' },
      { code: 'STAT', name: 'Statistics', label: 'STAT (إحصاء)' },
      { code: 'ISLM', name: 'Islamic Studies', label: 'ISLM (إسلامية)' },
      { code: 'HAL', name: 'Humanities & Languages', label: 'HAL (متطلبات)' },
    ];
  }

  if (dept === 'SE') {
    return [
      { code: 'SE', name: 'Software Engineering', label: 'SE (تخصصي)', isPrimary: true },
      { code: 'CS', name: 'Computer Science', label: 'CS (حاسب)' },
      { code: 'AI', name: 'Artificial Intelligence', label: 'AI (ذكاء اصطناعي)' },
      { code: 'MATH', name: 'Mathematics', label: 'MATH (رياضيات)' },
      { code: 'STAT', name: 'Statistics', label: 'STAT (إحصاء)' },
      { code: 'ISLM', name: 'Islamic Studies', label: 'ISLM (إسلامية)' },
      { code: 'HAL', name: 'Humanities & Languages', label: 'HAL (متطلبات)' },
    ];
  }

  if (COMPUTING_CODES.has(dept)) {
    return [
      { code: dept, name: KNOWN_DEPARTMENT_NAMES[dept] || dept, label: `${dept} (تخصصي)`, isPrimary: true },
      { code: 'CS', name: 'Computer Science', label: 'CS (حاسب)' },
      { code: 'AI', name: 'Artificial Intelligence', label: 'AI (ذكاء اصطناعي)' },
      { code: 'MATH', name: 'Mathematics', label: 'MATH (رياضيات)' },
      { code: 'STAT', name: 'Statistics', label: 'STAT (إحصاء)' },
      { code: 'ISLM', name: 'Islamic Studies', label: 'ISLM (إسلامية)' },
    ];
  }

  if (ENGINEERING_CODES.has(dept)) {
    return [
      { code: dept, name: KNOWN_DEPARTMENT_NAMES[dept] || dept, label: `${dept} (تخصصي)`, isPrimary: true },
      { code: 'GE', name: 'General Engineering', label: 'GE (هندسة)' },
      { code: 'MATH', name: 'Mathematics', label: 'MATH (رياضيات)' },
      { code: 'PHYS', name: 'Physics', label: 'PHYS (فيزياء)' },
      { code: 'CHEM', name: 'Chemistry', label: 'CHEM (كيمياء)' },
      { code: 'ISLM', name: 'Islamic Studies', label: 'ISLM (إسلامية)' },
    ];
  }

  return [
    { code: dept, name: KNOWN_DEPARTMENT_NAMES[dept] || dept, label: `${dept} (تخصصي)`, isPrimary: true },
    { code: 'MATH', name: 'Mathematics', label: 'MATH (رياضيات)' },
    { code: 'ISLM', name: 'Islamic Studies', label: 'ISLM (إسلامية)' },
    { code: 'HAL', name: 'Humanities & Languages', label: 'HAL (متطلبات)' },
  ];
};

const isSectionInTimeSlot = (sec: CourseSection, filter: TimeFilterOption): boolean => {
  if (!filter || filter === 'ALL') return true;
  if (!sec.startTime || sec.startTime === 'TBA') return false;
  const [h] = sec.startTime.split(':').map(Number);
  if (filter === 'MORNING') return h >= 8 && h < 12;
  if (filter === 'AFTERNOON') return h >= 12 && h < 17;
  if (filter === 'EVENING') return h >= 17;
  return true;
};

export const CourseCatalog: React.FC<CourseCatalogProps> = ({
  language,
  courses,
  enrolledSections,
  onSelectSection,
  onDropSection,
  onHoverSection,
  onLeaveSection,
  hoveredSectionCrn,
  pairedHoveredSectionCrn,
  activeDept,
  onSelectDept,
  studentDepartment = 'AI',
  transcript = null,
  onOpenFullPlan,
  onOpenOverridePetition,
}) => {
  const t = (ar: string, en: string) => language === 'ar' ? ar : en;
  const formatDays = (days: string[]) => days
    .map(day => language === 'ar'
      ? ({ Sunday: 'الأحد', Monday: 'الإثنين', Tuesday: 'الثلاثاء', Wednesday: 'الأربعاء', Thursday: 'الخميس' }[day] || day)
      : day)
    .join(language === 'ar' ? '، ' : ', ');
  const [focusedCourse, setFocusedCourse] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [creditSort, setCreditSort] = useState<CreditSortOption>('DEFAULT');
  const [timeFilter, setTimeFilter] = useState<TimeFilterOption>('ALL');
  const [hidePassed, setHidePassed] = useState<boolean>(true);
  const [hideLocked, setHideLocked] = useState<boolean>(true);
  const [onlyOffered, setOnlyOffered] = useState<boolean>(true);
  const [expandedCourses, setExpandedCourses] = useState<Record<string, boolean>>({});

  // Ensure activeDept defaults to the student's major on load
  useEffect(() => {
    if (!activeDept || activeDept === '') {
      onSelectDept(studentDepartment || 'AI');
    }
  }, [activeDept, studentDepartment, onSelectDept]);

  const effectiveDept = activeDept || studentDepartment || 'AI';

  const curatedDepts = useMemo(() => {
    return getCuratedDepartments(studentDepartment);
  }, [studentDepartment]);

  // All university departments for the "Browse other departments" dropdown
  const departmentOptions = useMemo<DepartmentOption[]>(() => {
    const courseDepts = new Set<string>();
    courses.forEach(c => {
      if (c.department) courseDepts.add(String(c.department).toUpperCase());
    });

    const options: DepartmentOption[] = [...BASE_DEPARTMENT_OPTIONS];
    const addedCodes = new Set<string>(BASE_DEPARTMENT_OPTIONS.map(d => d.code.toUpperCase()));

    courseDepts.forEach(code => {
      if (!addedCodes.has(code)) {
        const name = KNOWN_DEPARTMENT_NAMES[code] || `${code} Department`;
        options.push({
          code,
          name,
          label: `${code} - ${name}`,
        });
        addedCodes.add(code);
      }
    });

    return options.sort((a, b) => a.code.localeCompare(b.code));
  }, [courses]);

  // Non-curated departments for external selection
  const otherDepartments = useMemo(() => {
    const curatedSet = new Set(curatedDepts.map(d => d.code.toUpperCase()));
    return departmentOptions.filter(d => !curatedSet.has(d.code.toUpperCase()));
  }, [departmentOptions, curatedDepts]);

  const isBrowsingOtherDept = useMemo(() => {
    return !curatedDepts.some(d => d.code.toUpperCase() === effectiveDept.toUpperCase());
  }, [curatedDepts, effectiveDept]);

    // Count courses in current department that are already completed in transcript
  const completedInDeptCount = useMemo(() => {
    if (!transcript) return 0;
    const deptCourses = courses.filter(
      (c) => c.department.toUpperCase() === effectiveDept.toUpperCase()
    );
    return deptCourses.filter((c) => isCourseCompleted(c.courseCode, transcript)).length;
  }, [courses, effectiveDept, transcript]);

  const filteredAndSortedCourses = useMemo(() => {
    const selectedDept = effectiveDept;
    if (!selectedDept) return [];

    let result = courses.filter(
      (course) => course.department.toUpperCase() === selectedDept.toUpperCase()
    );
    if (focusedCourse) result = result.filter(course => course.courseCode === focusedCourse);

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (c) =>
          c.courseCode.toLowerCase().includes(q) ||
          c.courseName.toLowerCase().includes(q) ||
          c.sections.some((s) => s.instructor.toLowerCase().includes(q) || s.crn.includes(q))
      );
    }

    // Time filter
    if (timeFilter && timeFilter !== 'ALL') {
      result = result.filter((course) =>
        course.sections.some((sec) => isSectionInTimeSlot(sec, timeFilter))
      );
    }

    // 1. Hide courses already passed/completed in transcript
    if (hidePassed && transcript) {
      result = result.filter(c => !isCourseCompleted(c.courseCode, transcript));
    }

    // 2. Hide courses whose prerequisites are not yet completed
    if (hideLocked && transcript) {
      result = result.filter(c => {
        const check = checkCoursePrerequisites(c.courseCode, transcript);
        return check.isMet;
      });
    }

    // 3. Filter only offered sections if toggled
    if (onlyOffered) {
      result = result.filter(c => c.sections.length > 0);
    }

    // Sort: Offered courses first, then by credit/code
    result = [...result].sort((a, b) => {
      const hasA = a.sections.length > 0 ? 1 : 0;
      const hasB = b.sections.length > 0 ? 1 : 0;
      if (hasA !== hasB) return hasB - hasA;

      if (creditSort === 'LOW_TO_HIGH') {
        return a.credits - b.credits;
      } else if (creditSort === 'HIGH_TO_LOW') {
        return b.credits - a.credits;
      } else {
        return a.courseCode.localeCompare(b.courseCode);
      }
    });

    return result;
  }, [
    courses,
    effectiveDept,
    searchQuery,
    timeFilter,
    creditSort,
    focusedCourse,
    hidePassed,
    hideLocked,
    onlyOffered,
    transcript,
  ]);

  const selectedDeptInfo = useMemo(() => {
    const code = effectiveDept.toUpperCase();
    return {
      code,
      name: KNOWN_DEPARTMENT_NAMES[code] || `${code} Department`,
    };
  }, [effectiveDept]);
  const selectedDepartmentName = language === 'ar'
    ? ({
        AI: 'الذكاء الاصطناعي',
        CS: 'علوم الحاسب',
        SE: 'هندسة البرمجيات',
        MATH: 'الرياضيات',
        STAT: 'الإحصاء',
        ISLM: 'الدراسات الإسلامية',
        HAL: 'العلوم الإنسانية واللغات',
      }[selectedDeptInfo.code] || selectedDeptInfo.name)
    : selectedDeptInfo.name;

  const toggleCourse = (courseCode: string) => {
    setExpandedCourses(prev => ({
      ...prev,
      [courseCode]: !prev[courseCode],
    }));
  };

  const expandAll = () => {
    const allExp: Record<string, boolean> = {};
    filteredAndSortedCourses.forEach(c => (allExp[c.courseCode] = true));
    setExpandedCourses(allExp);
  };

  const collapseAll = () => {
    setExpandedCourses({});
  };

  const hasActiveFilters =
    searchQuery !== '' ||
    timeFilter !== 'ALL' ||
    creditSort !== 'DEFAULT' ||
    !onlyOffered ||
    !hidePassed ||
    !hideLocked;

  return (
    <div className="sis-catalog flex flex-col h-full bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden min-h-0">
      
      {/* Top Banner: Course Catalog Title & Quick Jump to Full Plan */}
      <div className="sis-catalog-header flex items-center justify-between px-3.5 py-2.5 bg-slate-900 text-white shrink-0 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-emerald-400" />
          <h2 className="text-xs sm:text-sm font-bold tracking-tight text-white m-0">
            {t('دليل المقررات', 'Course catalog')}
          </h2>
        </div>
        {onOpenFullPlan && (
                  <button
            type="button"
            onClick={onOpenFullPlan}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:text-emerald-300 hover:bg-white/10 px-2 py-1 rounded transition-colors cursor-pointer"
            title="الانتقال إلى خطة التخصص الدراسية الكاملة"
          >
            <span>{t('خطة التخصص الكاملة', 'Full study plan')}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {focusedCourse && (
        <div className="p-2.5 text-xs bg-emerald-50 flex justify-between items-center gap-2 border-b border-emerald-200 shrink-0">
          <span className="font-bold text-emerald-900">
            {t('تصفح شعب المادة المحددة:', 'Browsing sections for:')} <strong className="text-emerald-950 font-mono">{focusedCourse}</strong>
          </span>
          <button
            type="button"
            onClick={() => setFocusedCourse(null)}
            className="text-xs font-bold underline text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            {t('عرض كافة مواد القسم', 'Show all department courses')}
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* COMPACT & SMART HEADER: ONLY STUDENT-RELEVANT DEPARTMENTS + FILTERS        */}
      {/* ========================================================================= */}
      <div className="sis-catalog-filters bg-slate-50 border-b border-slate-200 p-3 sm:p-3.5 shrink-0 space-y-2.5">
        
        {/* Curated Degree-Relevant Departments Pills */}
        <div className="sis-departments flex flex-wrap items-center gap-1.5">
          {curatedDepts.map((d) => {
            const isActive = effectiveDept.toUpperCase() === d.code.toUpperCase();
            return (
              <button
                key={d.code}
                type="button"
                onClick={() => {
                  onSelectDept(d.code);
                  setFocusedCourse(null);
                  setSearchQuery('');
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-emerald-700 text-white border-emerald-800 shadow-xs ring-1 ring-emerald-600/30'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100 hover:border-slate-300'
                }`}
                title={d.name}
              >
                {d.code}
              </button>
            );
          })}

          {/* Active indicator pill if browsing a non-curated external department */}
          {isBrowsingOtherDept && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-700 text-white border border-amber-800 shadow-xs shrink-0">
              <span>{selectedDeptInfo.code}</span>
              <button
                type="button"
                onClick={() => onSelectDept(studentDepartment || 'AI')}
                className="hover:text-amber-200 p-0.5"
                title={t('العودة لمواد تخصصك', 'Return to your major')}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Browse all university departments compact dropdown */}
          <div className="relative shrink-0">
            <select
              value={isBrowsingOtherDept ? effectiveDept : ''}
              onChange={(e) => {
                if (e.target.value) {
                  onSelectDept(e.target.value);
                  setFocusedCourse(null);
                  setSearchQuery('');
                }
              }}
              className={`appearance-none bg-white border border-slate-300 hover:border-slate-400 text-slate-700 rounded-lg py-1.5 ${language === 'ar' ? 'pr-2.5 pl-7' : 'pl-2.5 pr-7'} text-xs font-semibold shadow-2xs transition-all cursor-pointer`}
              title={t('تصفح باقي أقسام وكليات الجامعة', 'Browse other university departments')}
            >
              <option value="">{t('أقسام أخرى ▼', 'Other departments ▼')}</option>
              {otherDepartments.map((dept) => (
                <option key={dept.code} value={dept.code}>
                  {language === 'ar' ? dept.label : `${dept.code} — ${dept.name}`}
                </option>
              ))}
            </select>
            <div className={`pointer-events-none absolute inset-y-0 ${language === 'ar' ? 'left-0 pl-2' : 'right-0 pr-2'} flex items-center text-slate-400`}>
              <ChevronDown className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>

        {/* Compact Search Bar & Controls Row */}
        <div className="sis-catalog-search flex flex-col items-center gap-2">
          {/* Search Input */}
          <div className="relative flex-1 w-full">
            <Search className={`w-4 h-4 text-slate-400 absolute ${language === 'ar' ? 'right-3' : 'left-3'} top-1/2 -translate-y-1/2 pointer-events-none`} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t(`ابحث في مقررات ${selectedDeptInfo.code} (رمز المقرر أو اسم المدرس)...`, `Search ${selectedDeptInfo.code} courses (code or instructor)...`)}
              aria-label={t('البحث في المقررات', 'Search courses')}
              className={`w-full ${language === 'ar' ? 'pr-9 pl-8' : 'pl-9 pr-8'} py-2 text-xs font-medium rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-white text-slate-900 shadow-2xs`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className={`absolute ${language === 'ar' ? 'left-2.5' : 'right-2.5'} top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5`}
                title="مسح البحث"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Time & Sort Filters + Expand/Collapse in a tight row */}
          <div className="flex items-center gap-1.5 w-full sm:w-auto shrink-0 justify-between sm:justify-start">
            {/* Time Slot Select */}
            <div className="relative flex-1 sm:flex-none">
              <select
                value={timeFilter}
                onChange={(e) => setTimeFilter(e.target.value as TimeFilterOption)}
                className={`w-full sm:w-auto appearance-none rounded-lg border py-1.5 ${language === 'ar' ? 'pr-2.5 pl-6' : 'pl-2.5 pr-6'} text-xs font-semibold shadow-2xs cursor-pointer transition-colors ${
                  timeFilter !== 'ALL'
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold'
                    : 'bg-white border-slate-300 text-slate-700 hover:border-slate-400'
                }`}
                title={t('فلترة حسب وقت المحاضرة', 'Filter by class time')}
              >
                <option value="ALL">{t('كافة الأوقات', 'All times')}</option>
                <option value="MORNING">{t('صباحاً (08–12)', 'Morning (08–12)')}</option>
                <option value="AFTERNOON">{t('بعد الظهر (12–17)', 'Afternoon (12–17)')}</option>
                <option value="EVENING">{t('مساءً (بعد 17)', 'Evening (after 17)')}</option>
              </select>
              <div className={`pointer-events-none absolute inset-y-0 ${language === 'ar' ? 'left-0 pl-1.5' : 'right-0 pr-1.5'} flex items-center text-slate-400`}>
                <ChevronDown className="w-3 h-3" />
              </div>
            </div>

            {/* Sort Credits Select */}
            <div className="relative flex-1 sm:flex-none">
              <select
                value={creditSort}
                onChange={(e) => setCreditSort(e.target.value as CreditSortOption)}
                className={`w-full sm:w-auto appearance-none rounded-lg border py-1.5 ${language === 'ar' ? 'pr-2.5 pl-6' : 'pl-2.5 pr-6'} text-xs font-semibold shadow-2xs cursor-pointer transition-colors ${
                  creditSort !== 'DEFAULT'
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold'
                    : 'bg-white border-slate-300 text-slate-700 hover:border-slate-400'
                }`}
                title={t('ترتيب المقررات حسب الساعات', 'Sort courses by credits')}
              >
                <option value="DEFAULT">{t('الترتيب الافتراضي', 'Default order')}</option>
                <option value="LOW_TO_HIGH">{t('الساعات: الأقل للأعلى', 'Credits: low to high')}</option>
                <option value="HIGH_TO_LOW">{t('الساعات: الأعلى للأقل', 'Credits: high to low')}</option>
              </select>
              <div className={`pointer-events-none absolute inset-y-0 ${language === 'ar' ? 'left-0 pl-1.5' : 'right-0 pr-1.5'} flex items-center text-slate-400`}>
                <ChevronDown className="w-3 h-3" />
              </div>
            </div>

            {/* Expand / Collapse All */}
            <div className="flex items-center gap-1 shrink-0 border-l border-slate-200 pl-1.5">
              <button
                type="button"
                onClick={expandAll}
                className="px-2 py-1 text-[11px] font-bold text-slate-600 hover:text-emerald-700 hover:bg-slate-200/60 rounded transition-colors cursor-pointer"
                title={t('توسيع كافة المقررات', 'Expand all courses')}
              >
                {t('توسيع', 'Expand')}
              </button>
              <button
                type="button"
                onClick={collapseAll}
                className="px-2 py-1 text-[11px] font-bold text-slate-600 hover:text-emerald-700 hover:bg-slate-200/60 rounded transition-colors cursor-pointer"
                title={t('طي كافة المقررات', 'Collapse all')}
              >
                {t('طي', 'Collapse')}
              </button>
            </div>
          </div>
        </div>

        {/* Smart Status & Intelligence Toggles: Hide Completed + Eligible Only + Offered Only */}
        <div className="sis-catalog-options flex items-center justify-between text-xs text-slate-500 pt-0.5 flex-wrap gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-slate-700 ml-1">
              {selectedDepartmentName} ({filteredAndSortedCourses.length} {t('مقرر', 'courses')})
            </span>

            {/* Toggle: Hide Completed Courses */}
            <button
              type="button"
              onClick={() => setHidePassed(prev => !prev)}
              aria-pressed={hidePassed}
              className={`px-2 py-1 rounded-md text-[11px] font-bold transition-all border cursor-pointer flex items-center gap-1 ${
                hidePassed
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300 shadow-2xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
              title={t('إخفاء المقررات التي اجتزتها سابقاً بنجاح', 'Hide courses already completed')}
            >
              <CheckCircle2 className={`w-3 h-3 ${hidePassed ? 'text-emerald-600' : 'text-slate-400'}`} />
              <span>{t('إخفاء المجتازة', 'Hide completed')}</span>
            </button>

            {/* Toggle: Eligible Courses Only (Prerequisites Met) */}
            <button
              type="button"
              onClick={() => setHideLocked(prev => !prev)}
              aria-pressed={hideLocked}
              className={`px-2 py-1 rounded-md text-[11px] font-bold transition-all border cursor-pointer flex items-center gap-1 ${
                hideLocked
                  ? 'bg-indigo-50 text-indigo-900 border-indigo-300 shadow-2xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
              title={t('إخفاء المقررات المقفلة التي لم تجتز متطلباتها السابقة', 'Hide courses with unmet prerequisites')}
            >
              <Lock className={`w-3 h-3 ${hideLocked ? 'text-indigo-600' : 'text-slate-400'}`} />
              <span>{t('المؤهل لها فقط', 'Eligible only')}</span>
            </button>

            {/* Toggle: Show only courses with active sections */}
            <button
              type="button"
              onClick={() => setOnlyOffered(prev => !prev)}
              aria-pressed={onlyOffered}
              className={`px-2 py-1 rounded-md text-[11px] font-bold transition-all border cursor-pointer flex items-center gap-1 ${
                onlyOffered
                  ? 'bg-teal-50 text-teal-800 border-teal-300 shadow-2xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
              title={t('إظهار المقررات التي تحتوي على شُعب مطروحة للتسجيل فقط', 'Show only courses with offered sections')}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${onlyOffered ? 'bg-teal-600' : 'bg-slate-300'}`} />
              <span>{t('الشُعب المطروحة', 'Offered sections')}</span>
            </button>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setTimeFilter('ALL');
                setCreditSort('DEFAULT');
                setOnlyOffered(true);
                setHidePassed(true);
                setHideLocked(true);
              }}
              className="text-xs text-amber-700 hover:text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2 py-0.5 rounded-md font-bold transition-colors cursor-pointer flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              {t('إعادة الضبط', 'Reset filters')}
            </button>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MAIN COURSE LIST: MAXIMUM VERTICAL SPACE, SPACIOUS & HIGH-CONTRAST CARDS  */}
      {/* ========================================================================= */}
      <div className="sis-catalog-list flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-3 bg-slate-50/60">
        {/* Notice when courses are hidden because they were passed */}
        {completedInDeptCount > 0 && hidePassed && filteredAndSortedCourses.length > 0 && (
          <div className="p-2.5 rounded-xl bg-emerald-50/90 border border-emerald-200 text-xs flex items-center justify-between gap-2 shadow-2xs">
            <span className="text-emerald-900 font-medium">
              {t('تم إخفاء', 'Hidden')} <strong>{completedInDeptCount}</strong> {t('مقرر(ات) لاجتيازك إياها مسبقاً في هذا القسم.', 'course(s) already completed in this department.')}
            </span>
            <button
              type="button"
              onClick={() => setHidePassed(false)}
              className="text-emerald-800 font-bold underline hover:text-emerald-950 shrink-0 cursor-pointer"
            >
              {t('إظهارها', 'Show them')}
            </button>
          </div>
        )}

        {filteredAndSortedCourses.length === 0 ? (
          <div className="text-center py-16 text-slate-400">
            <BookOpen className="w-10 h-10 mx-auto text-slate-300 mb-2" />
            {completedInDeptCount > 0 && hidePassed ? (
              <div className="space-y-2">
                <p className="text-sm font-bold text-slate-800">
                  {t('لقد اجتزت مقررات هذا القسم مسبقاً!', 'You have already completed this department’s courses.')}
                </p>
                <p className="text-xs text-slate-500 max-w-[300px] mx-auto leading-relaxed">
                  {t('تم إخفاء', 'Hidden')} <strong>{completedInDeptCount}</strong> {t('مقرر(ات) مجتازة بنجاح في سجلك الأكاديمي.', 'successfully completed course(s) in your academic record.')}
                </p>
                <button
                  type="button"
                  onClick={() => setHidePassed(false)}
                  className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300 transition-all cursor-pointer shadow-2xs"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                  <span>{t('معاينة المقررات المجتازة', 'Show completed courses')}</span>
                </button>
              </div>
            ) : (
              <div>
                <p className="text-sm font-bold text-slate-700">{t('لا توجد مواد مطابقة للبحث', 'No matching courses')}</p>
                <p className="text-xs text-slate-500 mt-1 max-w-[280px] mx-auto">
                  {searchQuery
                    ? t(`لم يتم العثور على مقررات مطابقة لـ "${searchQuery}" في ${selectedDepartmentName}.`, `No courses matching "${searchQuery}" in ${selectedDepartmentName}.`)
                    : t(`لا توجد مواد في ${selectedDepartmentName} تطابق الفلاتر المحددة.`, `No courses in ${selectedDepartmentName} match the selected filters.`)}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setTimeFilter('ALL');
                      setCreditSort('DEFAULT');
                    }}
                    className="mt-3 text-xs font-bold text-emerald-700 hover:text-emerald-800 underline underline-offset-2 cursor-pointer"
                  >
                    {t('مسح الفلاتر والبحث', 'Clear filters and search')}
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          filteredAndSortedCourses.map((course) => {
            const isExpanded = !!expandedCourses[course.courseCode];

            // Prerequisite & completion checks
            const isCompleted = isCourseCompleted(course.courseCode, transcript);
            const prereqResult = checkCoursePrerequisites(course.courseCode, transcript);
            const isEligible = prereqResult.isMet;
            const prereqText = prereqResult.prereqString || getCoursePrerequisites(course.courseCode);

            // Check enrolled sections for this course
            const enrolledInCourse = enrolledSections.filter(
              (sec) => sec.courseCode === course.courseCode
            );
            const isPartiallyEnrolled = enrolledInCourse.length > 0;
            const matchingSlotSections = course.sections.filter((s) =>
              isSectionInTimeSlot(s, timeFilter)
            );
            const freq = determineOfferingFrequency(course.courseCode);

            return (
              <div
                key={course.courseCode}
                className={`bg-white rounded-xl border transition-all shadow-xs ${
                  isPartiallyEnrolled
                    ? 'border-emerald-400 ring-2 ring-emerald-200/70 bg-emerald-50/10'
                    : isExpanded
                    ? 'border-emerald-400 shadow-md ring-1 ring-emerald-300/40'
                    : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
                }`}
              >
                {/* Accordion Card Header - Large, legible, comfortable */}
                <button
                  type="button"
                  onClick={() => toggleCourse(course.courseCode)}
                  className={`w-full ${language === 'ar' ? 'text-right' : 'text-left'} p-3.5 sm:p-4 flex items-start justify-between gap-3 hover:bg-slate-50/80 transition-colors rounded-xl cursor-pointer`}
                >
                  <div className="flex-1 min-w-0">
                    {/* Top Badges Row */}
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className="font-mono font-black text-sm px-2.5 py-1 rounded-lg bg-slate-900 text-white tracking-wide shadow-2xs">
                        {course.courseCode}
                      </span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300">
                        {course.credits} {t('ساعات', 'credits')}
                      </span>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-md border ${
                          freq === 'FALL_ONLY'
                            ? 'bg-amber-100 text-amber-900 border-amber-300'
                            : freq === 'SPRING_ONLY'
                            ? 'bg-purple-100 text-purple-900 border-purple-300'
                            : 'bg-teal-50 text-teal-800 border-teal-200'
                        }`}
                        title={
                          freq === 'FALL_ONLY'
                            ? t('يطرح في فصل الخريف فقط (ترم واحد سنوياً)', 'Offered in fall only')
                            : freq === 'SPRING_ONLY'
                            ? t('يطرح في فصل الربيع فقط (ترم واحد سنوياً)', 'Offered in spring only')
                            : t('متاح في فصلي الخريف والربيع (ترمين)', 'Offered in fall and spring')
                        }
                      >
                        {freq === 'FALL_ONLY'
                          ? t('ترم واحد (خريف)', 'Fall only')
                          : freq === 'SPRING_ONLY'
                          ? t('ترم واحد (ربيع)', 'Spring only')
                          : t('متاح ترمين', 'Two terms')}
                      </span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200">
                        {course.sections.length === 0
                          ? t('لا توجد شعب حالية', 'No sections')
                          : `${course.sections.length} ${t('شعب متاحة', 'sections offered')}`}
                      </span>

                      {timeFilter !== 'ALL' && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-300">
                          {matchingSlotSections.length} {t('تطابق الوقت', 'time match')}
                        </span>
                      )}

                      {isCompleted && (
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          {t('مجتازة مسبقاً', 'Completed')}
                        </span>
                      )}

                      {!isEligible && (
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-rose-50 text-rose-800 border border-rose-300 flex items-center gap-1" title={`المتطلب: ${prereqText}`}>
                          <Lock className="w-3.5 h-3.5 text-rose-600" />
                          {t('غير مؤهل (يتطلب:', 'Prerequisite unmet:')} {prereqResult.missingCodes.join(', ')}{language === 'ar' ? ')' : ''}
                        </span>
                      )}

                      {isPartiallyEnrolled && (
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-emerald-600 text-white shadow-xs inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {t('مسجل في جدولك', 'In your schedule')} ({enrolledInCourse.length})
                        </span>
                      )}
                    </div>

                    {/* Course Title - Big and bold, not truncated! */}
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug m-0">
                      {course.courseName}
                    </h3>
                  </div>

                  <div className="text-slate-400 hover:text-slate-600 pt-1 shrink-0">
                    {isExpanded ? (
                      <ChevronDown className="w-5 h-5 text-emerald-700" />
                    ) : (
                      <ChevronRight className="w-5 h-5" />
                    )}
                  </div>
                </button>

                {/* Expanded Sections Container */}
                {isExpanded && (
                  <div className="border-t border-slate-200 bg-slate-50/70 p-3 sm:p-4 space-y-3">
                    {course.sections.length === 0 ? (
                      <p className="text-xs text-slate-500 p-3 bg-white rounded-lg border border-slate-200 text-center">
                        {t('هذا المقرر مدرج في الخطة الدراسية، ولكن لا توجد شعب مطروحة له في هذا الفصل.', 'This course is in the study plan, but has no sections offered this term.')}
                      </p>
                    ) : (
                      course.sections.map((section) => {
                        const paired = getPairedSection(section, course);
                        const isEnrolled = enrolledSections.some((s) => s.crn === section.crn);
                        const isHovered =
                          hoveredSectionCrn === section.crn ||
                          (Boolean(pairedHoveredSectionCrn) && pairedHoveredSectionCrn === section.crn);
                        const isMatchSlot = isSectionInTimeSlot(section, timeFilter);

                        // Conflict check
                        const conflict = checkCoupledSectionConflict(section, course, enrolledSections);
                        const hasConflict = conflict.hasConflict && !isEnrolled;
                        const isClosed = section.status.toLowerCase() === 'closed';

                        return (
                          <div
                            key={section.crn}
                            onMouseEnter={() => onHoverSection(section, course)}
                            onMouseLeave={onLeaveSection}
                            className={`p-3.5 sm:p-4 rounded-xl border-2 transition-all ${
                              isEnrolled
                                ? 'bg-emerald-50/90 border-emerald-400 ring-2 ring-emerald-200 shadow-sm'
                                : hasConflict && isHovered
                                ? 'bg-red-50 border-red-500 shadow-md'
                                : isHovered
                                ? 'bg-blue-50/90 border-blue-400 shadow-md ring-2 ring-blue-100'
                                : timeFilter !== 'ALL' && isMatchSlot
                                ? 'bg-emerald-50/40 border-emerald-300 shadow-xs'
                                : timeFilter !== 'ALL' && !isMatchSlot
                                ? 'bg-white border-slate-200 opacity-60 hover:opacity-100'
                                : 'bg-white border-slate-200 hover:border-slate-300 shadow-xs'
                            }`}
                          >
                            {/* Top row: Section Code, Type, CRN, Status */}
                            <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-black text-sm text-slate-900 bg-slate-100 px-2.5 py-0.5 rounded-md border border-slate-300">
                                  {section.section}
                                </span>
                                <span
                                  className={`text-xs font-bold px-2 py-0.5 rounded-md border ${
                                    section.type.toLowerCase().includes('lab')
                                      ? 'bg-amber-100 text-amber-900 border-amber-300'
                                      : section.type.toLowerCase().includes('tut')
                                      ? 'bg-purple-100 text-purple-900 border-purple-300'
                                      : 'bg-blue-100 text-blue-900 border-blue-300'
                                  }`}
                                >
                                  {section.type}
                                </span>
                                {paired && (
                                  <span
                                    className="text-xs font-semibold px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200 flex items-center gap-1"
                                    title={`مرتبطة مع ${paired.section} (${paired.type})`}
                                  >
                                    <Link2 className="w-3 h-3" />
                                    مرتبطة مع {paired.section.replace(/-(LEC|TUT|LAB)/i, '')}
                                  </span>
                                )}
                                <span className="font-mono text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                                  CRN: {section.crn}
                                </span>
                              </div>

                              <span
                                className={`text-xs font-bold px-2.5 py-0.5 rounded-md capitalize ${
                                  isClosed
                                    ? 'bg-red-100 text-red-700 border border-red-200'
                                    : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                }`}
                              >
                                {isClosed ? t('مغلقة', 'Closed') : t('متاحة', 'Open')}
                              </span>
                            </div>

                            {/* Section Details: Days & Time, Room, Instructor */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-700 mb-3">
                              <div className="flex items-center gap-2">
                                <Clock className="w-4 h-4 text-emerald-700 shrink-0" />
                                <span className="font-bold text-slate-900 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-200">
                                  {section.days.length > 0 ? formatDays(section.days) : t('الجدول غير محدد', 'Schedule TBA')}
                                  {section.startTime !== 'TBA' && (
                                    <span className="font-mono ml-1 text-emerald-950">
                                      ({section.startTime} - {section.endTime})
                                    </span>
                                  )}
                                </span>
                              </div>

                              <div className="flex items-center gap-2">
                                <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                                <span className="font-medium text-slate-800 truncate">
                                  {t('القاعة:', 'Room:')} <strong>{section.room}</strong>
                                </span>
                              </div>

                              <div className="flex items-center gap-2 sm:col-span-2">
                                <User className="w-4 h-4 text-slate-400 shrink-0" />
                                <span className="font-semibold text-slate-800">
                                  {t('أستاذ المقرر:', 'Instructor:')} <strong>{section.instructor}</strong>
                                </span>
                              </div>

                              {section.notes && (
                                <div className="sm:col-span-2 text-[11px] text-slate-500 italic">
                                  {t('ملاحظة:', 'Note:')} {section.notes}
                                </div>
                              )}
                            </div>

                            {/* Conflict Warning Banner */}
                            {hasConflict && (
                              <div className="mb-3 p-2.5 rounded-lg bg-red-50 border border-red-300 flex items-start gap-2 text-xs text-red-800">
                                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                                <div className="font-semibold leading-relaxed">
                                  {conflict.conflictReason ||
                                    t(`يوجد تعارض في الوقت مع: ${conflict.conflictingCourse} (${conflict.conflictingSection})`, `Time conflict with: ${conflict.conflictingCourse} (${conflict.conflictingSection})`)}
                                </div>
                              </div>
                            )}

                            {/* Action Buttons: Add or Drop */}
                            <div className="space-y-2 pt-1 border-t border-slate-100">
                              {isEnrolled ? (
                                <button
                                  type="button"
                                  onClick={() => onDropSection(section.crn)}
                                  className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-xl text-xs sm:text-sm font-bold bg-red-50 text-red-700 hover:bg-red-100 border border-red-300 transition-all cursor-pointer shadow-2xs"
                                >
                                  <Trash2 className="w-4 h-4" />
                                  <span>
                                    {paired
                                      ? `حذف الشعبة والشعبة المرتبطة (${paired.section.replace(/-(LEC|TUT|LAB)/i, '')})`
                                      : t('حذف الشعبة من جدولك', 'Drop section from schedule')}
                                  </span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={hasConflict || isClosed || isCompleted || !isEligible}
                                  onClick={() => onSelectSection(section, course)}
                                  className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-sm ${
                                    isCompleted
                                      ? 'bg-slate-100 text-slate-500 border border-slate-200 cursor-not-allowed'
                                      : !isEligible
                                      ? 'bg-rose-50 text-rose-700 border border-rose-200 cursor-not-allowed'
                                      : hasConflict
                                      ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                                      : isClosed
                                      ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                                      : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-700/20 active:scale-[0.99] cursor-pointer'
                                  }`}
                                  title={
                                    hasConflict
                                      ? conflict.conflictReason || `تعارض زمني مع ${conflict.conflictingCourse}`
                                      : isClosed
                                       ? t('الشعبة مغلقة', 'Section is closed')
                                      : paired
                                       ? t(`إضافة الشعبة والشعبة المرتبطة ${paired.section} للجدول`, `Add section and paired ${paired.section} to schedule`)
                                       : t('إضافة الشعبة للجدول الدراسي', 'Add section to schedule')
                                  }
                                >
                                  <Plus className="w-4 h-4 stroke-[2.5]" />
                                  <span>
                                    {isCompleted
                                      ? t('تم اجتياز هذا المقرر مسبقاً', 'Course already completed')
                                      : !isEligible
                                      ? t(`مقفلة: يجب اجتياز (${prereqResult.missingCodes.join(', ')}) أولاً`, `Locked: complete (${prereqResult.missingCodes.join(', ')}) first`)
                                      : hasConflict
                                      ? t('لا يمكن الإضافة (يوجد تعارض زمني)', 'Cannot add (time conflict)')
                                      : isClosed
                                      ? t('الشعبة مغلقة', 'Section is closed')
                                      : paired
                                      ? t(`إضافة الشعبة + المختبر المرتبط (${paired.section.replace(/-(LEC|TUT|LAB)/i, '')})`, `Add section + paired lab (${paired.section.replace(/-(LEC|TUT|LAB)/i, '')})`)
                                      : t('إضافة الشعبة إلى الجدول', 'Add section to schedule')}
                                  </span>
                                </button>
                              )}

                              {isClosed && onOpenOverridePetition && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenOverridePetition(
                                      course.courseCode,
                                      course.courseName,
                                      section.crn
                                    )
                                  }
                                  className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 transition-colors cursor-pointer shadow-2xs"
                                  title={t('تقديم طلب استثناء سعة لرئيس القسم', 'Request a capacity override')}
                                >
                                  <FileText className="w-3.5 h-3.5 text-amber-700" />
                                   <span>{t('تقديم طلب استثناء سعة', 'Capacity override petition')}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
