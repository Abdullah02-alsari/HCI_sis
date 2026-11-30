import React, { useEffect, useMemo, useState } from 'react';
import type { EnrolledSection, CourseSection, Course, ConflictResult, CalendarPreviewState } from '../types/course';
import { timeToMinutes } from '../utils/conflictDetector';
import {
  Calendar as CalendarIcon,
  List as ListIcon,
  AlertTriangle,
  Trash2,
  Clock,
  MapPin,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
} from 'lucide-react';

interface SisCalendarViewProps {
  language: 'ar' | 'en';
  enrolledSections: EnrolledSection[];
  preview: CalendarPreviewState | null;
  onDropSection: (crn: string) => void;
  viewMode: 'calendar' | 'list';
  onViewModeChange: (mode: 'calendar' | 'list') => void;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'] as const;
type DayName = typeof DAYS[number];

export const SisCalendarView: React.FC<SisCalendarViewProps> = ({
  language,
  enrolledSections,
  preview,
  onDropSection,
  viewMode,
  onViewModeChange,
}) => {
  const t = (ar: string, en: string) => language === 'ar' ? ar : en;
  const [showEveningHours, setShowEveningHours] = useState(false);
  const [showDisplayOptions, setShowDisplayOptions] = useState(false);
  const [viewportHeight, setViewportHeight] = useState(() => window.innerHeight);
  useEffect(() => {
    const resize = () => setViewportHeight(window.innerHeight);
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);
  // Mobile Schedule View State
  const [mobileScheduleMode, setMobileScheduleMode] = useState<'cards' | 'grid' | 'list'>('cards');
  const [mobileDay, setMobileDay] = useState<DayName | 'All'>('All');


  // SIS Display Preferences
  const [showAmPm, setShowAmPm] = useState(false);
  const [showClassTitle, setShowClassTitle] = useState(false);
  const [showInstructors, setShowInstructors] = useState(false);

  // Day Filters (Academic week: Sunday - Thursday, all checked by default)
  const [visibleDays, setVisibleDays] = useState<Record<DayName, boolean>>({
    Sunday: true,
    Monday: true,
    Tuesday: true,
    Wednesday: true,
    Thursday: true,
  });

  // Active days dynamically filtered (Order: Sunday -> Thursday)
  const activeDays = useMemo(() => {
    return DAYS.filter(day => visibleDays[day]);
  }, [visibleDays]);

  const dayLabel = (day: DayName) => {
    if (language === 'en') return day;
    return day === 'Sunday' ? 'الأحد' : day === 'Monday' ? 'الإثنين' : day === 'Tuesday' ? 'الثلاثاء' : day === 'Wednesday' ? 'الأربعاء' : 'الخميس';
  };

  const toggleDay = (day: DayName) => {
    setVisibleDays(prev => ({
      ...prev,
      [day]: !prev[day],
    }));
  };

  // Check if any enrolled section or active preview has classes after 18:00
  const hasEveningClasses = useMemo(() => {
    const checkSec = (s: CourseSection) => {
      const endMin = timeToMinutes(s.endTime);
      return endMin > 18 * 60;
    };
    if (enrolledSections.some(checkSec)) return true;
    if (preview && (checkSec(preview.section) || (preview.paired && checkSec(preview.paired.section)))) return true;
    return false;
  }, [enrolledSections, preview]);

  // If evening classes exist or toggle is enabled, extend grid to 21:00
  const startHour = 8;
  const endHour = hasEveningClasses || showEveningHours ? 21 : 18;
  const totalHours = endHour - startHour;

  // Dynamic Hour Row Height based on display preferences:
  // - Minimal mode (neither Class Title nor Instructor enabled): 56px
  // - Intermediate mode (either Class Title OR Instructor enabled): 78px
  // - Detailed mode (both Class Title AND Instructor enabled): 98px
  const isDetailedMode = showClassTitle && showInstructors;
  const isIntermediateMode = (showClassTitle || showInstructors) && !isDetailedMode;

  const hourHeight = useMemo(() => {
    if (isDetailedMode) return 98;
    if (isIntermediateMode) return 78;
    return Math.round(Math.max(25, Math.min(56, (viewportHeight - 190) / 10)));
  }, [isDetailedMode, isIntermediateMode, viewportHeight]);

  const totalGridHeight = totalHours * hourHeight;
  const TOP_PADDING = 20; // px top breathing room so 08:00 row is never cut off
  const BOTTOM_PADDING = 20; // px bottom margin
  const timeColWidth = showAmPm ? '48px' : '34px';

  // Generate hour labels: 08:00, 09:00, ... up to endHour
  const hourSlots = useMemo(() => {
    const slots: number[] = [];
    for (let h = startHour; h <= endHour; h++) {
      slots.push(h);
    }
    return slots;
  }, [startHour, endHour]);

  // Format hour label with 24h or 12h AM/PM according to preference
  const formatHourLabel = (hour: number) => {
    if (!showAmPm) {
      const hStr = hour.toString().padStart(2, '0');
      return `${hStr}:00`;
    }
    const period = hour >= 12 ? 'PM' : 'AM';
    const h12 = hour % 12 === 0 ? 12 : hour % 12;
    return `${h12}:00 ${period}`;
  };

  // Helper to compute block top and height in px with top padding offset
  const computeBlockStyle = (startTime: string, endTime: string) => {
    const startMin = timeToMinutes(startTime);
    const endMin = timeToMinutes(endTime);
    if (startMin < 0 || endMin < 0) return null;

    const baseMin = startHour * 60;
    const topPx = TOP_PADDING + ((startMin - baseMin) / 60) * hourHeight;
    const heightPx = Math.max(((endMin - startMin) / 60) * hourHeight, 26);

    return {
      top: `${topPx}px`,
      height: `${heightPx}px`,
    };
  };

  return (
    <div className="sis-calendar flex flex-col h-full bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
      {/* Mobile-Only Intuitive View Switcher & Day Tabs (Hidden on Desktop) */}
      <div className="md:hidden bg-slate-900 text-white p-3 border-b border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
            <CalendarIcon className="w-4 h-4 text-emerald-400" />
            {t('جدول المحاضرات', 'Class schedule')}
          </span>
          <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-2 py-0.5 rounded-full font-bold">
            {enrolledSections.length} {t('شعب مسجلة', 'sections enrolled')}
          </span>
        </div>

        {/* View Mode Switcher on Mobile: Cards vs Grid vs List */}
        <div className="flex items-center bg-slate-800/90 rounded-lg p-1 border border-slate-700/60 text-xs">
          <button
            type="button"
            onClick={() => setMobileScheduleMode('cards')}
            className={`flex-1 py-1.5 px-2 rounded-md font-bold text-[11px] transition-all flex items-center justify-center gap-1 cursor-pointer ${
              mobileScheduleMode === 'cards'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>{t('بطاقات يومية', 'Day cards')}</span>
          </button>
          <button
            type="button"
            className={`flex-1 py-1.5 px-2 rounded-md font-bold text-[11px] transition-all flex items-center justify-center gap-1 cursor-pointer ${
              mobileScheduleMode === 'grid'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
            onClick={() => {
              setMobileScheduleMode('grid');
              onViewModeChange('calendar');
            }}
          >
            <span>{t('الشبكة', 'Grid')}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileScheduleMode('list');
              onViewModeChange('list');
            }}
            className={`flex-1 py-1.5 px-2 rounded-md font-bold text-[11px] transition-all flex items-center justify-center gap-1 cursor-pointer ${
              mobileScheduleMode === 'list'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <span>{t('قائمة', 'List')}</span>
          </button>
        </div>

        {/* Day Filter Pills for Cards Mode */}
        {mobileScheduleMode === 'cards' && (
          <div className="flex items-center gap-1 overflow-x-auto pb-1 pt-0.5 scrollbar-none text-[11px]">
            <button
              type="button"
              onClick={() => setMobileDay('All')}
              className={`px-2.5 py-1 rounded-full font-bold shrink-0 transition-colors cursor-pointer ${
                mobileDay === 'All'
                  ? 'bg-emerald-500 text-white'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {t('جميع الأيام', 'All days')}
            </button>
            {DAYS.map((day) => {
              const dayAr = dayLabel(day);
              const dayCount = enrolledSections.filter(s => s.days.includes(day)).length;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setMobileDay(day)}
                  className={`px-2.5 py-1 rounded-full font-semibold shrink-0 transition-colors flex items-center gap-1 cursor-pointer ${
                    mobileDay === day
                      ? 'bg-emerald-500 text-white font-bold'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <span>{dayAr}</span>
                  {dayCount > 0 && (
                    <span className="w-4 h-4 rounded-full bg-white/20 text-[9px] flex items-center justify-center">
                      {dayCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Header with Visual Parity: "My Class Schedule" & Radio buttons */}
      <div className="sis-calendar-header hidden md:flex bg-slate-50 border-b border-slate-200 px-5 py-3.5 flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <CalendarIcon className="w-5 h-5 text-slate-700" />
          <h2 className="text-base font-bold text-slate-900 tracking-tight m-0">
            {t('جدولي الدراسي', 'My class schedule')}
          </h2>
          <span className="text-xs bg-slate-200 text-slate-700 font-medium px-2 py-0.5 rounded">
            {t('الفصل الدراسي الأول 2026–2027', 'Fall semester 2026–2027')}
          </span>
        </div>

        <div className="flex items-center gap-5 text-sm">
          <button type="button" onClick={() => setShowDisplayOptions(value => !value)} aria-expanded={showDisplayOptions} className="sis-display-toggle flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs">
            <SlidersHorizontal className="h-3 w-3" />{t('خيارات العرض', 'Display options')}
          </button>
          {/* Radio Buttons for View Switcher */}
          <div className="flex items-center gap-4 bg-white border border-slate-300 rounded px-3 py-1 shadow-2xs">
            <label className="flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-slate-700 hover:text-slate-900">
              <input
                type="radio"
                name="scheduleViewMode"
                value="list"
                checked={viewMode === 'list'}
                onChange={() => onViewModeChange('list')}
                className="w-3.5 h-3.5 text-emerald-600 focus:ring-emerald-500 border-slate-300"
              />
              <ListIcon className="w-3.5 h-3.5" />
              {t('قائمة', 'List view')}
            </label>

            <label className="flex items-center gap-1.5 cursor-pointer text-xs font-semibold text-slate-700 hover:text-slate-900">
              <input
                type="radio"
                name="scheduleViewMode"
                value="calendar"
                checked={viewMode === 'calendar'}
                onChange={() => onViewModeChange('calendar')}
                className="w-3.5 h-3.5 text-emerald-600 focus:ring-emerald-500 border-slate-300"
              />
              <CalendarIcon className="w-3.5 h-3.5" />
              {t('الجدول الأسبوعي', 'Weekly calendar')}
            </label>
          </div>

          {viewMode === 'calendar' && showDisplayOptions && (
            <button
              type="button"
              onClick={() => setShowEveningHours(prev => !prev)}
              className="text-xs text-slate-600 hover:text-slate-900 flex items-center gap-1 bg-slate-100 hover:bg-slate-200 px-2 py-1 rounded transition-colors"
              title={t('توسيع ساعات المساء (18:00–21:00)', 'Toggle evening hours (18:00–21:00)')}
            >
              {endHour > 18 ? (
                <>
                  <ChevronUp className="w-3 h-3" /> {t('إخفاء الفترة المسائية (18:00–21:00)', 'Hide evening (18:00–21:00)')}
                </>
              ) : (
                <>
                  <ChevronDown className="w-3 h-3" /> {t('عرض الفترة المسائية (18:00–21:00)', 'Show evening (18:00–21:00)')}
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <div className="sis-selected-courses">
        <span>{t('المقررات المسجلة:', 'Enrolled courses:')}</span>
        {[...new Set(enrolledSections.map(section => section.courseCode))].map(code => {
          const section = enrolledSections.find(item => item.courseCode === code && item.type === 'Lecture')
            ?? enrolledSections.find(item => item.courseCode === code)!;
          return <button key={code} type="button" onClick={() => onDropSection(section.crn)} title={`${t('حذف', 'Drop')} ${code}`}><span dir="ltr">{code}</span><span aria-hidden="true">×</span></button>;
        })}
      </div>

      {/* Classic SIS Display Preferences & Day Filters Bar */}
      {viewMode === 'calendar' && showDisplayOptions && (
        <div className="hidden md:block bg-slate-50 border-b border-slate-200 px-5 py-2.5 text-slate-700 select-none">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 text-xs max-w-3xl">
            {/* Column 1 (Display options) */}
            <div className="space-y-1">
              <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                <SlidersHorizontal className="w-3 h-3 text-slate-400" />
                {t('خيارات العرض', 'Display options')}
              </span>
              <label className="flex items-center gap-1.5 cursor-pointer text-slate-600 hover:text-slate-900 font-medium">
                <input
                  type="checkbox"
                  checked={showAmPm}
                  onChange={(e) => setShowAmPm(e.target.checked)}
                  className="w-3.5 h-3.5 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
                />
                <span>{t('عرض ص/م', 'Show AM/PM')}</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-slate-600 hover:text-slate-900 font-medium">
                <input
                  type="checkbox"
                  checked={showClassTitle}
                  onChange={(e) => setShowClassTitle(e.target.checked)}
                  className="w-3.5 h-3.5 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
                />
                <span>{t('عرض اسم المقرر', 'Show course title')}</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-slate-600 hover:text-slate-900 font-medium">
                <input
                  type="checkbox"
                  checked={showInstructors}
                  onChange={(e) => setShowInstructors(e.target.checked)}
                  className="w-3.5 h-3.5 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
                />
                <span>{t('عرض أسماء المدرسين', 'Show instructors')}</span>
              </label>
            </div>

            {/* Column 2 (Days: Sunday, Monday, Tuesday) */}
            <div className="space-y-1">
              <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                {t('الأيام (الأحد – الثلاثاء)', 'Days (Sun–Tue)')}
              </span>
              {(['Sunday', 'Monday', 'Tuesday'] as const).map(day => (
                <label
                  key={day}
                  className="flex items-center gap-1.5 cursor-pointer text-slate-600 hover:text-slate-900 font-medium"
                >
                  <input
                    type="checkbox"
                    checked={visibleDays[day]}
                    onChange={() => toggleDay(day)}
                    className="w-3.5 h-3.5 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
                  />
                  <span>{dayLabel(day)}</span>
                </label>
              ))}
            </div>

            {/* Column 3 (Days: Wednesday, Thursday) */}
            <div className="space-y-1">
              <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                {t('الأيام (الأربعاء – الخميس)', 'Days (Wed–Thu)')}
              </span>
              {(['Wednesday', 'Thursday'] as const).map(day => (
                <label
                  key={day}
                  className="flex items-center gap-1.5 cursor-pointer text-slate-600 hover:text-slate-900 font-medium"
                >
                  <input
                    type="checkbox"
                    checked={visibleDays[day]}
                    onChange={() => toggleDay(day)}
                    className="w-3.5 h-3.5 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
                  />
                  <span>{dayLabel(day)}</span>
                </label>
              ))}

              {/* Quick Select All */}
              <div className="pt-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const allTrue: Record<DayName, boolean> = {
                      Sunday: true,
                      Monday: true,
                      Tuesday: true,
                      Wednesday: true,
                      Thursday: true,
                    };
                    setVisibleDays(allTrue);
                  }}
                  className="text-[10px] text-emerald-700 hover:text-emerald-900 underline font-medium cursor-pointer"
                >
                  {t('تحديد جميع الأيام', 'Select all days')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

            {/* MOBILE CARDS VIEW (Displayed on mobile when mobileScheduleMode === 'cards') */}
      <div className={`${mobileScheduleMode === 'cards' ? 'block md:hidden' : 'hidden'} sis-calendar-mobile-cards flex-1 p-3 overflow-y-auto bg-slate-100 space-y-3`}>
        {enrolledSections.length === 0 ? (
          <div className="text-center py-12 px-4 bg-white rounded-xl border border-dashed border-slate-300">
            <CalendarIcon className="w-10 h-10 mx-auto text-slate-400 mb-2" />
            <p className="font-bold text-slate-800 text-sm">{t('لم تقم بإضافة مواد للجدول بعد', 'No courses have been added yet')}</p>
            <p className="text-xs text-slate-500 mt-1">
              {t('اختر المواد والشعب من قائمة المواد المتاحة لإضافتها لجدولك.', 'Choose courses and sections from the catalog above to build your schedule.')}
            </p>
          </div>
        ) : (
          (() => {
            const daysToRender: DayName[] = mobileDay === 'All' ? [...DAYS] : [mobileDay];
            let renderedAny = false;

            const content = daysToRender.map((d) => {
              const dayAr = dayLabel(d);
              const daySections = enrolledSections.filter(s => s.days.includes(d));
              if (daySections.length === 0) {
                if (mobileDay !== 'All') {
                  return (
                    <div key={d} className="text-center py-10 bg-white rounded-xl border border-slate-200 text-slate-500 text-xs">
                      {t(`لا توجد محاضرات مسجلة يوم ${dayAr}`, `No classes scheduled on ${dayAr}`)}
                    </div>
                  );
                }
                return null;
              }

              renderedAny = true;
              return (
                <div key={d} className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-xs font-bold text-slate-800 bg-slate-200/80 px-2.5 py-0.5 rounded-md">
                      {dayAr}
                    </span>
                    <span className="text-[11px] text-slate-500 font-semibold font-mono">
                      {daySections.length} {t('محاضرات', 'classes')}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {daySections.map((sec) => (
                      <div
                        key={`${sec.crn}-${d}`}
                        className="bg-white rounded-xl p-3.5 border-l-4 border-l-emerald-600 border border-slate-200 shadow-xs space-y-2 text-slate-800"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-extrabold text-sm text-slate-900">
                                {sec.courseCode}
                              </span>
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                                {sec.type} · {sec.section}
                              </span>
                              {sec.credits > 0 && (
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                                  {sec.credits} Cr
                                </span>
                              )}
                            </div>
                            <h4 className="text-xs font-bold text-slate-700 mt-1 leading-snug">
                              {sec.courseName}
                            </h4>
                          </div>

                          <button
                            type="button"
                            onClick={() => onDropSection(sec.crn)}
                            className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer shrink-0"
                            title={t('حذف الشعبة', 'Drop section')}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                          <div className="flex items-center gap-1.5 text-slate-600 font-mono font-medium">
                            <Clock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>{sec.startTime} - {sec.endTime}</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-slate-600">
                            <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            <span className="font-semibold text-slate-800 truncate">{sec.room || t('غير محدد', 'TBA')}</span>
                          </div>
                        </div>

                        {sec.instructor && (
                          <div className="text-[10px] text-slate-500 truncate pt-1">
                            {sec.instructor} · <span className="font-mono">{t('رقم الشعبة:', 'CRN:')} {sec.crn}</span>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            });

            if (!renderedAny && mobileDay === 'All') {
              return (
                <div className="text-center py-12 px-4 bg-white rounded-xl border border-dashed border-slate-300">
                  <p className="font-bold text-slate-800 text-sm">{t('لم تسجل أي شعب بعد', 'No sections enrolled yet')}</p>
                </div>
              );
            }

            return content;
          })()
        )}
      </div>

      {/* Main Content Area: Calendar View or List View */}
      {viewMode === 'list' ? (
        /* SIS List View */
        <div className={`sis-calendar-main flex-1 p-5 overflow-auto ${mobileScheduleMode === 'cards' ? 'hidden md:flex' : 'flex'}`}>
          {enrolledSections.length === 0 ? (
            <div className="text-center py-16 text-slate-500 bg-slate-50 border border-dashed border-slate-200 rounded-lg">
              <CalendarIcon className="w-10 h-10 mx-auto text-slate-400 mb-2" />
              <p className="font-semibold text-slate-700">{t('لا توجد مقررات مسجلة بعد', 'No registered courses yet')}</p>
              <p className="text-xs text-slate-500 mt-1">
                {t('اختر مقررات من الدليل لإعداد جدولك الأسبوعي.', 'Select courses from the catalog to build your weekly schedule.')}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 border-b border-slate-300 text-slate-700 font-bold uppercase tracking-wider text-[11px]">
                    <th className="py-2.5 px-3">{t('رقم الشعبة', 'CRN')}</th>
                    <th className="py-2.5 px-3">{t('رمز المقرر', 'Course code')}</th>
                    <th className="py-2.5 px-3">{t('اسم المقرر', 'Course title')}</th>
                    <th className="py-2.5 px-3">{t('الشعبة', 'Section')}</th>
                    <th className="py-2.5 px-3">{t('النوع', 'Type')}</th>
                    <th className="py-2.5 px-3">{t('الساعات', 'Credits')}</th>
                    <th className="py-2.5 px-3">{t('الأيام', 'Days')}</th>
                    <th className="py-2.5 px-3">{t('الوقت', 'Time')}</th>
                    <th className="py-2.5 px-3">{t('القاعة', 'Room')}</th>
                    <th className="py-2.5 px-3">{t('المدرس', 'Instructor')}</th>
                    <th className="py-2.5 px-3 text-center">{t('الإجراء', 'Action')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {enrolledSections.map(sec => (
                    <tr key={sec.crn} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-3 font-mono text-slate-600 font-medium">{sec.crn}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-800">{sec.courseCode}</td>
                      <td className="py-2.5 px-3 text-slate-700">{sec.courseName}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-700">{sec.section}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            sec.type.toLowerCase().includes('lab')
                              ? 'bg-amber-100 text-amber-800 border border-amber-300'
                              : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          }`}
                        >
                          {sec.type}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-800">{sec.credits}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-700">
                        {sec.days.map(day => dayLabel(day as DayName)).join('، ') || t('غير محدد', 'TBA')}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                        {sec.startTime !== 'TBA' ? `${sec.startTime} - ${sec.endTime}` : 'TBA'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{sec.room}</td>
                      <td className="py-2.5 px-3 text-slate-600 max-w-[150px] truncate" title={sec.instructor}>
                        {sec.instructor}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => onDropSection(sec.crn)}
                          className="inline-flex items-center gap-1 text-red-600 hover:text-red-800 font-semibold text-xs p-1 rounded hover:bg-red-50 transition-colors cursor-pointer"
                          title={t('حذف الشعبة', 'Drop course section')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t('حذف', 'Drop')}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* SIS Weekly Calendar Grid View */
        <div className={`sis-calendar-main flex-1 overflow-x-auto overflow-y-auto bg-slate-50 w-full ${mobileScheduleMode === 'cards' ? 'hidden md:flex' : 'flex'}`}><div className="sis-week-grid flex flex-col min-w-[760px]">
          {/* Header Row: Time + Active Days */}
          <div
            className="grid bg-slate-200 border-b border-slate-300 sticky top-0 z-20 shadow-2xs"
            style={{
              gridTemplateColumns: `${timeColWidth} repeat(${Math.max(activeDays.length, 1)}, minmax(0, 1fr))`,
            }}
          >
            <div className="py-2.5 px-1 text-center font-bold text-[11px] text-slate-800 tracking-wide uppercase border-r border-slate-300 bg-slate-300/90 font-mono">
              {t('الوقت', 'Time')}
            </div>
            {activeDays.length === 0 ? (
              <div className="py-2.5 px-2 text-center text-xs text-slate-500 italic">
                {t('لم يتم تحديد أيام', 'No days selected')}
              </div>
            ) : (
              activeDays.map(colName => (
                <div
                  key={colName}
                  className="py-2.5 px-1 text-center font-bold text-[11px] text-slate-700 tracking-wide uppercase border-r border-slate-300 last:border-r-0"
                >
                  {dayLabel(colName)}
                </div>
              ))
            )}
          </div>

          {/* Calendar Grid Body */}
          <div
            className="grid relative bg-white transition-all duration-200 ease-in-out"
            style={{
              gridTemplateColumns: `${timeColWidth} repeat(${Math.max(activeDays.length, 1)}, minmax(0, 1fr))`,
              height: `${totalGridHeight + TOP_PADDING + BOTTOM_PADDING}px`,
            }}
          >
            {/* Time Column (08:00 to 18:00 or 21:00) */}
            <div className="relative border-r border-slate-300 bg-slate-50 select-none transition-all duration-200 ease-in-out">
              {hourSlots.map((h, i) => {
                const topPos = TOP_PADDING + i * hourHeight;
                return (
                  <React.Fragment key={`time-slot-${h}`}>
                    {/* Hour divider tick line in time column */}
                    <div
                      className="absolute left-0 right-0 border-t border-slate-300 pointer-events-none transition-all duration-200 ease-in-out"
                      style={{ top: `${topPos}px` }}
                    />
                    {/* Centered time label */}
                    <div
                      className="absolute left-0 right-0 flex items-center justify-center text-[11px] font-mono font-bold text-slate-700 pointer-events-none -translate-y-1/2 transition-all duration-200 ease-in-out"
                      style={{ top: `${topPos}px` }}
                    >
                      <span className="bg-slate-50 px-1 py-0.5 rounded leading-none">
                        {formatHourLabel(h)}
                      </span>
                    </div>
                  </React.Fragment>
                );
              })}
            </div>

            {/* Day Columns */}
            {activeDays.length === 0 ? (
              <div className="flex items-center justify-center h-full text-xs text-slate-500 italic p-8 text-center">
                No days selected. Please check at least one day in the filters above to display the calendar grid.
              </div>
            ) : (
              activeDays.map((dayName) => {
                // Find registered sections on this day
                const daySections = enrolledSections.filter(sec => sec.days.includes(dayName));

                // Collect all preview items (primary + paired) falling on this day
                const previewItemsOnThisDay: Array<{
                  section: CourseSection;
                  course: Course;
                  conflict: ConflictResult;
                  isPaired: boolean;
                }> = [];

                if (preview) {
                  if (preview.section.days.includes(dayName)) {
                    previewItemsOnThisDay.push({
                      section: preview.section,
                      course: preview.course,
                      conflict: preview.conflict,
                      isPaired: false,
                    });
                  }
                  if (preview.paired && preview.paired.section.days.includes(dayName)) {
                    previewItemsOnThisDay.push({
                      section: preview.paired.section,
                      course: preview.course,
                      conflict: preview.paired.conflict,
                      isPaired: true,
                    });
                  }
                }

                return (
                  <div
                    key={dayName}
                    className="relative border-r border-slate-200 last:border-r-0 bg-white transition-all duration-200 ease-in-out"
                    style={{ height: `${totalGridHeight + TOP_PADDING + BOTTOM_PADDING}px` }}
                  >
                    {/* Visual Quarter-hour horizontal guide lines */}
                    {Array.from({ length: totalHours }).map((_, hourIdx) => {
                      const hourTop = TOP_PADDING + hourIdx * hourHeight;
                      return (
                        <div
                          key={`hour-guide-${hourIdx}`}
                          className="absolute w-full pointer-events-none transition-all duration-200 ease-in-out"
                          style={{
                            top: `${hourTop}px`,
                            height: `${hourHeight}px`,
                          }}
                        >
                          {/* Hour solid guide line */}
                          <div className="absolute w-full border-t border-slate-300" />
                          {/* 15-min guide line */}
                          <div
                            className="absolute w-full border-t border-dashed border-slate-200/90 transition-all duration-200 ease-in-out"
                            style={{ top: `${hourHeight * 0.25}px` }}
                          />
                          {/* 30-min guide line */}
                          <div
                            className="absolute w-full border-t border-slate-200 transition-all duration-200 ease-in-out"
                            style={{ top: `${hourHeight * 0.5}px` }}
                          />
                          {/* 45-min guide line */}
                          <div
                            className="absolute w-full border-t border-dashed border-slate-200/90 transition-all duration-200 ease-in-out"
                            style={{ top: `${hourHeight * 0.75}px` }}
                          />
                        </div>
                      );
                    })}
                    {/* Closing bottom line for final hour */}
                    <div
                      className="absolute w-full border-t border-slate-300 pointer-events-none transition-all duration-200 ease-in-out"
                      style={{ top: `${TOP_PADDING + totalHours * hourHeight}px` }}
                    />

                    {/* Registered Class Blocks on this day */}
                    {daySections.map(sec => {
                      const style = computeBlockStyle(sec.startTime, sec.endTime);
                      if (!style) return null;

                      const startMin = timeToMinutes(sec.startTime);
                      const endMin = timeToMinutes(sec.endTime);
                      const durationMinutes = startMin >= 0 && endMin >= 0 ? endMin - startMin : 0;
                      const isShortBlock = durationMinutes > 0 && durationMinutes <= 55;

                      // Check if this enrolled block is conflicting with the active preview (primary or paired)
                      const isConflictedWithPreview =
                        preview &&
                        ((preview.conflict.hasConflict &&
                          preview.conflict.conflictingCourse === sec.courseCode &&
                          preview.conflict.conflictingSection === sec.section) ||
                         (Boolean(preview.paired) &&
                          preview.paired?.conflict.hasConflict &&
                          preview.paired?.conflict.conflictingCourse === sec.courseCode &&
                          preview.paired?.conflict.conflictingSection === sec.section));

                      // Full detailed tooltip on hover
                      const blockTooltip = [
                        `${sec.courseCode} - ${sec.section} (${sec.type})`,
                        `Title: ${sec.courseName}`,
                        `CRN: ${sec.crn} • Credits: ${sec.credits}`,
                        `Schedule: ${sec.days.join(', ')} • ${sec.startTime} - ${sec.endTime}`,
                        `Room: ${sec.room}`,
                        `Instructor: ${sec.instructor}`,
                        sec.notes ? `Note: ${sec.notes}` : '',
                      ].filter(Boolean).join('\n');

                      return (
                        <div
                          key={`${sec.crn}-${dayName}`}
                          dir="ltr"
                          className={`sis-enrolled-block absolute left-0.5 right-0.5 rounded shadow-xs z-10 transition-all duration-200 ease-in-out group overflow-hidden cursor-default ${
                            isConflictedWithPreview
                              ? 'ring-2 ring-red-500 animate-pulse'
                              : 'hover:ring-1 hover:ring-emerald-600'
                          }`}
                          style={{
                            ...style,
                            backgroundColor: sec.courseCode.startsWith('AI') ? '#fce7c6' : sec.courseCode.startsWith('CS') ? '#dce7fa' : '#d9eeea',
                            border: `1px solid ${sec.courseCode.startsWith('AI') ? '#e4c9a3' : sec.courseCode.startsWith('CS') ? '#b4c5e5' : '#aacfc8'}`,
                          }}
                          title={blockTooltip}
                        >
                          {/* 1:1 Official University SIS Centered Layout */}
                          <div
                            className={`text-center flex flex-col items-center justify-center h-full text-gray-900 overflow-hidden select-none ${
                              isShortBlock ? 'py-0.5 px-1 leading-[1.1]' : 'p-1 leading-snug'
                            }`}
                          >
                            {/* Line 1: Course Code - Section */}
                            <div
                              className={`max-w-full truncate text-black ${
                                isShortBlock
                                  ? 'font-bold text-[9.5px] leading-[1.1]'
                                  : 'font-semibold text-[10.5px] sm:text-[11px] leading-tight'
                              }`}
                            >
                              {sec.courseCode} - {sec.section.replace(/-LEC|-LAB|-TUT/i, '')}
                            </div>

                            {/* Line 2 (if Show Class Title is checked): Course Title */}
                            {showClassTitle && (
                              <div
                                className={`max-w-full px-0.5 truncate ${
                                  isShortBlock
                                    ? 'text-[8.5px] leading-[1.1]'
                                    : 'text-[10px] leading-tight mt-0.5'
                                }`}
                              >
                                {sec.courseName}
                              </div>
                            )}

                            {/* Line 3: Component Type */}
                            <div
                              className={`max-w-full truncate ${
                                isShortBlock
                                  ? 'text-[9px] font-medium leading-[1.1]'
                                  : 'text-[10px] leading-tight mt-0.5'
                              }`}
                            >
                              {sec.type}
                            </div>

                            {/* Line 4: Time string */}
                            <div
                              className={`font-mono max-w-full truncate ${
                                isShortBlock
                                  ? 'text-[8.5px] leading-[1.1]'
                                  : 'text-[10px] leading-tight mt-0.5'
                              }`}
                            >
                              {sec.startTime !== 'TBA' ? `${sec.startTime} - ${sec.endTime}` : 'TBA'}
                            </div>

                            {/* Line 5: Building / Room */}
                            <div
                              className={`max-w-full px-0.5 truncate ${
                                isShortBlock
                                  ? 'text-[8.5px] leading-[1.1]'
                                  : 'text-[10px] leading-tight mt-0.5'
                              }`}
                            >
                              {sec.room}
                            </div>

                            {/* Line 6 (if Show Instructors is checked): Instructors: ... */}
                            {showInstructors && (
                              <div
                                className={`max-w-full px-0.5 truncate ${
                                  isShortBlock
                                    ? 'text-[8px] leading-[1.1]'
                                    : 'text-[9.5px] leading-tight mt-0.5'
                                }`}
                              >
                                <div className={`font-medium ${isShortBlock ? 'text-[8px]' : 'text-[9.5px]'}`}>{t('المدرسون:', 'Instructors:')}</div>
                                <div>{sec.instructor}</div>
                              </div>
                            )}
                          </div>

                          {/* Subtle Delete Action on Hover in top-right */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onDropSection(sec.crn);
                            }}
                            className={`opacity-0 group-hover:opacity-100 absolute text-slate-800 hover:text-red-700 bg-white/85 hover:bg-white border border-slate-300 rounded transition-opacity cursor-pointer z-30 shadow-2xs ${
                              isShortBlock ? 'top-0.5 right-0.5 p-0.5' : 'top-1 right-1 p-0.5'
                            }`}
                            title={t('حذف الشعبة', 'Drop section')}
                          >
                            <Trash2 className={isShortBlock ? 'w-2 h-2' : 'w-2.5 h-2.5'} />
                          </button>
                        </div>
                      );
                    })}

                    {/* HCI Ghost Preview Blocks (Simultaneous Primary + Paired Co-requisite Preview) */}
                    {previewItemsOnThisDay.map((pItem) => {
                      const style = computeBlockStyle(
                        pItem.section.startTime,
                        pItem.section.endTime
                      );
                      if (!style) return null;

                      const startMin = timeToMinutes(pItem.section.startTime);
                      const endMin = timeToMinutes(pItem.section.endTime);
                      const durationMinutes = startMin >= 0 && endMin >= 0 ? endMin - startMin : 0;
                      const isShortBlock = durationMinutes > 0 && durationMinutes <= 55;

                      const hasConflict = pItem.conflict.hasConflict;
                      const statusColor = hasConflict
                        ? 'text-[#b3261e]'
                        : pItem.isPaired
                        ? 'text-purple-950'
                        : 'text-blue-950';

                      // Detailed preview tooltip
                      const previewTooltip = [
                        `${hasConflict ? 'CONFLICT: ' : pItem.isPaired ? 'PAIRED PREVIEW: ' : 'PREVIEW: '}${pItem.course.courseCode} - ${pItem.section.section} (${pItem.section.type})`,
                        pItem.isPaired ? '(Co-requisite Paired Section)' : '',
                        `Title: ${pItem.course.courseName}`,
                        `CRN: ${pItem.section.crn} • Credits: ${pItem.course.credits}`,
                        `Schedule: ${pItem.section.days.join(', ')} • ${pItem.section.startTime} - ${pItem.section.endTime}`,
                        `Room: ${pItem.section.room}`,
                        `Instructor: ${pItem.section.instructor}`,
                        hasConflict ? `\nClash: ${pItem.conflict.conflictReason ?? pItem.conflict.conflictingCourse}` : '',
                      ].filter(Boolean).join('\n');

                      return (
                        <div
                          key={`preview-${pItem.section.crn}-${pItem.isPaired ? 'paired' : 'primary'}`}
                          className={`absolute left-0.5 right-0.5 rounded z-20 transition-all duration-200 ease-in-out pointer-events-none ${
                            hasConflict
                              ? 'bg-[#fce8e6] border-2 border-dashed border-[#ea4335] text-[#b3261e] shadow-md'
                              : pItem.isPaired
                              ? 'bg-purple-50/85 border-2 border-dashed border-purple-500 text-purple-950 shadow-sm opacity-90'
                              : 'bg-blue-50/85 border-2 border-dashed border-blue-500 text-blue-950 shadow-sm opacity-85'
                          }`}
                          style={style}
                          title={previewTooltip}
                        >
                          {/* 1:1 Official SIS Centered Preview Content */}
                          <div
                            className={`text-center flex flex-col items-center justify-center h-full overflow-hidden select-none ${
                              isShortBlock ? 'py-0.5 px-1 leading-[1.1]' : 'p-1 leading-snug'
                            }`}
                          >
                            {/* Line 1: Course Code - Section */}
                            <div
                              className={`font-semibold max-w-full truncate flex items-center justify-center gap-1 ${statusColor} ${
                                isShortBlock
                                  ? 'text-[9.5px] leading-[1.1]'
                                  : 'text-[10.5px] sm:text-[11px] leading-tight'
                              }`}
                            >
                              {hasConflict && (
                                <AlertTriangle className={`${isShortBlock ? 'w-2 h-2' : 'w-2.5 h-2.5'} text-[#ea4335] shrink-0`} />
                              )}
                              <span>
                                {hasConflict ? 'CLASH: ' : pItem.isPaired ? 'PAIR: ' : 'PREV: '}
                                {pItem.course.courseCode} - {pItem.section.section.replace(/-LEC|-LAB|-TUT/i, '')}
                              </span>
                            </div>

                            {/* Line 2 (if Show Class Title is checked): Course Title */}
                            {showClassTitle && (
                              <div
                                className={`max-w-full px-0.5 truncate ${
                                  isShortBlock
                                    ? 'text-[8.5px] leading-[1.1]'
                                    : 'text-[10px] leading-tight mt-0.5'
                                }`}
                              >
                                {pItem.course.courseName}
                              </div>
                            )}

                            {/* Line 3: Component Type */}
                            <div
                              className={`max-w-full truncate ${
                                isShortBlock
                                  ? 'text-[9px] font-medium leading-[1.1]'
                                  : 'text-[10px] leading-tight mt-0.5'
                              }`}
                            >
                              {pItem.section.type}
                            </div>

                            {/* Line 4: Time string */}
                            <div
                              className={`font-mono max-w-full truncate ${
                                isShortBlock
                                  ? 'text-[8.5px] leading-[1.1]'
                                  : 'text-[10px] leading-tight mt-0.5'
                              }`}
                            >
                              {pItem.section.startTime} - {pItem.section.endTime}
                            </div>

                            {/* Line 5: Building / Room */}
                            <div
                              className={`max-w-full px-0.5 truncate ${
                                isShortBlock
                                  ? 'text-[8.5px] leading-[1.1]'
                                  : 'text-[10px] leading-tight mt-0.5'
                              }`}
                            >
                              {pItem.section.room}
                            </div>

                            {/* Line 6 (if Show Instructors is checked): Instructors: ... */}
                            {showInstructors && (
                              <div
                                className={`max-w-full px-0.5 truncate ${
                                  isShortBlock
                                    ? 'text-[8px] leading-[1.1]'
                                    : 'text-[9.5px] leading-tight mt-0.5'
                                }`}
                              >
                                <div className={`font-medium ${isShortBlock ? 'text-[8px]' : 'text-[9.5px]'}`}>{t('المدرسون:', 'Instructors:')}</div>
                                <div>{pItem.section.instructor}</div>
                              </div>
                            )}

                            {/* Conflict Clash Warning */}
                            {hasConflict && (
                              <div
                                className={`font-bold text-[#b3261e] max-w-full truncate flex items-center justify-center gap-1 ${
                                  isShortBlock ? 'text-[8.5px] mt-0.5 leading-[1.1]' : 'text-[9.5px] mt-1 leading-tight'
                                }`}
                              >
                                <AlertTriangle className="w-2 h-2 shrink-0 text-[#ea4335]" />
                                <span>{t('تعارض:', 'Conflict:')} {pItem.conflict.conflictingCourse ?? t('شعبة', 'Section')}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>

          {/* Bottom helper legend matching official university portal */}
          <div className="border-t border-slate-200 bg-slate-50 px-4 py-2 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-600">
            <div className="flex items-center gap-4 flex-wrap">
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded border border-[#7da36f] bg-[#a3c995] inline-block" />
                <span>{t('شعبة مسجلة', 'Enrolled class')}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded border-2 border-dashed border-blue-500 bg-blue-100/70 inline-block" />
                <span>{t('معاينة الشعبة', 'Section preview')}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 rounded border-2 border-dashed border-[#ea4335] bg-[#fce8e6] inline-block" />
                <span>{t('تعارض في الوقت', 'Time conflict')}</span>
              </div>
            </div>

            <div className="flex items-center gap-3 text-slate-500">
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                <span>{startHour}:00 - {endHour}:00</span>
              </span>
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                <span>{t('الحرم الجامعي', 'University campus')}</span>
              </span>
            </div>
          </div>
        </div>
        </div>
      )}
    </div>
  );
};
