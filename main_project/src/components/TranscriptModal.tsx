import React from 'react';
import type { StudentTranscript } from '../types/transcript';
import { Award, CheckCircle, GraduationCap, Printer, X } from 'lucide-react';

interface TranscriptModalProps {
  isOpen: boolean;
  onClose: () => void;
  transcript: StudentTranscript | null;
}

export const TranscriptModal: React.FC<TranscriptModalProps> = ({ isOpen, onClose, transcript }) => {
  if (!isOpen || !transcript) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="bg-white w-full max-w-4xl max-h-[92vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="transcript-title"
      >
        {/* Top Action Bar (Non-printable) */}
        <div className="print:hidden flex items-center justify-between px-6 py-3.5 bg-slate-900 text-white border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <GraduationCap className="w-5 h-5 text-amber-400" />
            <h2 id="transcript-title" className="text-sm font-bold tracking-tight text-white">
              Official Academic Transcript · {transcript.studentName} ({transcript.studentId})
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Transcript</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
              aria-label="Close transcript"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Printable Document Container */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 bg-[#fdfdfd] text-slate-900 print:p-0 print:overflow-visible">
          {/* Official University Letterhead */}
          <div className="border-b-2 border-slate-800 pb-5 mb-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-amber-400 via-amber-500 to-amber-700 p-0.5 shadow-md flex items-center justify-center shrink-0">
                  <div className="w-full h-full rounded-[10px] bg-[#0c2e44] flex items-center justify-center border border-amber-300/40">
                    <div className="w-6 h-6 border-2 border-amber-400 rounded-full flex items-center justify-center">
                      <div className="w-2.5 h-2.5 bg-amber-400 rotate-45" />
                    </div>
                  </div>
                </div>
                <div>
                  <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                    UNIVERSITY OF PRINCE MUGRIN
                  </h1>
                  <p className="text-xs font-semibold text-slate-600">جامعة الأمير مقرن بن عبد العزيز</p>
                  <p className="text-[11px] text-slate-500 uppercase tracking-widest font-mono">
                    Deanship of Admissions & Registration
                  </p>
                </div>
              </div>

              <div className="text-right sm:text-right">
                <span className="inline-block px-3 py-1 bg-emerald-50 border border-emerald-300 text-emerald-800 rounded-full text-xs font-bold uppercase tracking-wider mb-1">
                  Official Record
                </span>
                <p className="text-[11px] text-slate-500 font-mono">
                  Issued: {new Date().toLocaleDateString('en-US', { dateStyle: 'medium' })}
                </p>
              </div>
            </div>
          </div>

          {/* Student Profile & Academic Summary Card */}
          <div className="bg-slate-50 rounded-xl p-4 sm:p-5 border border-slate-200 mb-6 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <p className="text-slate-500 font-medium text-[10px] uppercase tracking-wider">Student Name</p>
              <p className="font-bold text-slate-900 text-sm mt-0.5">{transcript.studentName}</p>
            </div>
            <div>
              <p className="text-slate-500 font-medium text-[10px] uppercase tracking-wider">Student ID</p>
              <p className="font-bold font-mono text-slate-900 text-sm mt-0.5">{transcript.studentId}</p>
            </div>
            <div>
              <p className="text-slate-500 font-medium text-[10px] uppercase tracking-wider">Major / Program</p>
              <p className="font-bold text-slate-900 mt-0.5">{transcript.major}</p>
            </div>
            <div>
              <p className="text-slate-500 font-medium text-[10px] uppercase tracking-wider">Academic Standing</p>
              <span className="inline-flex items-center gap-1 font-bold text-emerald-700 bg-emerald-100/60 px-2 py-0.5 rounded text-[11px] mt-0.5">
                <CheckCircle className="w-3 h-3" />
                {transcript.academicStanding}
              </span>
            </div>

            <div>
              <p className="text-slate-500 font-medium text-[10px] uppercase tracking-wider">College</p>
              <p className="font-semibold text-slate-800 mt-0.5">{transcript.college}</p>
            </div>
            <div>
              <p className="text-slate-500 font-medium text-[10px] uppercase tracking-wider">Admission Term</p>
              <p className="font-semibold text-slate-800 mt-0.5">{transcript.admitTerm}</p>
            </div>
            <div>
              <p className="text-slate-500 font-medium text-[10px] uppercase tracking-wider">Earned Credits</p>
              <p className="font-bold text-emerald-800 text-sm mt-0.5">{transcript.totalCreditsEarned} Credit Hours</p>
            </div>
            <div>
              <p className="text-slate-500 font-medium text-[10px] uppercase tracking-wider">Cumulative GPA</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <Award className="w-4 h-4 text-amber-500" />
                <span className="font-black font-mono text-base text-slate-900">
                  {transcript.cumulativeGpa.toFixed(2)} / 4.00
                </span>
              </div>
            </div>
          </div>

          {/* Academic Terms Breakdown */}
          <div className="space-y-6">
            {transcript.terms.map((term) => (
              <div
                key={term.termId}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs"
              >
                {/* Term Header */}
                <div className="bg-slate-100/80 px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-600" />
                    <h3 className="font-bold text-xs sm:text-sm text-slate-800 tracking-tight">
                      {term.termName} · {term.academicYear} (Level {term.level})
                    </h3>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-mono">
                    <span className="text-slate-600">
                      Term Cr: <strong className="text-slate-900">{term.termCreditsEarned}</strong>
                    </span>
                    <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-bold border border-emerald-200">
                      Term GPA: {term.termGpa.toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Courses Table */}
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50/60 border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[10px] font-semibold">
                      <th className="py-2 px-4 w-28">Course Code</th>
                      <th className="py-2 px-4">Course Title</th>
                      <th className="py-2 px-4 w-20 text-center">Credits</th>
                      <th className="py-2 px-4 w-20 text-center">Grade</th>
                      <th className="py-2 px-4 w-20 text-center">Points</th>
                      <th className="py-2 px-4 w-24 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-sans">
                    {term.courses.map((course) => (
                      <tr key={course.courseCode} className="hover:bg-slate-50/40 transition-colors">
                        <td className="py-2.5 px-4 font-mono font-bold text-slate-800">
                          {course.courseCode}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-slate-700">
                          {course.courseTitle}
                        </td>
                        <td className="py-2.5 px-4 text-center font-mono font-semibold text-slate-700">
                          {course.credits}
                        </td>
                        <td className="py-2.5 px-4 text-center font-mono font-black text-emerald-700">
                          {course.grade}
                        </td>
                        <td className="py-2.5 px-4 text-center font-mono text-slate-600">
                          {course.points.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-4 text-center">
                          <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            {course.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>

          {/* Transcript Footer & Verification Notice */}
          <div className="mt-8 pt-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-500">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-700">Official Graduation Verification:</span>
              <span>This transcript is verified and linked directly to the University Academic Degree Audit system.</span>
            </div>
            <div className="font-mono text-slate-400">UPM-SIS · Document ID: TR-{transcript.studentId}-2026</div>
          </div>
        </div>
      </div>
    </div>
  );
};
