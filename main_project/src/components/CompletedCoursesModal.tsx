import React, { useState, useMemo, useEffect } from 'react';
import type { StudentTranscript } from '../types/transcript';
import type { StudyPlan, PlanPeriod, PlanRequirement } from '../types/studyPlan';
import { studyPlans } from '../data/studyPlansData';
import { transcriptService } from '../services/transcriptService';
import { normalizeCourseCode } from '../utils/studyPlan';
import {
  CheckSquare,
  Square,
  BookOpen,
  Search,
  CheckCircle2,
  X,
  GraduationCap,
} from 'lucide-react';

import { usePreferences } from '../preferences/usePreferences';

interface CompletedCoursesModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentId: string;
  studentName: string;
  department: string;
  onSave: (transcript: StudentTranscript) => void;
}

export const CompletedCoursesModal: React.FC<CompletedCoursesModalProps> = ({
  isOpen,
  onClose,
  studentId,
  studentName,
  department,
  onSave,
}) => {
  const { t } = usePreferences();
  // 1. Resolve matching study plan for the student's department
  const activePlan: StudyPlan | null = useMemo(() => {
    const dept = (department || 'AI').toUpperCase();
    return (
      studyPlans.find((p) => p.majorCode === dept && p.id === 'ai-v2') ??
      studyPlans.find((p) => p.majorCode === dept) ??
      studyPlans[0] ??
      null
    );
  }, [department]);

  // 2. Local state of selected passed course codes (normalized)
  const [selectedCodes, setSelectedCodes] = useState<Set<string>>(() => {
    const current = transcriptService.getStudentTranscript(studentId, department, studentName);
    const existingMap = transcriptService.getCompletedCoursesMap(current);
    return new Set(existingMap.keys());
  });

  // Synchronize passed courses whenever modal opens
  useEffect(() => {
    if (isOpen) {
      const current = transcriptService.getStudentTranscript(studentId, department, studentName);
      const existingMap = transcriptService.getCompletedCoursesMap(current);
      setSelectedCodes(new Set(existingMap.keys()));
    }
  }, [isOpen, studentId, department, studentName]);
    // Close on Escape key press
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

const [searchQuery, setSearchQuery] = useState('');

  // Extract all valid courses from the study plan
  const allPlanCourses = useMemo(() => {
    if (!activePlan) return [];
    const list: { req: PlanRequirement; period: PlanPeriod }[] = [];
    for (const period of activePlan.periods) {
      for (const req of period.requirements) {
        if (req.code && req.kind === 'course') {
          list.push({ req, period });
        }
      }
    }
    return list;
  }, [activePlan]);

  // Calculate selected total credit hours
  const totalCredits = useMemo(() => {
    let sum = 0;
    for (const { req } of allPlanCourses) {
      if (req.code && selectedCodes.has(normalizeCourseCode(req.code))) {
        sum += req.credits || 0;
      }
    }
    return sum;
  }, [allPlanCourses, selectedCodes]);

  const statedCredits = activePlan?.statedCredits || 132;
  const progressPercent = Math.min(100, Math.round((totalCredits / statedCredits) * 100));

  if (!isOpen || !activePlan) return null;

  // Toggle single course
  const handleToggleCourse = (courseCode: string) => {
    const norm = normalizeCourseCode(courseCode);
    setSelectedCodes((prev) => {
      const next = new Set(prev);
      if (next.has(norm)) {
        next.delete(norm);
      } else {
        next.add(norm);
      }
      return next;
    });
  };

  // Quick preset handlers
  const handleSelectYear1 = () => {
    const next = new Set<string>();
    for (const { req, period } of allPlanCourses) {
      if ((period.level === 1 || period.level === 2) && req.code) {
        next.add(normalizeCourseCode(req.code));
      }
    }
    setSelectedCodes(next);
  };

  const handleSelectYear1And2 = () => {
    const next = new Set<string>();
    for (const { req, period } of allPlanCourses) {
      if ((period.level === 1 || period.level === 2 || period.level === 3 || period.level === 4) && req.code) {
        next.add(normalizeCourseCode(req.code));
      }
    }
    setSelectedCodes(next);
  };

  const handleSelectSenior = () => {
    const next = new Set<string>();
    for (const { req, period } of allPlanCourses) {
      if (period.level && period.level <= 6 && req.code) {
        next.add(normalizeCourseCode(req.code));
      }
    }
    setSelectedCodes(next);
  };

  const handleClearAll = () => {
    setSelectedCodes(new Set());
  };
  // Handle Save
  const handleSaveAndApply = () => {
    try {
      const completedItems: { code: string; title: string; credits: number; periodLabel?: string }[] = [];

      for (const { req, period } of allPlanCourses) {
        if (req.code && selectedCodes.has(normalizeCourseCode(req.code))) {
          completedItems.push({
            code: req.code,
            title: req.title,
            credits: req.credits,
            periodLabel: period.label,
          });
        }
      }

      const updated = transcriptService.setCompletedCourses(
        studentId,
        department,
        studentName,
        completedItems
      );

      onSave(updated);
    } catch (err) {
      console.error('Failed to save completed courses:', err);
    } finally {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden text-slate-800 relative z-10" onClick={(e) => e.stopPropagation()}>
        
        {/* ========================================================================= */}
        {/* MODAL HEADER                                                              */}
        {/* ========================================================================= */}
        <div className="p-5 sm:p-6 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white relative flex-shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onClose();
            }}
            className="absolute top-4 right-4 z-20 p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            title="Close / إغلاق"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
              <GraduationCap className="w-3.5 h-3.5" />
              {activePlan.majorCode} · {activePlan.majorName}
            </span>
            <span className="text-xs text-slate-300">
              Student ID: <strong className="text-white">{studentId}</strong> ({studentName})
            </span>
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-indigo-400" />
            تحديد المواد المجتازة (Completed Courses Setup)
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mt-1">
            اختر المقررات التي أنهيتها في الفصول السابقة ليتم فتح متطلباتها وتحديث خطتك الدراسية للتسجيل فوراً.
          </p>

          {/* Progress Bar & Counter */}
          <div className="mt-4 p-3 bg-white/10 rounded-xl border border-white/10 backdrop-blur-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300 font-black text-sm">
                {progressPercent}%
              </div>
              <div>
                <div className="text-xs text-slate-300 font-medium">إجمالي الساعات المنجزة (Earned Credits)</div>
                <div className="text-sm font-bold text-white">
                  <span className="text-emerald-400 text-base">{totalCredits}</span> / {statedCredits} ساعة معتمدة ({selectedCodes.size} مقرراً)
                </div>
              </div>
            </div>

            {/* Quick Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-slate-300 mr-1 hidden sm:inline">تحديد سريع:</span>
              <button
                type="button"
                onClick={handleSelectYear1}
                className="px-2.5 py-1 text-xs font-semibold rounded-md bg-white/15 hover:bg-white/25 text-white transition-all cursor-pointer"
              >
                السنة 1
              </button>
              <button
                type="button"
                onClick={handleSelectYear1And2}
                className="px-2.5 py-1 text-xs font-semibold rounded-md bg-indigo-500/40 hover:bg-indigo-500/60 text-indigo-100 border border-indigo-400/30 transition-all cursor-pointer"
              >
                سنة 1 + 2 (سارة)
              </button>
              <button
                type="button"
                onClick={handleSelectSenior}
                className="px-2.5 py-1 text-xs font-semibold rounded-md bg-white/15 hover:bg-white/25 text-white transition-all cursor-pointer"
              >
                سنة 3 (خريج)
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="px-2 py-1 text-xs font-medium rounded-md text-rose-300 hover:bg-rose-500/20 transition-all cursor-pointer"
                title="تفريغ التحديد"
              >
                تفريغ
              </button>
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* SEARCH & FILTER BAR                                                       */}
        {/* ========================================================================= */}
        <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center gap-2 flex-shrink-0">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث برمز المادة أو اسمها (e.g. MATH 101, CS 111, AI 418)..."
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
            />
          </div>
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="text-xs text-slate-500 hover:text-slate-800 px-2 py-1"
            >
              مسح
            </button>
          )}
        </div>

        {/* ========================================================================= */}
        {/* PERIODS & COURSES CHECKLIST LIST (Scrollable)                             */}
        {/* ========================================================================= */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-6">
          {activePlan.periods.map((period) => {
            const periodCourses = period.requirements.filter(
              (r) =>
                r.code &&
                r.kind === 'course' &&
                (!searchQuery ||
                  r.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  t(r.title).toLowerCase().includes(searchQuery.toLowerCase()))
            );

            if (periodCourses.length === 0) return null;

            const periodCompletedCount = periodCourses.filter((r) =>
              r.code ? selectedCodes.has(normalizeCourseCode(r.code)) : false
            ).length;

            return (
              <div
                key={period.id}
                className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 hover:bg-slate-50 transition-colors"
              >
                {/* Period Header */}
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center">
                      {period.level || '—'}
                    </span>
                    <h3 className="text-sm font-bold text-slate-800">{period.label}</h3>
                  </div>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-200/70 text-slate-600">
                    {periodCompletedCount} / {periodCourses.length} مواد منجزة
                  </span>
                </div>

                {/* Courses Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {periodCourses.map((req) => {
                    const normCode = normalizeCourseCode(req.code || '');
                    const isChecked = selectedCodes.has(normCode);

                    return (
                      <div
                        key={req.id}
                        onClick={() => req.code && handleToggleCourse(req.code)}
                        className={`flex items-start gap-3 p-3 rounded-lg border text-left transition-all cursor-pointer select-none ${
                          isChecked
                            ? 'bg-emerald-50/80 border-emerald-300 ring-1 ring-emerald-500/20'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="pt-0.5">
                          {isChecked ? (
                            <CheckSquare className="w-5 h-5 text-emerald-600" />
                          ) : (
                            <Square className="w-5 h-5 text-slate-300 hover:text-slate-400" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`text-xs font-black tracking-wide ${
                                isChecked ? 'text-emerald-900' : 'text-slate-800'
                              }`}
                            >
                              {req.code}
                            </span>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              {req.credits} Cr
                            </span>
                          </div>

                          <div
                            className={`text-xs font-medium truncate mt-0.5 ${
                              isChecked ? 'text-emerald-800 font-semibold' : 'text-slate-600'
                            }`}
                            title={req.title}
                          >
                            {req.title}
                          </div>

                          {req.prerequisites && (
                            <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                              <span>متطلب سابق:</span>
                              <span className="font-semibold text-slate-500">{req.prerequisites}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* ========================================================================= */}
        {/* MODAL FOOTER ACTIONS                                                     */}
        {/* ========================================================================= */}
        <div className="p-4 bg-slate-100 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 flex-shrink-0">
          <div className="text-xs text-slate-600">
            تم تحديد <strong className="text-slate-900">{selectedCodes.size}</strong> مقرراً بإجمالي{' '}
            <strong className="text-emerald-700">{totalCredits}</strong> ساعة معتمدة.
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onClose();
              }}
              className="flex-1 sm:flex-none px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              إلغاء / تخطي
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleSaveAndApply();
              }}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-5 py-2 text-xs font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm hover:shadow transition-all cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              حفظ ومتابعة للتسجيل
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
