import React, { useState } from 'react';
import type { EnrolledSection } from '../types/course';
import type { StudentUser } from '../types/auth';
import { checkSectionConflict, getMissingCompanionComponents } from '../utils/conflictDetector';
import { getCourseByCode } from '../data/coursesData';
import { downloadIcsFile } from '../utils/calendarExporter';
import { scheduleService } from '../services/scheduleService';
import {
  CheckCircle2,
  AlertCircle,
  X,
  Printer,
  Calendar,
  ShieldCheck,
  Award,
  Send,
  Loader2,
  FileCheck,
} from 'lucide-react';

interface RegistrationConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  enrolledSections: EnrolledSection[];
  totalCredits: number;
  onConfirmSuccess: () => void;
  currentUser?: StudentUser | null;
  maxCredits?: number;
}

export const RegistrationConfirmModal: React.FC<RegistrationConfirmModalProps> = ({
  isOpen,
  onClose,
  enrolledSections,
  totalCredits,
  onConfirmSuccess,
  currentUser,
  maxCredits = 18,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [confirmationCode, setConfirmationCode] = useState('');
  const [confirmationDate, setConfirmationDate] = useState('');
  const [submissionError, setSubmissionError] = useState('');

  if (!isOpen) return null;

  // Calculate unique courses count
  const uniqueCourses = Array.from(new Set(enrolledSections.map(s => s.courseCode)));

  const conflict = enrolledSections.map((section, index) =>
    checkSectionConflict(section, enrolledSections.slice(0, index))
  ).find(result => result.hasConflict);
  // A course with labs/tutorials needs one of each component (e.g. lecture + lab) before confirming.
  const incompleteCourse = uniqueCourses
    .map(code => {
      const course = getCourseByCode(code);
      return course ? { code, missing: getMissingCompanionComponents(course, enrolledSections) } : null;
    })
    .find(item => item && item.missing.length > 0);
  const scheduleIssue = conflict?.conflictReason ||
    (totalCredits > maxCredits ? `Credit limit exceeded: ${totalCredits} / ${maxCredits}.` : '') ||
    (incompleteCourse ? `${incompleteCourse.code} is incomplete: add a ${incompleteCourse.missing.join(' & ')} section before confirming.` : '');
  const canConfirm = Boolean(currentUser && enrolledSections.length && !scheduleIssue);

  const handleConfirmSubmit = async () => {
    if (!currentUser || !canConfirm || isSubmitting) return;
    setIsSubmitting(true);
    setSubmissionError('');

    try {
      await scheduleService.saveStudentSchedule(currentUser.id, '2026-Fall', enrolledSections.map(section => section.crn));
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const ref = `LOCAL-2026F-${currentUser?.id ?? 'student'}-${randomSuffix}`;
      const nowStr = new Date().toLocaleDateString('en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Riyadh',
      });

      setConfirmationCode(ref);
      setConfirmationDate(nowStr);
      setIsSubmitting(false);
      setIsSubmitted(true);
      onConfirmSuccess();
    } catch {
      setSubmissionError('Unable to save your schedule in this browser. Allow browser storage and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportIcs = () => {
    downloadIcsFile(enrolledSections, `Schedule_Fall2026_${confirmationCode || 'Enrolled'}.ics`);
  };

  const handleModalClose = () => {
    if (isSubmitting) return;
    setIsSubmitted(false);
    setSubmissionError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-2.5 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="upm-confirm-modal bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[90dvh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
      >
        {/* Modal Header */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center text-white shadow-inner">
              {isSubmitted ? (
                <FileCheck className="w-4 h-4" />
              ) : (
                <ShieldCheck className="w-4 h-4" />
              )}
            </div>
            <div>
              <h3 className="text-base font-bold text-white tracking-tight leading-snug m-0">
                {isSubmitted
                  ? 'Schedule Confirmed Locally'
                  : 'Review & Confirm Schedule Registration'}
              </h3>
              <p className="text-xs text-slate-400 m-0">
                Fall Semester 2026-2027 • Student: {currentUser?.name || 'Student'} ({currentUser?.id || '441019283'})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleModalClose}
            disabled={isSubmitting}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            title="Close dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {submissionError && <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-md p-3">{submissionError}</p>}
          {!isSubmitted ? (
            /* Step 1: Schedule Verification & Review */
            <>
              {/* Academic Summary Top Banner */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Total Registered Credits Card */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                      Enrolled Credits
                    </span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xl font-black text-slate-900 font-mono">
                        {totalCredits}
                      </span>
                      <span className="text-xs text-slate-500 font-medium">/ {maxCredits} Max</span>
                    </div>
                    {maxCredits === 11 && (
                      <p className="text-[10px] text-amber-800 font-semibold mt-1 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        معدلك أقل من 2: الحد الأعلى 11 ساعة
                      </p>
                    )}
                    <span
                      className={`text-[10px] font-semibold inline-block px-1.5 py-0.2 rounded mt-0.5 ${
                        totalCredits >= 12
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {totalCredits >= 12 ? 'Full-Time Status' : 'Part-Time Status (<12 Cr)'}
                    </span>
                  </div>
                </div>

                {/* Courses Count Card */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-800 flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                      Courses & Sections
                    </span>
                    <div className="text-xl font-black text-slate-900 font-mono">
                      {uniqueCourses.length}{' '}
                      <span className="text-xs font-normal text-slate-600 font-sans">Courses</span>
                    </div>
                    <span className="text-[10px] text-slate-500 font-medium">
                      {enrolledSections.length} Sections Scheduled
                    </span>
                  </div>
                </div>

                {/* Term & Student Card */}
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-purple-100 text-purple-800 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                      Academic Term
                    </span>
                    <div className="text-sm font-bold text-slate-800 leading-snug">
                      Fall Semester
                    </div>
                    <span className="text-[10px] text-slate-500 font-medium">
                      2026-2027 Academic Year
                    </span>
                  </div>
                </div>
              </div>

              {/* System Validation Check (HCI Conflict Prevention Assurance) */}
              {scheduleIssue ? (
                <div role="alert" className="bg-red-50 border border-red-200 rounded-lg p-3.5 flex items-start gap-3 text-red-900">
                  <AlertCircle className="w-5 h-5 shrink-0" />
                  <span>{scheduleIssue}</span>
                </div>
              ) : (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3.5 flex items-start gap-3 text-emerald-900">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <div className="font-bold text-emerald-950 text-sm">
                    Zero Time Conflicts Detected
                  </div>
                  <p className="text-emerald-800 mt-0.5 leading-relaxed">
                    All class lectures, laboratory periods, and tutorial sessions have been fully
                    cross-verified against university time slots. Your chosen schedule contains zero
                    overlapping blocks.
                  </p>
                </div>
              </div>

              )}

              {/* Under 12 credits advisory warning */}
              {totalCredits < 12 && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 flex items-start gap-3 text-amber-900">
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-xs">
                    <div className="font-bold text-amber-950">
                      Advisory: Part-Time Enrollment Notice
                    </div>
                    <p className="text-amber-800 mt-0.5">
                      You are registering for {totalCredits} credit hours, which is under the standard
                      12-credit full-time minimum load. You can proceed with registration, or add more
                      courses from the catalog.
                    </p>
                  </div>
                </div>
              )}

              {/* Enrolled Courses Table Summary */}
              <div className="border border-slate-200 rounded-lg overflow-hidden shadow-2xs">
                <div className="bg-slate-100 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Enrolled Course Sections ({enrolledSections.length})
                  </span>
                  <span className="text-xs text-slate-500 font-medium">
                    Total Credits: {totalCredits} Cr
                  </span>
                </div>

                <div className="overflow-x-auto max-h-[300px]">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 sticky top-0 z-10 text-[11px]">
                      <tr>
                        <th className="py-2.5 px-3">CRN</th>
                        <th className="py-2.5 px-3">Course Code</th>
                        <th className="py-2.5 px-3">Title</th>
                        <th className="py-2.5 px-3">Sec</th>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3">Credits</th>
                        <th className="py-2.5 px-3">Days & Time</th>
                        <th className="py-2.5 px-3">Room</th>
                        <th className="py-2.5 px-3">Instructor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {enrolledSections.map(sec => (
                        <tr key={sec.crn} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-2.5 px-3 font-mono text-slate-600 font-medium">{sec.crn}</td>
                          <td className="py-2.5 px-3 font-bold text-slate-900 whitespace-nowrap">
                            {sec.courseCode}
                          </td>
                          <td className="py-2.5 px-3 text-slate-800 max-w-[180px] truncate" title={sec.courseName}>
                            {sec.courseName}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-700">{sec.section}</td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                sec.type.toLowerCase().includes('lab')
                                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                  : sec.type.toLowerCase().includes('tut')
                                  ? 'bg-purple-100 text-purple-800 border border-purple-300'
                                  : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              }`}
                            >
                              {sec.type}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-bold text-slate-800 font-mono">{sec.credits}</td>
                          <td className="py-2.5 px-3 font-medium text-slate-700 whitespace-nowrap">
                            <div>{sec.days.join(', ')}</div>
                            <div className="font-mono text-slate-500 text-[10.5px]">
                              {sec.startTime !== 'TBA' ? `${sec.startTime} - ${sec.endTime}` : 'TBA'}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-slate-700 whitespace-nowrap">{sec.room}</td>
                          <td className="py-2.5 px-3 text-slate-600 max-w-[140px] truncate" title={sec.instructor}>
                            {sec.instructor}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            /* Step 2: Confirmation & Submission Success (Visibility of System Status) */
            <div className="py-4 space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-300">
              {/* Success Badge */}
              <div className="text-center space-y-2">
                <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner animate-bounce">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <h4 className="text-xl font-extrabold text-slate-900 tracking-tight">
                  Registration Successfully Confirmed!
                </h4>
                <p className="text-sm text-slate-600 max-w-lg mx-auto">
                  Your class schedule is saved in this browser. This prototype does not submit registrations to the university SIS.
                </p>
              </div>

              {/* Official Confirmation Receipt Card */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 max-w-xl mx-auto shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                      Confirmation Reference
                    </span>
                    <span className="font-mono font-bold text-emerald-800 text-sm">
                      {confirmationCode}
                    </span>
                  </div>
                  <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" /> Enrolled Active
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold">Student</span>
                    <span className="font-bold text-slate-800 truncate block">
                      {currentUser?.name || 'Abdulrahman Al-Ghamdi'}
                    </span>
                    <span className="font-mono text-xs text-slate-500">
                      ID: {currentUser?.id || '441019283'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold">Term</span>
                    <span className="font-medium text-slate-800">Fall 2026-2027</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold">Total Credits</span>
                    <span className="font-mono font-bold text-slate-900">{totalCredits} Credit Hours</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold">Total Courses</span>
                    <span className="font-bold text-slate-800">{uniqueCourses.length} Courses</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold">Sections</span>
                    <span className="font-bold text-slate-800">{enrolledSections.length} Sections</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px] uppercase font-semibold">Timestamp</span>
                    <span className="font-medium text-slate-700">{confirmationDate}</span>
                  </div>
                </div>

                {/* Quick actions row */}
                <div className="pt-2 border-t border-slate-200 flex flex-wrap gap-2.5 justify-center">
                  <button
                    type="button"
                    onClick={handleExportIcs}
                    className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 px-3.5 py-2 rounded-lg text-xs font-semibold shadow-2xs hover:shadow-xs transition-all cursor-pointer"
                  >
                    <Calendar className="w-4 h-4 text-emerald-600" />
                    <span>Export to Calendar (.ics)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrint}
                    className="inline-flex items-center gap-1.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 px-3.5 py-2 rounded-lg text-xs font-semibold shadow-2xs hover:shadow-xs transition-all cursor-pointer"
                  >
                    <Printer className="w-4 h-4 text-slate-600" />
                    <span>Download Schedule PDF / Print</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 px-6 py-3.5 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          {!isSubmitted ? (
            <>
              <button
                type="button"
                onClick={handleModalClose}
                disabled={isSubmitting}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel / Keep Editing
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleConfirmSubmit}
                  disabled={isSubmitting || !canConfirm}
                  className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-xs px-5 py-2 rounded-lg shadow-sm hover:shadow transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Confirming schedule...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Confirm Schedule</span>
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <div className="w-full flex items-center justify-between">
              <span className="text-xs text-slate-500 font-medium">
                Local confirmation. Saved in this browser.
              </span>
              <button
                type="button"
                onClick={handleModalClose}
                className="bg-slate-900 hover:bg-black text-white px-5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer"
              >
                Done / Return to Schedule
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
