import React, { useState } from 'react';
import {
  X,
  AlertTriangle,
  FileText,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Mail,
} from 'lucide-react';
import { petitionService, type OverridePetition } from '../services/petitionService';

const REASON_LABELS: Record<string, string> = {
  'graduating-senior': 'خريج متوقع — المقرر متطلب إجباري للتخرج خلال هذا العام الأكاديمي (Graduating senior)',
  'prereq-chain': 'سلسلة متطلبات سابقة حرجة — تأجيل المقرر يعطل مشروع التخرج (Prerequisite chain)',
  'core-conflict': 'الشعبة الوحيدة المتاحة — بقية الشعب البديلة تتعارض مع مواد إجبارية مسجلة (Only workable section)',
};

interface OverridePetitionModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentId: string;
  studentName: string;
  department: string;
  courseCode?: string;
  courseTitle?: string;
  crn?: string;
  onSubmitSuccess: (message: string) => void;
}

export const OverridePetitionModal: React.FC<OverridePetitionModalProps> = ({
  isOpen,
  onClose,
  studentId,
  studentName,
  department,
  courseCode = 'AI 418',
  courseTitle = 'Human-Computer Interaction',
  crn = '',
  onSubmitSuccess,
}) => {
  const [reason, setReason] = useState('graduating-senior');
  const [statement, setStatement] = useState(
    `أنا الطالب/ـة ${studentName} (الرقم الجامعي ${studentId}) مسار ${department}. مقرر ${courseCode} (${courseTitle} - CRN ${crn}) يمثل متطلباً إجبارياً حرجاً لخطة تخرجي. نظراً لاكتمال الطاقة الاستيعابية لكافة الشعب البديلة، أرجو التكرم بالموافقة على استثناء سعة بمقدار مقعد واحد لتمكيني من مواصلة خطتي الدراسية دون تأخير للتخرج.`
  );
  const [certified, setCertified] = useState(false);
  const [saved, setSaved] = useState<OverridePetition | null>(null);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const crnLabel = crn ? `CRN ${crn}` : 'CRN —';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!certified) {
      setError('يرجى تأكيد الإقرار بصحة البيانات أولاً (Please confirm the statement first).');
      return;
    }
    try {
      const petition = petitionService.save({ studentId, studentName, department, courseCode, courseTitle, crn, reason, statement });
      setSaved(petition);
      setError('');
      onSubmitSuccess(
        `تم حفظ طلب الاستثناء ${petition.reference} لمقرر ${courseCode} في هذا المتصفح. أرسله بالبريد لرئيس القسم لإتمامه (Saved ${petition.reference}; email it to your department chair).`
      );
    } catch {
      setError('تعذر حفظ الطلب في هذا المتصفح (Unable to save the petition in this browser).');
    }
  };

  const handleClose = () => {
    setSaved(null);
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 sm:p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        role="dialog"
        aria-modal="true"
        className="upm-override-modal bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90dvh] flex flex-col overflow-hidden text-slate-800"
      >
        
        {/* ========================================================================= */}
        {/* HEADER                                                                    */}
        {/* ========================================================================= */}
        <div className="p-5 sm:p-6 bg-slate-900 text-white relative flex-shrink-0">
          <div className="flex items-start justify-between gap-3 mb-1.5">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-400/30">
                Screen S4 ★ Override Petition
              </span>
              <span className="text-xs text-slate-300">
                Department Chair Academic Approval
              </span>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="shrink-0 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label="إغلاق والعودة للسلة"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <h2 className="text-lg sm:text-xl font-black text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-indigo-400" />
            طلب استثناء طاقة استيعابية لرئيس القسم (Digital Petition)
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            يُحفظ الطلب في هذا المتصفح ويُجهَّز كبريد ترسله أنت لرئيس القسم — لا يُرسل تلقائياً للجامعة
            <span className="block text-slate-400">Saved in this browser and prepared as an email you send — it is not submitted to the university automatically.</span>
          </p>
        </div>

        {/* ========================================================================= */}
        {/* BODY                                                                      */}
        {/* ========================================================================= */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">
          
          {/* Affected Course Box */}
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs">
            <div className="flex items-center gap-2 font-bold text-rose-900 mb-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
              <span>طلب استثناء لشعبة مغلقة أو مكتملة، أو لمتطلب سابق غير مستوفى</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-slate-700 bg-white p-2.5 rounded-lg border border-rose-100">
              <div>
                <span className="text-slate-400 text-[10px] block">المقرر:</span>
                <strong className="text-slate-900">{courseCode}: {courseTitle}</strong>
              </div>
              <div>
                <span className="text-slate-400 text-[10px] block">رقم الشعبة (CRN):</span>
                <strong className="text-slate-900">{crnLabel}</strong>
              </div>
            </div>
          </div>

          {/* Academic Standing Context */}
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed">
            <strong className="text-slate-900 block mb-1 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              بيانات الطالب (Student):
            </strong>
            الطالب/ـة: <strong>{studentName} ({studentId})</strong> · تخصص {department}. تحقق من أن المبرر المختار ينطبق عليك قبل الإرسال؛ والقرار يعود لرئيس القسم.
          </div>

          {/* Form Field 1: Reason */}
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              المبرر الأكاديمي المعتمد <span className="text-rose-500">*</span>
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full text-xs p-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 font-medium focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            >
              {Object.entries(REASON_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>

          {/* Form Field 2: Auto-Drafted Statement (Layer 2) */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>البيان الأكاديمي الموجه لرئيس القسم (صياغة ذكية آليا)</span>
              </label>
              <span className="text-[10px] text-indigo-600 font-semibold bg-indigo-50 px-2 py-0.5 rounded">
                AI Auto-Drafted
              </span>
            </div>
            <textarea
              rows={4}
              value={statement}
              onChange={(e) => setStatement(e.target.value)}
              className="w-full text-xs p-3 rounded-lg border border-slate-300 bg-white text-slate-800 leading-relaxed focus:ring-2 focus:ring-indigo-500 focus:outline-none resize-none font-sans"
            />
          </div>

          {/* Certification Checkbox */}
          <div className="p-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 flex items-start gap-2.5 cursor-pointer" onClick={() => setCertified(!certified)}>
            <input
              type="checkbox"
              id="override-certify"
              checked={certified}
              onChange={(e) => setCertified(e.target.checked)}
              className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
            />
            <label htmlFor="override-certify" className="text-xs text-slate-700 leading-normal cursor-pointer select-none">
              أقر بأن البيانات المذكورة أعلاه مطابقة لسجلي الأكاديمي، وأعلم أن حفظ الطلب هنا <strong>لا يحجز أي مقعد</strong> ولا يُعد تقديماً رسمياً حتى أرسله لرئيس القسم.
            </label>
          </div>

          {error && (
            <p role="alert" className="text-xs font-semibold text-rose-700">{error}</p>
          )}

          {saved && (
            <div role="status" className="p-3 rounded-lg border border-emerald-300 bg-emerald-50 text-xs text-emerald-950 space-y-2">
              <p>
                تم حفظ الطلب <strong>{saved.reference}</strong> في هذا المتصفح. الخطوة التالية: أرسله لرئيس القسم من بريدك الجامعي.
                <span className="block text-emerald-800">Saved as {saved.reference}. Next: email it to your department chair from your university account.</span>
              </p>
              <a
                href={petitionService.mailtoLink(saved, REASON_LABELS[saved.reason] ?? saved.reason)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold hover:bg-emerald-800"
              >
                <Mail className="w-3.5 h-3.5" />
                فتح البريد بالطلب جاهزاً (Open email draft)
              </a>
            </div>
          )}

          {/* Action Row */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              aria-label="Close petition and return to planner"
            >
              العودة للجدول
            </button>

            {!saved && (
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold rounded-lg bg-slate-900 hover:bg-black text-white shadow-sm transition-all cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                حفظ الطلب وتجهيز البريد (Save &amp; prepare email)
              </button>
            )}
          </div>

        </form>

      </div>
    </div>
  );
};
