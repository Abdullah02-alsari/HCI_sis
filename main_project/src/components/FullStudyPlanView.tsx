import React, { useMemo, useState } from 'react';
import type { Course, CourseSection, EnrolledSection } from '../types/course';
import type { StudentTranscript } from '../types/transcript';
import type { PlanPeriod, PlanRequirement } from '../types/studyPlan';
import { studyPlans } from '../data/studyPlansData';
import { getPlanPeriods, getRequiredCredits, getRequirementCodes, normalizeCourseCode } from '../utils/studyPlan';
import { transcriptService } from '../services/transcriptService';
import { determineOfferingFrequency } from '../utils/courseOffering';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  GraduationCap,
  Layers,
  MapPin,
  Plus,
  Search,
  Trash2,
  User,
  X
} from 'lucide-react';

import { usePreferences } from '../preferences/usePreferences';

interface FullStudyPlanViewProps {
  planId: string;
  onSelectPlan: (id: string) => void;
  route: 'standard' | 'coop';
  onSelectRoute: (route: 'standard' | 'coop') => void;
  courses: Course[];
  enrolledSections: EnrolledSection[];
  transcript: StudentTranscript | null;
  onSelectSection: (section: CourseSection, course: Course) => void;
  onDropSection: (crn: string) => void;
  onOpenTranscript: () => void;
}

