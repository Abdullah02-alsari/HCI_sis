import type { DepartmentOption } from '../data/departments';
import { CORE_GEN_ED_CODES, GENERAL_EDUCATION_SUBJECTS, KNOWN_DEPARTMENT_NAMES, ENGINEERING_SUBJECTS, ENGINEERING_CODES, COMPUTING_SUBJECTS, COMPUTING_CODES, SCIENCE_PREP_SUBJECTS, SCIENCE_PREP_CODES, BASE_DEPARTMENT_OPTIONS } from '../data/departments';
import React, { useState, useMemo } from 'react';
import type { Course, CourseSection, EnrolledSection } from '../types/course';
import { checkCoupledSectionConflict, getPairedSection } from '../utils/conflictDetector';
import { StudyPlanView } from './StudyPlanView';
import { studyPlans } from '../data/studyPlansData';
import type { Transcript } from '../types/transcript';
import { getCourseEligibility, sectionAvailability } from '../utils/eligibility';
import { resolveStudyPlanIdentities } from '../utils/studyPlan';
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
  Filter,
  ArrowUpDown,
  Link2,
  GraduationCap,
  Wrench,
} from 'lucide-react';

interface CourseCatalogProps {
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
  transcript: Transcript | null;
  planId: string;
  onSelectPlan: (id: string) => void;
  planRoute: 'standard' | 'coop';
  onSelectRoute: (route: 'standard' | 'coop') => void;
}

export type CreditSortOption = 'DEFAULT' | 'LOW_TO_HIGH' | 'HIGH_TO_LOW';
export type TimeFilterOption = 'ALL' | 'MORNING' | 'AFTERNOON' | 'EVENING';

/**
 * Checks if a section falls into the designated time-of-day window:
 * - Morning: 08:00 - 12:00 (h >= 8 && h < 12)
 * - Afternoon: 12:00 - 17:00 (h >= 12 && h < 17)
 * - Evening: After 17:00 (h >= 17)
 */
const isSectionInTimeSlot = (sec: CourseSection, filter: TimeFilterOption): boolean => {
  if (!filter || filter === 'ALL') return true;
  if (sec.meetings?.length) return sec.meetings.some(meeting => isSectionInTimeSlot({ ...sec, ...meeting, meetings: undefined }, filter));
  if (!sec.startTime || sec.startTime === 'TBA') return false;
  const [h] = sec.startTime.split(':').map(Number);
  if (filter === 'MORNING') return h >= 8 && h < 12;
  if (filter === 'AFTERNOON') return h >= 12 && h < 17;
  if (filter === 'EVENING') return h >= 17;
  return true;
};

