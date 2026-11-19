import React, { useState, useMemo } from 'react';
import type {
  UpmProcedureGuide,
  GeneratedDraft,
  DrafterType,
} from '../types/universityServices';
import type { VoiceAgentAppContext } from '../services/voiceAgentEngine';
import { universityAssistanceService } from '../services/universityAssistanceService';
import {
  BookOpen,
  FileEdit,
  ExternalLink,
  CheckCircle2,
  Send,
  Copy,
  Clock,
  Building2,
  Mail,
  UserCheck,
  Search,
  ChevronRight,
  ShieldCheck,
  GraduationCap,
  Sparkles,
  ArrowRight,
} from 'lucide-react';

interface UniversityServicesHubProps {
  appContext: VoiceAgentAppContext;
  language: 'ar' | 'en';
  initialTab?: 'guidance' | 'assistance' | 'integration';
  onExecutePortalAction?: (actionName: string) => void;
  onRequestDraft?: (type: DrafterType) => void;
}

export const UniversityServicesHub: React.FC<UniversityServicesHubProps> = ({
  appContext,
  language,
  initialTab = 'guidance',
}) => {
  const isAr = language === 'ar';
  const [activeLevel, setActiveLevel] = useState<'guidance' | 'assistance' | 'integration'>(initialTab);

  // Level 1: Guidance State
  const [selectedGuideId, setSelectedGuideId] = useState<string>('academic-exception');
  const [guideSearch, setGuideSearch] = useState('');

  // Level 2: Assistance State
  const [selectedDrafterType, setSelectedDrafterType] = useState<DrafterType>('COURSE_OVERRIDE_PETITION');
  const [draftCourseCode, setDraftCourseCode] = useState('AI 418');
  const [draftCrn, setDraftCrn] = useState('10842');
  const [draftReason, setDraftReason] = useState('graduating-senior');
  const [draftDetails, setDraftDetails] = useState('');
  const [activeDraft, setActiveDraft] = useState<GeneratedDraft | null>(() => {
    return universityAssistanceService.generateCustomDraft(
      {
        type: 'COURSE_OVERRIDE_PETITION',
        courseCode: 'AI 418',
        crn: '10842',
        reason: 'graduating-senior',
      },
      appContext.currentUser
    );
  });
  const [copyFeedback, setCopyFeedback] = useState(false);

  // Level 3: Integration State
  const [facultySearch, setFacultySearch] = useState('');
  const [actionSuccessNotice, setActionSuccessNotice] = useState<string | null>(null);

  // Academic Standing derived from transcript
  const academicStanding = useMemo(() => {
    return universityAssistanceService.getAcademicStandingAnalysis(appContext.transcript);
  }, [appContext.transcript]);

  // Guides list
  const filteredGuides = useMemo(() => {
    return universityAssistanceService.searchProcedures(guideSearch);
  }, [guideSearch]);

  const selectedGuide = useMemo(() => {
    return universityAssistanceService.getProcedureById(selectedGuideId) || filteredGuides[0];
  }, [selectedGuideId, filteredGuides]);

  // Faculty list
  const filteredFaculty = useMemo(() => {
    return universityAssistanceService.searchFaculty(facultySearch);
  }, [facultySearch]);

  // Generate / Regenerate customized draft
  const handleGenerateDraft = (type = selectedDrafterType) => {
    const draft = universityAssistanceService.generateCustomDraft(
      {
        type,
        courseCode: draftCourseCode,
        crn: draftCrn,
        reason: draftReason,
        specificDetails: draftDetails,
      },
      appContext.currentUser
    );
    setActiveDraft(draft);
  };

  // Switch to Level 2 from Level 1 procedure guide
  const handleStartAssistanceFromGuide = (guide: UpmProcedureGuide) => {
    let type: DrafterType = 'COURSE_OVERRIDE_PETITION';
    if (guide.id === 'academic-exception') type = 'COURSE_OVERRIDE_PETITION';
    else if (guide.id === 'contact-professors') type = 'PROFESSOR_EMAIL';
    else if (guide.id === 'academic-complaints') type = 'GRADE_APPEAL';
    else if (guide.id === 'academic-advising') type = 'ADVISOR_MESSAGE';

    setSelectedDrafterType(type);
    handleGenerateDraft(type);
    setActiveLevel('assistance');
  };

  // Copy draft to clipboard
  const handleCopyDraft = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 2000);
    appContext.showToast(
      isAr ? 'تم نسخ الطلب بنجاح إلى الحافظة' : 'Draft copied to clipboard successfully',
      'success'
    );
  };

  // Launch official petition modal (Screen S4)
  const handleLaunchOfficialPetitionModal = () => {
    if (appContext.onOpenOverrideModal) {
      appContext.onOpenOverrideModal(
        draftCourseCode,
        'Human-Computer Interaction',
        draftCrn
      );
      setActionSuccessNotice(
        isAr
          ? `تم فتح نموذج الشاشة S4 لمقرر ${draftCourseCode}. يمكنك تأكيد رفع الالتماس لرئيس القسم وحفظ سلتك.`
          : `Opened Screen S4 modal for ${draftCourseCode}. You can now certify and submit to the Department Chair.`
      );
    }
  };

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="flex flex-col h-full bg-slate-900/60 overflow-hidden">
      {/* =========================================================================
          TOP LEVEL NAVIGATOR: 3 MANDATORY LEVELS OF ASSISTANCE
      ========================================================================= */}
      <div className="flex items-center justify-between p-3 border-b border-slate-800 bg-slate-950/70">
        <div className="flex items-center gap-2">
          {/* Level 1 Button */}
          <button
            onClick={() => setActiveLevel('guidance')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
              activeLevel === 'guidance'
                ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <BookOpen className="w-4 h-4 text-blue-300" />
            <span>{isAr ? 'المستوى 1: التوجيه والإرشاد' : 'Level 1: Guidance'}</span>
          </button>

          {/* Level 2 Button */}
          <button
            onClick={() => setActiveLevel('assistance')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
              activeLevel === 'assistance'
                ? 'bg-purple-600 text-white shadow-lg shadow-purple-500/20'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <FileEdit className="w-4 h-4 text-purple-300" />
            <span>{isAr ? 'المستوى 2: الصياغة والتجهيز' : 'Level 2: Assistance'}</span>
          </button>

          {/* Level 3 Button */}
          <button
            onClick={() => setActiveLevel('integration')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
              activeLevel === 'integration'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-500/20'
                : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Sparkles className="w-4 h-4 text-emerald-300" />
            <span>{isAr ? 'المستوى 3: التكامل والعمليات' : 'Level 3: Live Actions'}</span>
          </button>
        </div>

        {/* Institution Badge: STRICT PRINCE MUGRIN UNIVERSITY REQUIREMENT */}
        <div className="hidden md:flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-800 border border-slate-700/80 text-slate-300 text-xs">
          <GraduationCap className="w-3.5 h-3.5 text-emerald-400" />
          <span className="font-semibold text-emerald-300">
            {isAr ? 'جامعة الأمير مقرن (UPM)' : 'Prince Mugrin University (UPM)'}
          </span>
        </div>
      </div>

      {/* =========================================================================
          CONTENT: LEVEL 1 - GUIDANCE (Step-by-Step Procedure Guides)
      ========================================================================= */}
      {activeLevel === 'guidance' && (
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden p-3 sm:p-4 gap-3">
          {/* Left Column: List of Procedures */}
          <div className="w-full md:w-5/12 flex flex-col bg-slate-950/50 border border-slate-800 rounded-2xl overflow-hidden p-3">
            <div className="relative mb-3">
              <Search className="w-4 h-4 absolute top-2.5 left-2.5 text-slate-400" />
              <input
                type="text"
                value={guideSearch}
                onChange={(e) => setGuideSearch(e.target.value)}
                placeholder={isAr ? 'ابحث في إجراءات الجامعة...' : 'Search university procedures...'}
                className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {filteredGuides.map((guide) => {
                const isSelected = selectedGuide?.id === guide.id;
                return (
                  <div
                    key={guide.id}
                    onClick={() => setSelectedGuideId(guide.id)}
                    className={`p-3 rounded-xl cursor-pointer transition-all border ${
                      isSelected
                        ? 'bg-blue-950/60 border-blue-500/60 shadow-md text-white'
                        : 'bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 uppercase">
                        {guide.category}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                    <h4 className="text-xs sm:text-sm font-bold line-clamp-1">
                      {isAr ? guide.titleAr : guide.titleEn}
                    </h4>
                    <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">
                      {isAr ? guide.descriptionAr : guide.descriptionEn}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Detailed Procedure Steps & Next Action Prompt */}
          <div className="flex-1 flex flex-col bg-slate-950/70 border border-slate-800 rounded-2xl overflow-y-auto p-4 sm:p-5">
            {selectedGuide && (
              <div className="space-y-4">
                {/* Header */}
                <div className="border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-blue-600/20 text-blue-400 border border-blue-500/30">
                      {isAr ? 'الإجراء الرسمي المعتمد' : 'Official UPM Policy'}
                    </span>
                    <span className="text-xs text-slate-400">
                      {isAr ? selectedGuide.responsibleEntityAr : selectedGuide.responsibleEntityEn}
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-white">
                    {isAr ? selectedGuide.titleAr : selectedGuide.titleEn}
                  </h3>
                  <p className="text-xs text-slate-300 mt-1">
                    {isAr ? selectedGuide.descriptionAr : selectedGuide.descriptionEn}
                  </p>
                </div>

                {/* Official Bylaw Box */}
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-amber-400 mb-1">
                    <ShieldCheck className="w-4 h-4" />
                    <span>{isAr ? 'سند اللائحة الأكاديمية بجامعة الأمير مقرن' : 'UPM Academic Council Bylaw'}</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">
                    {isAr ? selectedGuide.officialPolicyAr : selectedGuide.officialPolicyEn}
                  </p>
                  {selectedGuide.deadlineNoteEn && (
                    <div className="mt-2 text-[11px] font-semibold text-rose-400 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{isAr ? selectedGuide.deadlineNoteAr : selectedGuide.deadlineNoteEn}</span>
                    </div>
                  )}
                </div>

                {/* Step-by-Step Procedure Workflow */}
                <div>
                  <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2.5">
                    {isAr ? 'خطوات التنفيذ خطوة بخطوة:' : 'Step-by-Step Instructions:'}
                  </h4>
                  <div className="space-y-2">
                    {(isAr ? selectedGuide.stepsAr : selectedGuide.stepsEn).map((step, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80 text-xs text-slate-200"
                      >
                        <span className="flex-shrink-0 w-5 h-5 rounded-full bg-blue-500/20 text-blue-300 flex items-center justify-center font-bold text-[10px]">
                          {idx + 1}
                        </span>
                        <p className="leading-relaxed">{step}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Level 1 -> Level 2 Bridge: Next Steps CTA */}
                <div className="p-4 rounded-2xl bg-gradient-to-r from-purple-950/60 to-slate-900 border border-purple-500/30 flex flex-col sm:flex-row items-center justify-between gap-3 mt-4">
                  <div>
                    <h5 className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
                      <FileEdit className="w-4 h-4 text-purple-400" />
                      <span>{isAr ? 'هل تحتاج لمساعدة في إعداد هذا الطلب؟' : 'Need help preparing this request?'}</span>
                    </h5>
                    <p className="text-[11px] text-slate-300 mt-0.5">
                      {isAr
                        ? 'يمكن للمرشد زياد صياغة الالتماس أو البريد الإلكتروني الرسمي نيابة عنك مباشرة.'
                        : 'Advisor Zaid can draft your customized petition or formal email right now.'}
                    </p>
                  </div>

                  <button
                    onClick={() => handleStartAssistanceFromGuide(selectedGuide)}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white shadow-lg shadow-purple-500/20 transition-all flex-shrink-0"
                  >
                    <span>{isAr ? 'الانتقال للصياغة المخصصة' : 'Start Assistance'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          CONTENT: LEVEL 2 - ASSISTANCE (Customized Drafting & Preparation)
      ========================================================================= */}
      {activeLevel === 'assistance' && (
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden p-3 sm:p-4 gap-3">
          {/* Left Column: Form Configuration Parameters */}
          <div className="w-full md:w-5/12 flex flex-col bg-slate-950/70 border border-slate-800 rounded-2xl p-4 overflow-y-auto space-y-3.5">
            <div>
              <h4 className="text-sm font-bold text-white flex items-center gap-2">
                <FileEdit className="w-4 h-4 text-purple-400" />
                <span>{isAr ? 'تخصيص وإعداد الطلب الأكاديمي' : 'Customize Academic Request'}</span>
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                {isAr
                  ? 'يصيغ المستشار طلباً مخصصاً متوافقاً مع معايير جامعة الأمير مقرن.'
                  : 'Zaid crafts an official UPM-compliant petition with your academic data.'}
              </p>
            </div>

            {/* Drafter Type Selector */}
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                {isAr ? 'نوع الوثيقة أو الالتماس:' : 'Document / Petition Type:'}
              </label>
              <select
                value={selectedDrafterType}
                onChange={(e) => {
                  const type = e.target.value as DrafterType;
                  setSelectedDrafterType(type);
                  handleGenerateDraft(type);
                }}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:ring-1 focus:ring-purple-500"
              >
                <option value="COURSE_OVERRIDE_PETITION">
                  {isAr ? 'التماس استثناء سعة شعبة (Screen S4)' : 'Course Capacity Override Petition (S4)'}
                </option>
                <option value="PROFESSOR_EMAIL">
                  {isAr ? 'بريد إلكتروني رسمي لعضو هيئة تدريس' : 'Professional Email to Professor'}
                </option>
                <option value="GRADE_APPEAL">
                  {isAr ? 'طلب تظلم وإعادة تصحيح نتيجة' : 'Formal Grade Appeal Letter'}
                </option>
                <option value="ABSENCE_EXCUSE">
                  {isAr ? 'خطاب تقديم عذر غياب معتمد' : 'Validated Medical / Absence Excuse'}
                </option>
                <option value="ADVISOR_MESSAGE">
                  {isAr ? 'رسالة استشارة للمرشد الأكاديمي' : 'Academic Advisor Consultation Message'}
                </option>
              </select>
            </div>

            {/* Course Code & CRN */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                  {isAr ? 'رمز المقرر:' : 'Course Code:'}
                </label>
                <input
                  type="text"
                  value={draftCourseCode}
                  onChange={(e) => setDraftCourseCode(e.target.value)}
                  placeholder="AI 418"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                  {isAr ? 'رقم الشعبة (CRN):' : 'Section CRN:'}
                </label>
                <input
                  type="text"
                  value={draftCrn}
                  onChange={(e) => setDraftCrn(e.target.value)}
                  placeholder="10842"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            {/* Specific Justification Reason */}
            <div>
              <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                {isAr ? 'المبرر الأكاديمي الرئيسي:' : 'Primary Academic Justification:'}
              </label>
              <select
                value={draftReason}
                onChange={(e) => setDraftReason(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
              >
                <option value="graduating-senior">
                  {isAr ? 'طالب خريج والمقرر إجباري للتخرج' : 'Graduating Senior (Mandatory for Graduation)'}
                </option>
                <option value="prerequisite">
                  {isAr ? 'شعب بديلة تسبب تعارضاً جدولياً حرجاً' : 'Prerequisite conflict / Irreconcilable time clash'}
                </option>
                <option value="capacity-closed">
                  {isAr ? 'اكتمال الطاقة الاستيعابية لكافة الشعب' : 'Capacity full on all alternative sections'}
                </option>
              </select>
            </div>

            {/* Additional Custom Context */}
            <div>
              <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                {isAr ? 'تفاصيل إضافية مخصصة (اختياري):' : 'Additional Context Details (Optional):'}
              </label>
              <textarea
                value={draftDetails}
                onChange={(e) => setDraftDetails(e.target.value)}
                rows={3}
                placeholder={
                  isAr
                    ? 'مثال: أحتاج حضور الساعات المكتبية بخصوص مشروع التخرج أو الاستفسار عن كويز الأسبوع الرابع...'
                    : 'e.g. Need to discuss milestone 1 feedback or explain medical leave dates...'
                }
                className="w-full bg-slate-900 border border-slate-700 rounded-xl p-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-purple-500"
              />
            </div>

            {/* Regenerate Button */}
            <button
              onClick={() => handleGenerateDraft()}
              className="w-full py-2.5 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white shadow-md shadow-purple-500/20 transition-all flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>{isAr ? 'تحديث وتجهيز الصياغة' : 'Update & Prepare Draft'}</span>
            </button>
          </div>

          {/* Right Column: Generated Personalized Draft & Action Triggers */}
          <div className="flex-1 flex flex-col bg-slate-950/70 border border-slate-800 rounded-2xl overflow-hidden p-4 sm:p-5">
            {activeDraft && (
              <div className="flex-1 flex flex-col h-full overflow-hidden">
                {/* Header Information */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 uppercase">
                      {isAr ? 'مسودة جاهزة للإرسال' : 'Prepared Draft'}
                    </span>
                    <h3 className="text-base font-bold text-white mt-1">
                      {isAr ? activeDraft.titleAr : activeDraft.titleEn}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {isAr ? `الجهة المستلمة: ${activeDraft.recipientAr}` : `Recipient: ${activeDraft.recipientEn}`}
                    </p>
                  </div>

                  {/* Copy Action */}
                  <button
                    onClick={() => handleCopyDraft(isAr ? activeDraft.bodyAr : activeDraft.bodyEn)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 transition-colors"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copyFeedback ? (isAr ? 'تم النسخ!' : 'Copied!') : (isAr ? 'نسخ النص' : 'Copy Text')}</span>
                  </button>
                </div>

                {/* Draft Subject Header */}
                <div className="my-2 p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs">
                  <span className="font-bold text-purple-400">{isAr ? 'عنوان الرسالة: ' : 'Subject: '}</span>
                  <span className="text-slate-200">{isAr ? activeDraft.subjectAr : activeDraft.subjectEn}</span>
                </div>

                {/* Draft Content Box */}
                <div className="flex-1 overflow-y-auto p-4 rounded-xl bg-slate-900/90 border border-slate-800 text-xs leading-relaxed font-mono whitespace-pre-wrap text-slate-200 select-all">
                  {isAr ? activeDraft.bodyAr : activeDraft.bodyEn}
                </div>

                {/* Action Trigger Bar: Level 2 -> Level 3 Bridge */}
                <div className="pt-3 border-t border-slate-800 mt-3 flex items-center justify-between gap-3">
                  <div className="text-[11px] text-slate-400">
                    <span className="font-semibold text-slate-300">
                      {isAr ? 'القناة المعتمدة: ' : 'Official Channel: '}
                    </span>
                    <span>{isAr ? activeDraft.submissionChannelAr : activeDraft.submissionChannelEn}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Launch in Mail Client if email */}
                    {activeDraft.recipientEmail && (
                      <a
                        href={universityAssistanceService.generateMailtoUrl(activeDraft)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-500/20 transition-all"
                      >
                        <Mail className="w-4 h-4" />
                        <span>{isAr ? 'فتح في برنامج البريد' : 'Open in Mail'}</span>
                      </a>
                    )}

                    {/* Submit via Screen S4 if Override Petition */}
                    {activeDraft.type === 'COURSE_OVERRIDE_PETITION' && (
                      <button
                        onClick={handleLaunchOfficialPetitionModal}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-500/20 transition-all"
                      >
                        <Send className="w-4 h-4" />
                        <span>{isAr ? 'رفع الالتماس (Screen S4)' : 'Submit Override (S4)'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Feedback notice if petition was triggered */}
                {actionSuccessNotice && (
                  <div className="mt-2 p-2 rounded-xl bg-emerald-950/80 border border-emerald-500/40 text-emerald-200 text-xs flex items-center gap-2 animate-fade-in">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    <p>{actionSuccessNotice}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          CONTENT: LEVEL 3 - INTEGRATION & ACTUAL SYSTEM ACTIONS
      ========================================================================= */}
      {activeLevel === 'integration' && (
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden p-3 sm:p-4 gap-3">
          {/* Left Column: Live SIS Academic Standing & System Portals */}
          <div className="w-full md:w-5/12 flex flex-col bg-slate-950/70 border border-slate-800 rounded-2xl p-4 overflow-y-auto space-y-4">
            {/* Live Academic Standing Card */}
            <div className="p-4 rounded-xl bg-gradient-to-tr from-slate-900 to-slate-800 border border-slate-700/80 shadow-md">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  {isAr ? 'البيانات الحية من السجل' : 'Live Transcript Data'}
                </span>
                <span className="text-xs text-slate-400 font-semibold">{appContext.currentUser?.id || '202201984'}</span>
              </div>

              <div className="grid grid-cols-2 gap-3 my-2">
                <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800">
                  <span className="text-[11px] text-slate-400 block">{isAr ? 'المعدل التراكمي (CGPA):' : 'Cumulative GPA:'}</span>
                  <span className="text-lg font-bold text-emerald-400 font-mono">
                    {academicStanding.cgpa.toFixed(2)} / 4.00
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800">
                  <span className="text-[11px] text-slate-400 block">{isAr ? 'الساعات المنجزة:' : 'Earned Credits:'}</span>
                  <span className="text-lg font-bold text-sky-400 font-mono">
                    {academicStanding.totalCredits} {isAr ? 'ساعة' : 'Hrs'}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-slate-300 mt-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="font-semibold">{isAr ? academicStanding.standingAr : academicStanding.standingEn}</span>
              </div>
            </div>

            {/* Official University Portals (Deep Links) */}
            <div>
              <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <ExternalLink className="w-3.5 h-3.5 text-emerald-400" />
                <span>{isAr ? 'بوابات جامعة الأمير مقرن الرسمية:' : 'Official UPM System Endpoints:'}</span>
              </h4>
              <div className="space-y-2">
                {universityAssistanceService.getOfficialEndpoints().map((ep) => (
                  <a
                    key={ep.id}
                    href={ep.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/50 transition-all flex items-center justify-between group"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-white group-hover:text-emerald-300 transition-colors">
                          {isAr ? ep.nameAr : ep.nameEn}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-800 text-slate-400">
                          {ep.serviceCategory}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                        {isAr ? ep.descriptionAr : ep.descriptionEn}
                      </p>
                    </div>
                    <ExternalLink className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 transition-colors flex-shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Authentic UPM Faculty Directory & 1-Click Communications */}
          <div className="flex-1 flex flex-col bg-slate-950/70 border border-slate-800 rounded-2xl p-4 overflow-hidden">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-emerald-400" />
                  <span>{isAr ? 'دليل أعضاء هيئة التدريس والتواصل المباشر' : 'Faculty Directory & Direct Actions'}</span>
                </h4>
                <p className="text-xs text-slate-400">
                  {isAr
                    ? 'بيانات أساتذة المقررات، المكاتب، الساعات المكتبية، وبدء التواصل المباشر.'
                    : 'Real faculty records, office locations, hours, and instant email dispatch.'}
                </p>
              </div>

              <div className="relative w-48 sm:w-56">
                <Search className="w-3.5 h-3.5 absolute top-2.5 left-2.5 text-slate-400" />
                <input
                  type="text"
                  value={facultySearch}
                  onChange={(e) => setFacultySearch(e.target.value)}
                  placeholder={isAr ? 'ابحث عن أستاذ أو مقرر...' : 'Search instructor or course...'}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {filteredFaculty.map((fac) => (
                <div
                  key={fac.id}
                  className="p-3.5 rounded-xl bg-slate-900/80 hover:bg-slate-850 border border-slate-800 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-white">{isAr ? fac.nameAr : fac.nameEn}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-emerald-400 font-semibold">
                        {fac.department}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">{isAr ? fac.titleAr : fac.titleEn}</p>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 pt-1">
                      <span className="flex items-center gap-1">
                        <Building2 className="w-3 h-3 text-slate-500" />
                        <span>{fac.officeLocation}</span>
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-500" />
                        <span>{isAr ? fac.officeHoursAr : fac.officeHoursEn}</span>
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => {
                        setDraftCourseCode(fac.coursesTaught[0] || 'AI 418');
                        setSelectedDrafterType('PROFESSOR_EMAIL');
                        const draft = universityAssistanceService.generateCustomDraft(
                          {
                            type: 'PROFESSOR_EMAIL',
                            professorName: isAr ? fac.nameAr : fac.nameEn,
                            professorEmail: fac.email,
                            courseCode: fac.coursesTaught[0],
                          },
                          appContext.currentUser
                        );
                        setActiveDraft(draft);
                        setActiveLevel('assistance');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/40 text-xs font-semibold transition-colors flex items-center gap-1.5"
                    >
                      <FileEdit className="w-3.5 h-3.5" />
                      <span>{isAr ? 'صياغة إيميل' : 'Draft Email'}</span>
                    </button>

                    <a
                      href={`mailto:${fac.email}?subject=${encodeURIComponent(`[UPM Academic Inquiry] - ${appContext.currentUser?.name || 'Student'}`)}`}
                      className="p-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white transition-colors"
                      title={isAr ? 'إرسال بريد فوري' : 'Send email'}
                    >
                      <Mail className="w-4 h-4" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