export const FullStudyPlanView: React.FC<FullStudyPlanViewProps> = ({
  planId,
  onSelectPlan,
  route,
  onSelectRoute,
  courses,
  enrolledSections,
  transcript,
  onSelectSection,
  onDropSection,
  onOpenTranscript,
}) => {
  const [selectedLevel, setSelectedLevel] = useState<string>('all');
  const { t } = usePreferences();
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'available' | 'not-offered' | 'enrolled'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCourseRequirement, setActiveCourseRequirement] = useState<{
    requirement: PlanRequirement;
    period: PlanPeriod;
  } | null>(null);

  // Active plan lookup
  const plan = studyPlans.find((item) => item.id === planId) ?? studyPlans[0];
  const majorPlans = studyPlans.filter((item) => item.majorCode === plan.majorCode);
  const majors = studyPlans.filter(
    (item, index, all) => all.findIndex((p) => p.majorCode === item.majorCode) === index
  );

  const periods = useMemo(() => getPlanPeriods(plan, route), [plan, route]);
  const totalRequiredCredits = useMemo(() => getRequiredCredits(periods), [periods]);

  // Fast course lookup map
  const courseMap = useMemo(
    () => new Map(courses.map((course) => [normalizeCourseCode(course.courseCode), course])),
    [courses]
  );

  // Evaluate requirements across the degree plan
  const requirementStats = useMemo(() => {
    let completedCredits = 0;
    let enrolledCredits = 0;
    let availableCount = 0;
    let notOfferedCount = 0;

    for (const period of periods) {
      for (const req of period.requirements) {
        const codes = getRequirementCodes(req);
        const resolved = transcriptService.getRequirementStatus(
          codes,
          transcript,
          courseMap,
          enrolledSections
        );

        if (resolved.status === 'completed') {
          completedCredits += req.credits;
        } else if (resolved.status === 'enrolled') {
          enrolledCredits += req.credits;
        } else if (resolved.status === 'available') {
          availableCount++;
        } else if (resolved.status === 'not-offered') {
          notOfferedCount++;
        }
      }
    }

    const completionPercent = totalRequiredCredits > 0
      ? Math.min(100, Math.round((completedCredits / totalRequiredCredits) * 100))
      : 0;

    return {
      completedCredits,
      enrolledCredits,
      availableCount,
      notOfferedCount,
      completionPercent,
    };
  }, [periods, transcript, courseMap, enrolledSections, totalRequiredCredits]);

  // Filter periods and requirements
  const filteredPeriods = useMemo(() => {
    return periods
      .filter((period) => selectedLevel === 'all' || String(period.level) === selectedLevel)
      .map((period) => {
        const filteredReqs = period.requirements.filter((req) => {
          const codes = getRequirementCodes(req);
          const resolved = transcriptService.getRequirementStatus(
            codes,
            transcript,
            courseMap,
            enrolledSections
          );

          // Status filter check
          if (statusFilter !== 'all' && resolved.status !== statusFilter) {
            return false;
          }

          // Search query check
          if (searchQuery.trim()) {
            const query = searchQuery.trim().toLowerCase();
            const textToSearch = [
              req.title,
              t(req.title),
              req.code ?? '',
              ...(req.alternatives ?? []),
              req.prerequisites ?? '',
            ]
              .join(' ')
              .toLowerCase();
            if (!textToSearch.includes(query)) return false;
          }

          return true;
        });

        return { ...period, requirements: filteredReqs };
      })
      .filter((period) => period.requirements.length > 0);
  }, [periods, selectedLevel, statusFilter, searchQuery, transcript, courseMap, enrolledSections, t]);

  // Details for currently selected active course requirement (Drawer modal)
  const activeCourseData = useMemo(() => {
    if (!activeCourseRequirement) return null;
    const { requirement } = activeCourseRequirement;
    const codes = getRequirementCodes(requirement);
    const resolved = transcriptService.getRequirementStatus(
      codes,
      transcript,
      courseMap,
      enrolledSections
    );

    // Find actual offering course if available
    let offeringCourse: Course | undefined = undefined;
    for (const code of codes) {
      const match = courseMap.get(normalizeCourseCode(code));
      if (match && match.sections.length > 0) {
        offeringCourse = match;
        break;
      }
    }

    return {
      requirement,
      codes,
      resolved,
      offeringCourse,
      period: activeCourseRequirement.period,
    };
  }, [activeCourseRequirement, transcript, courseMap, enrolledSections]);

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-100 overflow-hidden">
      {/* Top Banner & Control Deck */}
      <div className="bg-white border-b border-slate-200 px-4 sm:px-8 py-4 sm:py-5 shadow-2xs shrink-0">
        <div className="max-w-[1720px] mx-auto flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="p-2 rounded-xl bg-emerald-800 text-white shadow-xs">
                <BookOpen className="w-5 h-5" />
              </span>
              <div>
                <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                  <span>{plan.majorName} Degree Study Plan</span>
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    {plan.majorCode}
                  </span>
                </h1>
                <p className="text-xs text-slate-500 font-medium">
                  {plan.college} · {plan.version} · {plan.statedCredits ? `${plan.statedCredits} Total Program Credits` : `${totalRequiredCredits} Required Credits`}
                </p>
              </div>
            </div>
          </div>

          {/* Quick Selectors & Transcript Trigger */}
          <div className="study-plan-controls flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
            {/* Major Dropdown */}
            <div className="flex-1 sm:flex-initial">
              <label htmlFor="full-plan-major" className="sr-only">Major</label>
              <select
                id="full-plan-major"
                value={plan.majorCode}
                onChange={(e) => {
                  const targetMajor = e.target.value;
                  const fallbackPlan = studyPlans.find((item) => item.majorCode === targetMajor && item.id === 'ai-v2')
                    ?? studyPlans.find((item) => item.majorCode === targetMajor)!;
                  onSelectPlan(fallbackPlan.id);
                  onSelectRoute('standard');
                }}
                className="w-full sm:w-auto border border-slate-300 rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-slate-800 focus:ring-2 focus:ring-emerald-500 cursor-pointer shadow-2xs"
              >
                {majors.map((item) => (
                  <option key={item.majorCode} value={item.majorCode}>
                    {item.majorName} ({item.majorCode})
                  </option>
                ))}
              </select>
            </div>

            {/* Version Dropdown if multiple */}
            {majorPlans.length > 1 && (
              <div className="flex-1 sm:flex-initial">
                <label htmlFor="full-plan-version" className="sr-only">Plan Version</label>
                <select
                  id="full-plan-version"
                  value={plan.id}
                  onChange={(e) => onSelectPlan(e.target.value)}
                  className="w-full sm:w-auto border border-slate-300 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-emerald-500 cursor-pointer shadow-2xs"
                >
                  {majorPlans.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.version}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Co-op / Standard Route if available */}
            {plan.coop && (
              <div className="flex-1 sm:flex-initial">
                <label htmlFor="full-plan-route" className="sr-only">Study Route</label>
                <select
                  id="full-plan-route"
                  value={route}
                  onChange={(e) => onSelectRoute(e.target.value as 'standard' | 'coop')}
                  className="w-full sm:w-auto border border-slate-300 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:ring-2 focus:ring-emerald-500 cursor-pointer shadow-2xs"
                >
                  <option value="standard">Standard Electives Route</option>
                  <option value="coop">Co-op Internship Route (9 Cr)</option>
                </select>
              </div>
            )}

            {/* View Official Transcript Button */}
            <button
              type="button"
              onClick={onOpenTranscript}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100 transition-colors shadow-2xs cursor-pointer"
            >
              <GraduationCap className="w-3.5 h-3.5 text-amber-600" />
              <span>Official Transcript</span>
              {transcript && (
                <span className="font-mono text-[10px] bg-amber-200/60 px-1 rounded">
                  GPA {transcript.cumulativeGpa.toFixed(2)}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Degree Progress Strip & KPI Badges */}
        <div className="max-w-[1720px] mx-auto mt-4 pt-3 border-t border-slate-150 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 items-center">
          {/* Degree Progress Bar */}
          <div className="col-span-2 sm:col-span-4 lg:col-span-1 pr-0 lg:pr-4">
            <div className="flex justify-between items-center text-xs mb-1">
              <span className="font-semibold text-slate-600">Degree Completion</span>
              <span className="font-mono font-black text-emerald-800">
                {requirementStats.completionPercent}%
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-all duration-500 rounded-full"
                style={{ width: `${requirementStats.completionPercent}%` }}
              />
            </div>
          </div>

          {/* KPI 1: Completed Credits (Green) */}
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'completed' ? 'all' : 'completed')}
            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
              statusFilter === 'completed'
                ? 'bg-emerald-100 border-emerald-500 ring-2 ring-emerald-400'
                : 'bg-emerald-50/80 border-emerald-200 hover:bg-emerald-100/60'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                Completed
              </span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <p className="text-base font-black text-emerald-950 font-mono mt-0.5">
              {requirementStats.completedCredits}{' '}
              <span className="text-xs font-normal text-emerald-700">/ {totalRequiredCredits} Cr</span>
            </p>
          </button>

          {/* KPI 2: Available this Semester (White) */}
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'available' ? 'all' : 'available')}
            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
              statusFilter === 'available'
                ? 'bg-slate-200 border-slate-500 ring-2 ring-slate-400'
                : 'bg-white border-slate-300 hover:bg-slate-50 shadow-2xs'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                Available to Register
              </span>
              <Plus className="w-3.5 h-3.5 text-slate-500" />
            </div>
            <p className="text-base font-black text-slate-900 font-mono mt-0.5">
              {requirementStats.availableCount}{' '}
              <span className="text-xs font-normal text-slate-500">Offered Courses</span>
            </p>
          </button>

          {/* KPI 3: Not Offered this Term (Red) */}
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'not-offered' ? 'all' : 'not-offered')}
            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
              statusFilter === 'not-offered'
                ? 'bg-rose-100 border-rose-500 ring-2 ring-rose-400'
                : 'bg-rose-50/70 border-rose-200 hover:bg-rose-100/60'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-800">
                Not Offered This Term
              </span>
              <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
            </div>
            <p className="text-base font-black text-rose-950 font-mono mt-0.5">
              {requirementStats.notOfferedCount}{' '}
              <span className="text-xs font-normal text-rose-700">Courses (0 Secs)</span>
            </p>
          </button>

          {/* KPI 4: Currently Enrolled (Blue) */}
          <button
            type="button"
            onClick={() => setStatusFilter(statusFilter === 'enrolled' ? 'all' : 'enrolled')}
            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
              statusFilter === 'enrolled'
                ? 'bg-sky-100 border-sky-500 ring-2 ring-sky-400'
                : 'bg-sky-50/80 border-sky-200 hover:bg-sky-100/60'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-800">
                In Schedule
              </span>
              <Calendar className="w-3.5 h-3.5 text-sky-600" />
            </div>
            <p className="text-base font-black text-sky-950 font-mono mt-0.5">
              {requirementStats.enrolledCredits}{' '}
              <span className="text-xs font-normal text-sky-700">Cr Registered</span>
            </p>
          </button>
        </div>

        {/* Color Legend & Search Filters Toolbar */}
        <div className="max-w-[1720px] mx-auto mt-4 pt-3 border-t border-slate-150 flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Interactive Legend Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-slate-700 text-[11px] uppercase tracking-wider mr-1">
              Legend:
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-100/80 border border-emerald-300 text-emerald-900 font-semibold text-[11px]">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0" />
              <span>Green: Completed (From Transcript)</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-slate-300 text-slate-800 font-semibold text-[11px] shadow-2xs">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400 border border-slate-500 shrink-0" />
              <span>White: Available this Semester</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-100/80 border border-rose-300 text-rose-900 font-semibold text-[11px]">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 shrink-0" />
              <span>Red: Not Offered this Term</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sky-100/80 border border-sky-300 text-sky-900 font-semibold text-[11px]">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-600 shrink-0" />
              <span>Blue: Enrolled in Schedule</span>
            </span>
          </div>

          {/* Search & Level Filters */}
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search course code or name..."
                className="w-full border border-slate-300 rounded-lg pl-8 pr-3 py-1.5 text-xs bg-white text-slate-800 focus:ring-2 focus:ring-emerald-500 shadow-2xs"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <select
              aria-label="Filter by academic level"
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-semibold bg-white text-slate-800 shadow-2xs cursor-pointer"
            >
              <option value="all">All Academic Levels</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((lvl) => (
                <option key={lvl} value={lvl}>
                  Level {lvl}
                </option>
              ))}
            </select>

            {statusFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="text-[11px] font-semibold text-emerald-800 hover:underline px-1"
              >
                Clear filter
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main 8-Semester Matrix Grid Canvas */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
        <div className="max-w-[1720px] mx-auto space-y-8">
          {filteredPeriods.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <Layers className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-base font-bold text-slate-800">No study plan courses match your filter</h3>
              <p className="text-xs text-slate-500 mt-1">
                Try resetting your search query, status filter, or level selector above.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedLevel('all');
                  setStatusFilter('all');
                }}
                className="mt-4 px-4 py-2 bg-emerald-700 text-white rounded-lg text-xs font-bold hover:bg-emerald-600 transition-colors cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            filteredPeriods.map((period) => {
              const periodRequiredCredits = getRequiredCredits([period]);
              const periodCompletedCredits = period.requirements.reduce((acc, req) => {
                const codes = getRequirementCodes(req);
                const res = transcriptService.getRequirementStatus(
                  codes,
                  transcript,
                  courseMap,
                  enrolledSections
                );
                return res.status === 'completed' ? acc + req.credits : acc;
              }, 0);

              return (
                <section
                  key={period.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
                >
                  {/* Semester Header */}
                  <div className="bg-slate-50/90 border-b border-slate-200 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-lg bg-slate-800 text-white flex items-center justify-center font-bold text-xs font-mono shadow-2xs">
                        L{period.level}
                      </span>
                      <div>
                        <h2 className="text-sm sm:text-base font-black text-slate-900 tracking-tight">
                          {period.label}
                        </h2>
                        <p className="text-[11px] text-slate-500 font-medium">
                          Academic Level {period.level} · {period.requirements.length} Required Courses
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right text-xs">
                        <span className="font-semibold text-slate-600">
                          {periodCompletedCredits} / {periodRequiredCredits} Cr Completed
                        </span>
                      </div>
                      <div className="w-20 h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full"
                          style={{
                            width: `${
                              periodRequiredCredits > 0
                                ? Math.min(100, (periodCompletedCredits / periodRequiredCredits) * 100)
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Course Cards Grid */}
                  <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3.5">
                    {period.requirements.map((req) => {
                      const codes = getRequirementCodes(req);
                      const resolved = transcriptService.getRequirementStatus(
                        codes,
                        transcript,
                        courseMap,
                        enrolledSections
                      );

                      // Style Card Based on the 4 Defined States
                      let cardStyle = '';
                      let badge = null;

                      if (resolved.status === 'completed') {
                        // GREEN: Completed from transcript
                        cardStyle =
                          'bg-emerald-50/90 border-emerald-400 hover:border-emerald-500 shadow-2xs text-emerald-950';
                        badge = (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-200 text-emerald-900">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Grade {resolved.completedDetails?.grade || 'Passed'}</span>
                          </span>
                        );
                      } else if (resolved.status === 'enrolled') {
                        // BLUE: Currently enrolled in schedule
                        cardStyle =
                          'bg-sky-50 border-sky-400 hover:border-sky-500 shadow-xs ring-2 ring-sky-300 text-sky-950';
                        badge = (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-200 text-sky-900">
                            <Calendar className="w-3 h-3" />
                            <span>In Schedule</span>
                          </span>
                        );
                      } else if (resolved.status === 'available') {
                        // WHITE: Available for registration this semester
                        cardStyle =
                          'bg-white border-slate-300 hover:border-emerald-500 hover:shadow-md text-slate-800 transition-all';
                        badge = (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                            <Plus className="w-3 h-3" />
                            <span>Available</span>
                          </span>
                        );
                      } else {
                        // RED: Not offered this term
                        cardStyle =
                          'bg-rose-50/80 border-rose-300 hover:border-rose-400 text-rose-950';
                        badge = (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-200 text-rose-900">
                            <AlertCircle className="w-3 h-3" />
                            <span>Not Offered</span>
                          </span>
                        );
                      }

                      return (
                        <div
                          key={req.id}
                          onClick={() => setActiveCourseRequirement({ requirement: req, period })}
                          className={`rounded-xl border p-3.5 flex flex-col justify-between transition-all cursor-pointer select-none group relative ${cardStyle}`}
                          role="button"
                          tabIndex={0}
                          aria-label={`View requirement details for ${req.title}`}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setActiveCourseRequirement({ requirement: req, period });
                            }
                          }}
                        >
                          <div>
                            {/* Card Top: Code & Status Badge */}
                            <div className="flex items-start justify-between gap-1.5 mb-2">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono font-bold text-xs tracking-tight">
                                  {req.alternatives?.join(' / ') ?? req.code ?? 'Elective Slot'}
                                </span>
                                {req.code && (
                                  <span
                                    className={`text-[9px] font-bold px-1.5 py-0.2 rounded ${
                                      determineOfferingFrequency(req.code, period.level) === 'BOTH_TERMS'
                                        ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                                        : 'bg-amber-100 text-amber-900 border border-amber-300'
                                    }`}
                                    title={
                                      determineOfferingFrequency(req.code, period.level) === 'BOTH_TERMS'
                                        ? 'متاح في الترمين (خريف وربيع)'
                                        : 'يُطرح في ترم واحد فقط في العام الدراسي'
                                    }
                                  >
                                    {determineOfferingFrequency(req.code, period.level) === 'BOTH_TERMS'
                                      ? 'ترمين'
                                      : 'ترم واحد'}
                                  </span>
                                )}
                              </div>
                              {badge}
                            </div>

                            {/* Course Title */}
                            <h3 className="font-bold text-xs leading-snug line-clamp-2">
                              {req.title}
                            </h3>

                            {/* Prerequisites / Corequisites */}
                            {req.prerequisites && (
                              <p className="text-[10px] opacity-75 mt-1.5 font-medium line-clamp-1">
                                Prereq: {req.prerequisites}
                              </p>
                            )}
                          </div>

                          {/* Card Footer: Credits & Action Pill */}
                          <div className="mt-3 pt-2.5 border-t border-black/5 flex items-center justify-between text-[11px]">
                            <span className="font-bold font-mono opacity-80">{req.credits} Credits</span>
                            <span className="inline-flex items-center gap-1 font-semibold group-hover:underline text-[10px]">
                              <span>
                                {resolved.status === 'available'
                                  ? 'Register'
                                  : resolved.status === 'enrolled'
                                  ? 'Manage'
                                  : resolved.status === 'completed'
                                  ? 'View Grade'
                                  : 'Details'}
                              </span>
                              <ChevronRight className="w-3 h-3 opacity-60" />
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* INTERACTIVE COURSE DETAIL & REGISTRATION DRAWER MODAL                     */}
      {/* Enables user to select from study plan itself and enroll in sections       */}
      {/* ========================================================================= */}
      {activeCourseData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/65 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className="bg-white w-full max-w-2xl max-h-[90vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-200"
            role="dialog"
            aria-modal="true"
            aria-labelledby="course-drawer-title"
          >
            {/* Drawer Header */}
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <span className="p-2 rounded-xl bg-emerald-700 text-white">
                  <BookOpen className="w-5 h-5" />
                </span>
                <div>
                  <h3 id="course-drawer-title" className="text-base font-black tracking-tight text-white flex items-center gap-2">
                    <span>{activeCourseData.requirement.code ?? activeCourseData.requirement.title}</span>
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-emerald-300">
                      {activeCourseData.requirement.credits} Credits
                    </span>
                  </h3>
                  <p className="text-xs text-slate-300 font-medium">
                    {activeCourseData.requirement.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveCourseRequirement(null)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                aria-label="Close dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Body Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs text-slate-700">
              {/* Status Alert Banner */}
              {activeCourseData.resolved.status === 'completed' && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-sm text-emerald-900">Requirement Completed</h4>
                    <p className="mt-0.5">
                      You completed this course in{' '}
                      <strong>{activeCourseData.resolved.completedDetails?.term}</strong> with grade{' '}
                      <strong className="font-mono text-emerald-700 text-sm">
                        {activeCourseData.resolved.completedDetails?.grade}
                      </strong>{' '}
                      ({activeCourseData.resolved.completedDetails?.points.toFixed(2)} Points).
                    </p>
                  </div>
                </div>
              )}

              {activeCourseData.resolved.status === 'enrolled' && (
                <div className="p-4 rounded-xl bg-sky-50 border border-sky-300 text-sky-950 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <Calendar className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-bold text-sm text-sky-900">Currently in your Schedule</h4>
                      <p className="mt-0.5">
                        Enrolled section: <strong>{activeCourseData.resolved.enrolledSection?.section}</strong> (CRN:{' '}
                        <span className="font-mono font-bold">{activeCourseData.resolved.enrolledSection?.crn}</span>).
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (activeCourseData.resolved.enrolledSection) {
                        onDropSection(activeCourseData.resolved.enrolledSection.crn);
                      }
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-red-600 hover:bg-red-500 text-white rounded-lg transition-colors cursor-pointer shadow-xs"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Drop Section</span>
                  </button>
                </div>
              )}

              {activeCourseData.resolved.status === 'not-offered' && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-sm text-rose-900">Not Offered this Semester</h4>
                    <p className="mt-0.5">
                      This course belongs to your official degree study plan, but has{' '}
                      <strong>0 active sections scheduled</strong> in the current Fall 2026 course offerings catalog.
                      It will become available in its respective scheduled academic term.
                    </p>
                  </div>
                </div>
              )}

              {activeCourseData.resolved.status === 'available' && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-950 flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-sm text-emerald-900">Available for Registration</h4>
                    <p className="mt-0.5">
                      Open sections are scheduled this semester! You can register directly from the list below.
                    </p>
                  </div>
                </div>
              )}

              {/* Requirement Details Grid */}
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="text-slate-500 font-semibold text-[10px] uppercase tracking-wider">
                    Academic Level
                  </span>
                  <p className="font-bold text-slate-800 mt-0.5">
                    Level {activeCourseData.period.level} ({activeCourseData.period.label})
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 font-semibold text-[10px] uppercase tracking-wider">
                    Credit Value
                  </span>
                  <p className="font-bold text-slate-800 mt-0.5">
                    {activeCourseData.requirement.credits} Academic Credit Hours
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 font-semibold text-[10px] uppercase tracking-wider">
                    Prerequisites
                  </span>
                  <p className="font-medium text-slate-800 mt-0.5">
                    {activeCourseData.requirement.prerequisites || 'None'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 font-semibold text-[10px] uppercase tracking-wider">
                    Co-requisites
                  </span>
                  <p className="font-medium text-slate-800 mt-0.5">
                    {activeCourseData.requirement.corequisites || 'None'}
                  </p>
                </div>
              </div>

              {/* Offering Sections Table / Cards if Available */}
              {activeCourseData.offeringCourse && activeCourseData.offeringCourse.sections.length > 0 ? (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                      <Layers className="w-4 h-4 text-emerald-700" />
                      <span>Current Semester Offering Sections</span>
                    </h4>
                    <span className="text-[11px] text-slate-500 font-medium">
                      {activeCourseData.offeringCourse.sections.length} Section(s) Found
                    </span>
                  </div>

                  <div className="space-y-2">
                    {activeCourseData.offeringCourse.sections.map((section) => {
                      const isEnrolled = enrolledSections.some((s) => s.crn === section.crn);
                      const isClosed = section.status.toLowerCase() === 'closed';

                      return (
                        <div
                          key={section.crn}
                          className={`p-3.5 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 transition-colors ${
                            isEnrolled
                              ? 'bg-sky-50 border-sky-300'
                              : isClosed
                              ? 'bg-slate-50 border-slate-200 opacity-60'
                              : 'bg-white border-slate-200 hover:border-slate-300 shadow-2xs'
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-xs text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                                CRN {section.crn}
                              </span>
                              <span className="font-semibold text-slate-800 text-xs">
                                {section.section} · {section.type}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${
                                  isClosed ? 'bg-red-100 text-red-800' : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {section.status}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-3 text-slate-600 text-[11px]">
                              <span className="flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5 text-slate-400" />
                                {section.days && section.days.length > 0
                                  ? `${section.days.join(', ')} · ${section.startTime} - ${section.endTime}`
                                  : 'TBA Schedule'}
                              </span>
                              {section.instructor && section.instructor !== 'TBA' && (
                                <span className="flex items-center gap-1">
                                  <User className="w-3.5 h-3.5 text-slate-400" />
                                  {section.instructor}
                                </span>
                              )}
                              {section.room && section.room !== 'TBA' && (
                                <span className="flex items-center gap-1">
                                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                                  Room {section.room}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="shrink-0 w-full sm:w-auto">
                            {isEnrolled ? (
                              <button
                                type="button"
                                onClick={() => onDropSection(section.crn)}
                                className="w-full sm:w-auto px-3.5 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-500 text-white transition-colors cursor-pointer"
                              >
                                Drop
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isClosed}
                                onClick={() => {
                                  if (activeCourseData.offeringCourse) {
                                    onSelectSection(section, activeCourseData.offeringCourse);
                                  }
                                }}
                                className={`w-full sm:w-auto px-4 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shadow-xs ${
                                  isClosed
                                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                                    : 'bg-emerald-600 hover:bg-emerald-500 text-white active:scale-95'
                                }`}
                              >
                                {isClosed ? 'Closed' : '+ Add to Schedule'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Drawer Footer */}
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-500">
                Course Requirement ID: <span className="font-mono">{activeCourseData.requirement.id}</span>
              </span>
              <button
                type="button"
                onClick={() => setActiveCourseRequirement(null)}
                className="px-4 py-1.5 bg-slate-800 text-white rounded-lg text-xs font-semibold hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