export const CourseCatalog: React.FC<CourseCatalogProps> = ({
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
  transcript, planId, onSelectPlan, planRoute, onSelectRoute,
}) => {
  const [catalogMode, setCatalogMode] = useState<'catalog' | 'plan'>('plan');
  const plan = resolveStudyPlanIdentities(studyPlans, courses).find(item => item.id === planId);
  const [compatibleOnly, setCompatibleOnly] = useState(false);
  const [focusedCourse, setFocusedCourse] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [creditSort, setCreditSort] = useState<CreditSortOption>('DEFAULT');
  const [timeFilter, setTimeFilter] = useState<TimeFilterOption>('ALL');
  const [expandedCourses, setExpandedCourses] = useState<Record<string, boolean>>({});

  const filteredAndSortedCourses = useMemo(() => {
    const selectedDept = activeDept;

    // 1. فلترة حسب القسم
    if (!selectedDept || selectedDept === '') return [];

    let result = courses.filter(
      (course) => course.department.toUpperCase() === selectedDept.toUpperCase()
    );
    if (focusedCourse) result = result.filter(course => course.courseCode === focusedCourse);

    // 2. فلترة البحث النصي (اختياري)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (c) =>
          c.courseCode.toLowerCase().includes(q) ||
          c.courseName.toLowerCase().includes(q) ||
          c.sections.some((s) => s.instructor.toLowerCase().includes(q) || s.crn.includes(q))
      );
    }

    // 3. فلترة الوقت (تعمل بشكل مستقل، إذا كانت All يتم تجاهلها)
    if (timeFilter && timeFilter !== 'ALL') {
      result = result.filter((course) =>
        course.sections.some(sec => isSectionInTimeSlot(sec, timeFilter))
      );
    }

    // 4. ترتيب الساعات (يعمل بشكل مستقل وبدون أي اعتماد على الوقت)
    if (creditSort === 'LOW_TO_HIGH') {
      result = [...result].sort((a, b) => a.credits - b.credits);
    } else if (creditSort === 'HIGH_TO_LOW') {
      result = [...result].sort((a, b) => b.credits - a.credits);
    } else {
      // الترتيب الافتراضي برمز المادة
      result = [...result].sort((a, b) => a.courseCode.localeCompare(b.courseCode));
    }

    return result;
  }, [courses, activeDept, searchQuery, timeFilter, creditSort, focusedCourse]);

  const filteredCourses = filteredAndSortedCourses;

  // Dynamic department options: includes baseline departments plus any additional departments loaded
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

    return options;
  }, [courses]);

  const isEngineeringDept = useMemo(() => {
    return ENGINEERING_CODES.has(activeDept.toUpperCase());
  }, [activeDept]);

  const isComputingDept = useMemo(() => {
    return COMPUTING_CODES.has(activeDept.toUpperCase());
  }, [activeDept]);

  const isSciencePrepDept = useMemo(() => {
    return SCIENCE_PREP_CODES.has(activeDept.toUpperCase());
  }, [activeDept]);

  const isGenEdDept = useMemo(() => {
    return CORE_GEN_ED_CODES.has(activeDept.toUpperCase());
  }, [activeDept]);

  const engineeringOptions = useMemo<DepartmentOption[]>(() => {
    return departmentOptions.filter(d => ENGINEERING_CODES.has(d.code.toUpperCase()));
  }, [departmentOptions]);

  const computingOptions = useMemo<DepartmentOption[]>(() => {
    return departmentOptions.filter(d => COMPUTING_CODES.has(d.code.toUpperCase()));
  }, [departmentOptions]);

  const sciencePrepOptions = useMemo<DepartmentOption[]>(() => {
    return departmentOptions.filter(d => SCIENCE_PREP_CODES.has(d.code.toUpperCase()));
  }, [departmentOptions]);

  const genEdOptions = useMemo<DepartmentOption[]>(() => {
    return departmentOptions.filter(d => CORE_GEN_ED_CODES.has(d.code.toUpperCase()));
  }, [departmentOptions]);

  const otherOptions = useMemo<DepartmentOption[]>(() => {
    return departmentOptions.filter(
      d =>
        !ENGINEERING_CODES.has(d.code.toUpperCase()) &&
        !COMPUTING_CODES.has(d.code.toUpperCase()) &&
        !SCIENCE_PREP_CODES.has(d.code.toUpperCase()) &&
        !CORE_GEN_ED_CODES.has(d.code.toUpperCase())
    );
  }, [departmentOptions]);

  // Selected department details
  const selectedDeptInfo = useMemo(() => {
    return departmentOptions.find(d => d.code.toUpperCase() === activeDept.toUpperCase());
  }, [activeDept, departmentOptions]);

  // Toggle accordion card expansion
  const toggleCourse = (courseCode: string) => {
    setExpandedCourses(prev => ({
      ...prev,
      [courseCode]: !prev[courseCode],
    }));
  };

  // Expand all or collapse all
  const expandAll = () => {
    const allExp: Record<string, boolean> = {};
    filteredCourses.forEach(c => (allExp[c.courseCode] = true));
    setExpandedCourses(allExp);
  };

  const collapseAll = () => {
    setExpandedCourses({});
  };

  const modeTabs = <nav aria-label="Course browsing mode" className="flex gap-1 p-2 border-b border-slate-200 bg-white">
    <button type="button" aria-pressed={catalogMode === 'plan'} onClick={() => setCatalogMode('plan')} className={`flex-1 rounded-md py-2 text-xs font-bold ${catalogMode === 'plan' ? 'bg-emerald-700 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>Major study plans</button>
    <button type="button" aria-pressed={catalogMode === 'catalog'} onClick={() => { setCatalogMode('catalog'); setFocusedCourse(null); }} className={`flex-1 rounded-md py-2 text-xs font-bold ${catalogMode === 'catalog' ? 'bg-emerald-700 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>Course catalog</button>
  </nav>;

  if (catalogMode === 'plan') return <div className="flex flex-col h-full bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
    {modeTabs}
    <StudyPlanView transcript={transcript} planId={planId} onSelectPlan={onSelectPlan} route={planRoute} onSelectRoute={onSelectRoute} courses={courses} enrolledSections={enrolledSections} onBrowseCourse={code => {
      onSelectDept(code.split(' ')[0]);
      setFocusedCourse(code);
      setSearchQuery('');
      setTimeFilter('ALL');
      setCreditSort('DEFAULT');
      setExpandedCourses({ [code]: true });
      setCatalogMode('catalog');
    }} />
  </div>;

  return (
    <div className="flex flex-col h-full bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
      {modeTabs}
      {focusedCourse && <div className="p-2 text-xs bg-emerald-50 flex justify-between items-center gap-2 border-b border-emerald-100">
        <span>Sections for {focusedCourse}</span>
        <button type="button" onClick={() => setFocusedCourse(null)} className="underline text-emerald-800">Show department</button>
      </div>}
      {/* Header: Title & Department Selector */}
      <details open={!focusedCourse} className="border-b border-slate-200 bg-slate-50">
      <summary className="px-4 py-2 text-xs font-semibold cursor-pointer">Browse departments and filters</summary>
      <div className="bg-slate-50 border-b border-slate-200 p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-700" />
            <h2 className="text-base font-bold text-slate-900 m-0">Course Catalog</h2>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            {isEngineeringDept ? (
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded border bg-amber-50 text-amber-800 border-amber-300 flex items-center gap-1 shadow-2xs">
                <Wrench className="w-3 h-3 text-amber-600" />
                College of Engineering
              </span>
            ) : isComputingDept ? (
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded border bg-blue-50 text-blue-800 border-blue-300 flex items-center gap-1 shadow-2xs">
                Computing & IT
              </span>
            ) : isSciencePrepDept ? (
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded border bg-teal-50 text-teal-800 border-teal-300 flex items-center gap-1 shadow-2xs">
                Sciences & Prep
              </span>
            ) : isGenEdDept ? (
              <span className="text-[10.5px] font-bold px-2 py-0.5 rounded border bg-indigo-50 text-indigo-700 border-indigo-200 flex items-center gap-1 shadow-2xs">
                <GraduationCap className="w-3.5 h-3.5 text-indigo-600" />
                Core Gen-Ed
              </span>
            ) : null}
            <span
              className={`text-xs font-semibold px-2 py-0.5 rounded border transition-colors ${
                activeDept
                  ? isEngineeringDept
                    ? 'bg-amber-100 text-amber-900 border-amber-400'
                    : isComputingDept
                    ? 'bg-blue-100 text-blue-900 border-blue-400'
                    : isGenEdDept
                    ? 'bg-indigo-100 text-indigo-800 border-indigo-300'
                    : isSciencePrepDept
                    ? 'bg-teal-100 text-teal-800 border-teal-300'
                    : 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  : 'bg-slate-200 text-slate-600 border-slate-300'
              }`}
            >
              {activeDept ? `${filteredCourses.length} Courses` : 'Department Required'}
            </span>
          </div>
        </div>

        {/* 1. Classic SIS Dropdown Menu for Department / Major Selection */}
        <div className="space-y-1.5 mb-3">
          <label
            htmlFor="department-select"
            className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5"
          >
            <Filter className="w-3.5 h-3.5 text-emerald-700" />
            Select Department / College
          </label>
          <div className="relative">
            <select
              id="department-select"
              value={activeDept}
              onChange={(e) => {
                onSelectDept(e.target.value);
                setFocusedCourse(null);
                setSearchQuery(''); // reset search on department change
              }}
              className="w-full appearance-none bg-white border-2 border-slate-300 hover:border-slate-400 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20 rounded-md py-2 px-3 pr-9 text-xs font-bold text-slate-800 shadow-2xs transition-all cursor-pointer"
            >
              <option value="">Select a Department or College...</option>
              <optgroup label="⚙️ College of Engineering (EE, ME, CE, ARE, GE)">
                {engineeringOptions.map((dept) => (
                  <option key={dept.code} value={dept.code}>
                    {dept.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="💻 College of Computing & IT (SE, CS, AI, FC, IS)">
                {computingOptions.map((dept) => (
                  <option key={dept.code} value={dept.code}>
                    {dept.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="🔬 Sciences & Preparatory Studies (MATH, PHYS, STAT, CHEM, PCOM)">
                {sciencePrepOptions.map((dept) => (
                  <option key={dept.code} value={dept.code}>
                    {dept.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="📚 Core University General Education (HAL, SOC, GED, ISLM)">
                {genEdOptions.map((dept) => (
                  <option key={dept.code} value={dept.code}>
                    {dept.label}
                  </option>
                ))}
              </optgroup>
              {otherOptions.length > 0 && (
                <optgroup label="🏛️ Other University Departments">
                  {otherOptions.map((dept) => (
                    <option key={dept.code} value={dept.code}>
                      {dept.label}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-500">
              <ChevronDown className="w-4 h-4" />
            </div>
          </div>

          {/* Quick Jump for Institutional Colleges and Groups */}
          <div className="space-y-1.5 pt-1.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                <Wrench className="w-3 h-3 text-amber-600" />
                Engineering:
              </span>
              <div className="flex items-center gap-1 flex-wrap">
                {ENGINEERING_SUBJECTS.map((e) => (
                  <button
                    key={e.code}
                    type="button"
                    onClick={() => {
                      onSelectDept(e.code);
                      setFocusedCourse(null);
                      setSearchQuery('');
                    }}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all border cursor-pointer ${
                      activeDept.toUpperCase() === e.code
                        ? 'bg-amber-700 text-white border-amber-800 shadow-2xs'
                        : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-50 hover:border-amber-300'
                    }`}
                    title={e.name}
                  >
                    {e.code}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                Computing:
              </span>
              <div className="flex items-center gap-1 flex-wrap">
                {COMPUTING_SUBJECTS.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => {
                      onSelectDept(c.code);
                      setFocusedCourse(null);
                      setSearchQuery('');
                    }}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all border cursor-pointer ${
                      activeDept.toUpperCase() === c.code
                        ? 'bg-blue-700 text-white border-blue-800 shadow-2xs'
                        : 'bg-white text-blue-800 border-blue-200 hover:bg-blue-50 hover:border-blue-300'
                    }`}
                    title={c.name}
                  >
                    {c.code}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                Sciences & Prep:
              </span>
              <div className="flex items-center gap-1 flex-wrap">
                {SCIENCE_PREP_SUBJECTS.map((s) => (
                  <button
                    key={s.code}
                    type="button"
                    onClick={() => {
                      onSelectDept(s.code);
                      setFocusedCourse(null);
                      setSearchQuery('');
                    }}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all border cursor-pointer ${
                      activeDept.toUpperCase() === s.code
                        ? 'bg-teal-700 text-white border-teal-800 shadow-2xs'
                        : 'bg-white text-teal-800 border-teal-200 hover:bg-teal-50 hover:border-teal-300'
                    }`}
                    title={s.name}
                  >
                    {s.code}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                Core Gen-Ed:
              </span>
              <div className="flex items-center gap-1 flex-wrap">
                {GENERAL_EDUCATION_SUBJECTS.map((g) => (
                  <button
                    key={g.code}
                    type="button"
                    onClick={() => {
                      onSelectDept(g.code);
                      setFocusedCourse(null);
                      setSearchQuery('');
                    }}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-all border cursor-pointer ${
                      activeDept.toUpperCase() === g.code
                        ? 'bg-indigo-600 text-white border-indigo-700 shadow-2xs'
                        : 'bg-white text-indigo-700 border-indigo-200 hover:bg-indigo-50 hover:border-indigo-300'
                    }`}
                    title={g.name}
                  >
                    {g.code}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Search Bar - Active when department is selected */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            disabled={!activeDept}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              activeDept
                ? `Search in ${selectedDeptInfo?.code ?? activeDept} courses (e.g. code, title, CRN)...`
                : 'Select a department above to search courses...'
            }
            className={`w-full pl-9 pr-8 py-2 text-xs rounded-md border transition-all placeholder:text-slate-400 ${
              activeDept
                ? 'bg-white border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 text-slate-900'
                : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
            }`}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter & Sort Controls - Active when department is selected */}
        <div className="grid grid-cols-2 gap-2 mt-2.5">
          {/* Credit Hours Sort */}
          <div>
            <label
              htmlFor="credit-sort-select"
              className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1 flex items-center gap-1"
            >
              <ArrowUpDown className="w-3 h-3 text-emerald-700" />
              Sort Credits
            </label>
            <div className="relative">
              <select
                id="credit-sort-select"
                disabled={!activeDept}
                value={creditSort}
                onChange={(e) => setCreditSort(e.target.value as CreditSortOption)}
                className={`w-full appearance-none rounded-md border py-1.5 pl-2.5 pr-7 text-[11px] font-semibold shadow-2xs transition-all cursor-pointer ${
                  !activeDept
                    ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                    : creditSort !== 'DEFAULT'
                    ? 'bg-emerald-50/70 border-emerald-400 text-emerald-950 font-bold'
                    : 'bg-white border-slate-300 text-slate-700 hover:border-slate-400 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-500'
                }`}
              >
                <option value="DEFAULT">Default (Course Code)</option>
                <option value="LOW_TO_HIGH">Credits: Low to High</option>
                <option value="HIGH_TO_LOW">Credits: High to Low</option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2 text-slate-400">
                <ChevronDown className="w-3.5 h-3.5" />
              </div>
            </div>
          </div>

          {/* Time Slot Filter */}
          <div>
            <label
              htmlFor="time-slot-select"
              className="block text-[10px] font-bold text-slate-600 uppercase tracking-wider mb-1 flex items-center gap-1"
            >
              <Clock className="w-3 h-3 text-emerald-700" />
              Time Slot
            </label>
            <div className="relative">
              <select
                id="time-slot-select"
                disabled={!activeDept}
                value={timeFilter}
                onChange={(e) => setTimeFilter(e.target.value as TimeFilterOption)}
                className={`w-full appearance-none rounded-md border py-1.5 pl-2.5 pr-7 text-[11px] font-semibold shadow-2xs transition-all cursor-pointer ${
                  !activeDept
                    ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
                    : timeFilter !== 'ALL'
                    ? 'bg-emerald-50/70 border-emerald-400 text-emerald-950 font-bold ring-1 ring-emerald-300'
                    : 'bg-white border-slate-300 text-slate-700 hover:border-slate-400 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-500'
                }`}
              >
                <option value="ALL">All Times</option>
                <option value="MORNING">Morning (08:00 - 12:00)</option>
                <option value="AFTERNOON">Afternoon (12:00 - 17:00)</option>
                <option value="EVENING">Evening (After 17:00)</option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2 text-slate-400">
                <ChevronDown className="w-3.5 h-3.5" />
              </div>
            </div>
          </div>
        </div>

        {/* Controls when department is active */}
        {activeDept && (
          <div className="flex items-center justify-between mt-2.5 pt-2 text-[11px] text-slate-500 border-t border-slate-200/80">
            <div className="flex items-center gap-2 truncate">
              <span className="truncate font-semibold text-slate-700">
                {selectedDeptInfo?.name}
              </span>
              {(creditSort !== 'DEFAULT' || timeFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setCreditSort('DEFAULT');
                    setTimeFilter('ALL');
                  }}
                  className="text-[10px] text-amber-700 hover:text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-1.5 py-0.5 rounded font-medium transition-colors cursor-pointer"
                  title="Reset sort and time filters"
                >
                  Reset Filters
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={expandAll}
                className="hover:text-emerald-700 underline underline-offset-2 font-medium cursor-pointer"
              >
                Expand All
              </button>
              <span>•</span>
              <button
                type="button"
                onClick={collapseAll}
                className="hover:text-emerald-700 underline underline-offset-2 font-medium cursor-pointer"
              >
                Collapse All
              </button>
            </div>
          </div>
        )}
      </div>

      </details>
      {/* Main Catalog Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-slate-50/50">
        {/* 2. Empty State behavior: When no department is chosen */}
        {!activeDept ? (
          <div className="flex flex-col items-center justify-center h-full py-16 px-6 text-center">
            <div className="w-14 h-14 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 mb-3 shadow-2xs">
              <BookOpen className="w-7 h-7 text-slate-400" />
            </div>
            <h3 className="text-sm font-bold text-slate-800 mb-1.5">
              No Department Selected
            </h3>
            <p className="text-xs text-slate-500 max-w-[290px] leading-relaxed">
              Please select a department from the dropdown above to view available courses.
            </p>
          </div>
        ) : filteredCourses.length === 0 ? (
          /* Search or filters found no results inside selected department */
          <div className="text-center py-12 text-slate-400">
            <BookOpen className="w-8 h-8 mx-auto text-slate-300 mb-2" />
            <p className="text-xs font-semibold text-slate-600">No matching courses found</p>
            <p className="text-[11px] text-slate-400 mt-1 max-w-[280px] mx-auto">
              {searchQuery
                ? `No courses matched "${searchQuery}" in ${selectedDeptInfo?.name}.`
                : `No courses in ${selectedDeptInfo?.name} match the active filters.`}
            </p>
            {(searchQuery || timeFilter !== 'ALL' || creditSort !== 'DEFAULT') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setTimeFilter('ALL');
                  setCreditSort('DEFAULT');
                }}
                className="mt-3 text-xs font-semibold text-emerald-700 hover:text-emerald-800 underline underline-offset-2 cursor-pointer"
              >
                Clear all filters & search
              </button>
            )}
          </div>
        ) : (
          /* 3. Cascading Display: Courses of selected department */
          filteredCourses.map((course) => {
            const eligibility = getCourseEligibility(course, transcript, plan, planRoute, enrolledSections);
            const isExpanded = !!expandedCourses[course.courseCode];

            // Check if any section of this course is already enrolled
            const enrolledInCourse = enrolledSections.filter(
              sec => sec.courseCode === course.courseCode
            );
            const isPartiallyEnrolled = enrolledInCourse.length > 0;
            const matchingSlotSections = course.sections.filter(s =>
              isSectionInTimeSlot(s, timeFilter)
            );

            return (
              <div
                key={course.courseCode}
                className={`${eligibility.state === 'completed' ? 'bg-emerald-50' : eligibility.state === 'eligible' ? 'bg-white' : 'bg-red-50'} rounded-lg border transition-all ${
                  isPartiallyEnrolled
                    ? 'border-blue-300 ring-1 ring-blue-200 shadow-2xs'
                    : 'border-slate-200 hover:border-slate-300 shadow-2xs'
                }`}
              >
                {/* Accordion Card Header */}
                <button
                  type="button"
                  onClick={() => toggleCourse(course.courseCode)}
                  className="w-full text-left px-3.5 py-3 flex items-start justify-between gap-2 hover:bg-slate-50/80 transition-colors rounded-lg cursor-pointer"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-slate-100 border border-slate-300 text-slate-800">
                        {course.courseCode}
                      </span>
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200 text-slate-700">
                        {course.credits} Cr
                      </span>
                      {CORE_GEN_ED_CODES.has(String(course.department).toUpperCase()) && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                          Gen-Ed Req
                        </span>
                      )}
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                        {course.sections.length === 0 ? 'No current sections' : `${course.sections.length} ${course.sections.length === 1 ? 'Sec' : 'Secs'}`}
                      </span>
                      {timeFilter !== 'ALL' && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-300 capitalize">
                          {matchingSlotSections.length} {timeFilter.toLowerCase()}
                        </span>
                      )}
                      {isPartiallyEnrolled && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          Enrolled ({enrolledInCourse.length})
                        </span>
                      )}
                    </div>
                    <h3 className="text-xs font-semibold text-slate-800 truncate m-0">
                      {course.courseName}
                    </h3>
                    <p className={`text-[11px] mt-1 ${eligibility.state === 'completed' ? 'text-emerald-800' : eligibility.state === 'eligible' ? 'text-slate-600' : 'text-red-700'}`}>{eligibility.reason}</p>
                  </div>

                  <div className="text-slate-400 hover:text-slate-600 pt-1 shrink-0">
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                  </div>
                </button>

                {/* Expanded Sections */}
                {isExpanded && (
                  <div className="border-t border-slate-150 bg-slate-50/70 p-2.5 space-y-2">
                    <label className="flex gap-2 text-xs font-medium p-1"><input type="checkbox" checked={compatibleOnly} onChange={event => setCompatibleOnly(event.target.checked)} />Show only eligible sections that fit my schedule</label>
                    <p className="text-[11px] text-slate-500">Sections that fit appear first. Hover or focus a section to preview its time.</p>
                    {course.sections.length === 0 && <p className="text-xs text-slate-500 p-2">Study-plan course. No sections in the current offering data.</p>}
                    {[...course.sections].sort((a, b) => Number(checkCoupledSectionConflict(a, course, enrolledSections).hasConflict || sectionAvailability(a).state !== 'eligible') - Number(checkCoupledSectionConflict(b, course, enrolledSections).hasConflict || sectionAvailability(b).state !== 'eligible')).filter(section => !compatibleOnly || enrolledSections.some(item => item.crn === section.crn) || (eligibility.state === 'eligible' && sectionAvailability(section).state === 'eligible' && !checkCoupledSectionConflict(section, course, enrolledSections).hasConflict)).map((section) => {
                      const availability = sectionAvailability(section);
                      const sectionEligibility = getCourseEligibility({ ...course, prerequisites: section.prerequisites ?? course.prerequisites }, transcript, plan, planRoute, enrolledSections);
                      const academicBlocked = sectionEligibility.state !== 'eligible';
                      const unavailable = availability.state !== 'eligible';
                      const paired = getPairedSection(section, course);
                      const isEnrolled = enrolledSections.some(s => s.crn === section.crn);
                      const isHovered =
                        hoveredSectionCrn === section.crn ||
                        (Boolean(pairedHoveredSectionCrn) && pairedHoveredSectionCrn === section.crn);
                      const isMatchSlot = isSectionInTimeSlot(section, timeFilter);

                      // Conflict analysis (including coupled co-requisite)
                      const conflict = checkCoupledSectionConflict(section, course, enrolledSections);
                      const hasConflict = conflict.hasConflict && !isEnrolled;

                      // Status check
                      const isClosed = unavailable;

                      return (
                        <div
                          key={section.crn}
                          onMouseEnter={() => onHoverSection(section, course)}
                          onMouseLeave={onLeaveSection}
                          tabIndex={0}
                          onFocus={() => onHoverSection(section, course)}
                          onBlur={onLeaveSection}
                          className={`p-2.5 rounded-md border text-xs transition-all ${
                            eligibility.state === 'completed'
                              ? 'bg-emerald-50 border-emerald-300'
                              : academicBlocked || unavailable || hasConflict
                              ? 'bg-red-50 border-red-200'
                              : isEnrolled
                              ? 'bg-white border-blue-300 ring-1 ring-blue-200'
                              : hasConflict && isHovered
                              ? 'bg-red-50 border-[#ea4335] shadow-xs'
                              : isHovered
                              ? 'bg-blue-50/80 border-blue-400 shadow-xs'
                              : timeFilter !== 'ALL' && isMatchSlot
                              ? 'bg-emerald-50/30 border-emerald-300 shadow-2xs'
                              : timeFilter !== 'ALL' && !isMatchSlot
                              ? 'bg-white border-slate-200 opacity-60 hover:opacity-100'
                              : 'bg-white border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {/* Top row: Section code, Type, CRN, Status */}
                          <div className="flex items-center justify-between gap-1.5 mb-1.5 flex-wrap">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-xs text-slate-900">
                                {section.section}
                              </span>
                              <span
                                className={`text-[10px] font-semibold px-1.5 py-0.2 rounded border ${
                                  section.type.toLowerCase().includes('lab')
                                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                                    : section.type.toLowerCase().includes('tut')
                                    ? 'bg-purple-100 text-purple-900 border-purple-300'
                                    : 'bg-blue-50 text-blue-800 border-blue-200'
                                }`}
                              >
                                {section.type}
                              </span>
                              {paired && (
                                <span
                                  className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-purple-50 text-purple-700 border border-purple-200 flex items-center gap-1"
                                  title={`Coupled with ${paired.section} (${paired.type})`}
                                >
                                  <Link2 className="w-2.5 h-2.5" />
                                  Pairs with {paired.section.replace(/-(LEC|TUT|LAB)/i, '')}
                                </span>
                              )}
                              {timeFilter !== 'ALL' && isMatchSlot && (
                                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-0.5">
                                  <Clock className="w-2.5 h-2.5" />
                                  Matches Time
                                </span>
                              )}
                              {timeFilter !== 'ALL' && !isMatchSlot && (
                                <span className="text-[10px] font-normal px-1.5 py-0.2 rounded bg-slate-100 text-slate-500 border border-slate-200">
                                  Other Time
                                </span>
                              )}
                              <span className="font-mono text-[10px] text-slate-500">
                                CRN: {section.crn}
                              </span>
                            </div>

                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded capitalize ${
                                isClosed
                                  ? 'bg-red-100 text-red-700 border border-red-200'
                                  : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                              }`}
                            >
                              {section.status}
                            </span>
                          </div>

                          {/* Details: Days & Time, Room, Instructor */}
                          <div className="grid grid-cols-1 gap-1 text-[11px] text-slate-600 mb-2">
                            <div className="flex items-center gap-1.5 text-slate-800 font-medium">
                              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>
                                {section.days.length > 0
                                  ? section.days.join(', ')
                                  : 'Schedule TBA'}
                                {section.startTime !== 'TBA' && (
                                  <span className="font-mono font-semibold ml-1 text-slate-900">
                                    ({section.startTime} - {section.endTime})
                                  </span>
                                )}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{section.room}</span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate text-slate-700" title={section.instructor}>
                                {section.instructor}
                              </span>
                            </div>

                            {section.notes && (
                              <div className="text-[10px] text-slate-500 italic mt-0.5">
                                Note: {section.notes}
                              </div>
                            )}
                            <p className={unavailable ? 'text-red-700' : 'text-slate-600'}>{availability.reason}{section.maxSeats != null ? ` / ${section.maxSeats} capacity` : ''}</p>
                            {section.campus && <p>{section.campus}</p>}
                            {section.dates && <p>Meeting dates: {section.dates}</p>}
                            {section.meetings?.slice(1).map((meeting, index) => <div key={index} className="border-t border-slate-200 pt-1"><p className="font-medium">Additional meeting: {meeting.days.join(', ') || 'TBA'} · {meeting.startTime}–{meeting.endTime}</p><p>{meeting.room} · {meeting.instructor}</p>{meeting.dates && <p>{meeting.dates}</p>}</div>)}
                            {section.classComponents && <p>Required components: {section.classComponents}</p>}
                            {section.enrollmentRequirements && <p>SIS requirements: {section.enrollmentRequirements}</p>}
                            {section.description && <details><summary className="cursor-pointer underline">Course description</summary><p className="mt-1 leading-relaxed">{section.description}</p></details>}
                            {academicBlocked && <p className={sectionEligibility.state === 'completed' ? 'text-emerald-800' : 'text-red-700'}>{sectionEligibility.reason}</p>}
                          </div>

                          {/* Dynamic Conflict Warning Banner (shows paired conflict if any) */}
                          {hasConflict && (
                            <div className="mb-2 p-1.5 rounded bg-[#fce8e6] border border-[#ea4335]/30 flex items-start gap-1.5 text-[11px] text-[#b3261e]">
                              <AlertTriangle className="w-3.5 h-3.5 text-[#ea4335] shrink-0 mt-0.5" />
                              <span className="font-medium leading-snug">
                                {conflict.conflictReason || `Conflicts with ${conflict.conflictingCourse} - ${conflict.conflictingSection}`}
                              </span>
                            </div>
                          )}

                          {/* Actions: Select/Add or Drop Button */}
                          <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100">
                            {isEnrolled ? (
                              <button
                                type="button"
                                onClick={() => onDropSection(section.crn)}
                                className="w-full flex items-center justify-center gap-1 py-1 px-2.5 rounded text-xs font-semibold bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{paired ? `Drop Section (+ ${paired.section.replace(/-(LEC|TUT|LAB)/i, '')})` : 'Drop Section'}</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={hasConflict || isClosed || academicBlocked}
                                onClick={() => onSelectSection(section, course)}
                                className={`w-full flex items-center justify-center gap-1 py-1 px-3 rounded text-xs font-bold transition-all ${
                                  academicBlocked || hasConflict
                                    ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                                    : isClosed
                                    ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                                    : 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-xs hover:shadow active:scale-[0.99] cursor-pointer'
                                }`}
                                title={
                                  academicBlocked ? sectionEligibility.reason : hasConflict
                                    ? conflict.conflictReason || `Cannot add: Conflicts with ${conflict.conflictingCourse} - ${conflict.conflictingSection}`
                                    : isClosed
                                    ? 'Section is closed'
                                    : paired
                                    ? `Add ${section.section} and paired ${paired.section} to schedule`
                                    : 'Add section to your weekly schedule'
                                }
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>
                                  {academicBlocked ? eligibility.state === 'completed' ? 'Already passed' : 'Requirements not met' : hasConflict
                                    ? conflict.conflictReason?.startsWith('Cannot add')
                                      ? conflict.conflictReason
                                      : `Conflicts with ${conflict.conflictingCourse} - ${conflict.conflictingSection}`
                                    : isClosed
                                    ? 'Closed'
                                    : paired
                                    ? `Select Section (+ ${paired.section.replace(/-(LEC|TUT|LAB)/i, '')})`
                                    : 'Select Section'}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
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
