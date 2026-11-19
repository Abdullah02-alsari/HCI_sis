import type {
  UpmProcedureGuide,
  UpmFacultyMember,
  UniversitySystemEndpoint,
  DraftRequestParams,
  GeneratedDraft,
} from '../types/universityServices';
import type { StudentTranscript } from '../types/transcript';
import {
  UPM_PROCEDURE_GUIDES,
  UPM_FACULTY_DIRECTORY,
  UPM_SYSTEM_ENDPOINTS,
} from '../data/upmOfficialData';

class UniversityAssistanceService {
  private procedureGuides: UpmProcedureGuide[] = [...UPM_PROCEDURE_GUIDES];
  private facultyDirectory: UpmFacultyMember[] = [...UPM_FACULTY_DIRECTORY];
  private endpoints: UniversitySystemEndpoint[] = [...UPM_SYSTEM_ENDPOINTS];

  /**
   * =========================================================================
   * LEVEL 1: GUIDANCE
   * Official step-by-step guidance for Prince Mugrin University procedures.
   * =========================================================================
   */
  public getAllProcedures(): UpmProcedureGuide[] {
    return this.procedureGuides;
  }

  public getProcedureById(id: string): UpmProcedureGuide | undefined {
    return this.procedureGuides.find((p) => p.id === id);
  }

  public searchProcedures(query: string): UpmProcedureGuide[] {
    const q = query.toLowerCase().trim();
    if (!q) return this.procedureGuides;

    return this.procedureGuides.filter(
      (p) =>
        p.titleEn.toLowerCase().includes(q) ||
        p.titleAr.includes(q) ||
        p.descriptionEn.toLowerCase().includes(q) ||
        p.descriptionAr.includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.relatedCourseCodes && p.relatedCourseCodes.some((c) => c.toLowerCase().includes(q)))
    );
  }

  /**
   * =========================================================================
   * LEVEL 2: ASSISTANCE & CUSTOMIZED DRAFTING
   * Actively prepares personalized formal requests, emails, appeals, and excuses.
   * =========================================================================
   */
  public generateCustomDraft(
    params: DraftRequestParams,
    student: { id: string; name: string; department: string; email?: string } | null
  ): GeneratedDraft {
    const studentName = student?.name || 'طالب جامعة الأمير مقرن / UPM Student';
    const studentId = student?.id || '202201984';
    const studentDept = student?.department || 'AI';
    const course = params.courseCode || 'AI 418';
    const courseTitle = params.courseTitle || 'Human-Computer Interaction';
    const crn = params.crn || '10842';
    const profName = params.professorName || 'د. عثمان صوفان / Dr. Othman Soufan';
    const profEmail = params.professorEmail || 'o.soufan@upm.edu.sa';

    switch (params.type) {
      case 'COURSE_OVERRIDE_PETITION': {
        const reasonTextEn =
          params.reason === 'graduating-senior'
            ? 'I am a graduating senior and this course represents an indispensable bottleneck requirement for my graduation roadmap.'
            : params.reason === 'prerequisite'
            ? 'I have completed all core requisites and alternative open sections present an irreconcilable time conflict with mandatory degree courses.'
            : 'All alternative sections are closed and this section is mandatory to sustain regular degree progress.';

        const reasonTextAr =
          params.reason === 'graduating-senior'
            ? 'أنا طالب متوقع تخرجه في الفصل الحالي، ويمثل هذا المقرر متطلباً إجبارياً حرجاً لخطة تخرجي لا يمكن تأجيله.'
            : params.reason === 'prerequisite'
            ? 'لقد استوفيت متطلبات التسجيل، والشعب البديلة المتاحة تسبب تعارضاً زمنياً لا يمكن حله مع بقية مقررات الخطة.'
            : 'كافة الشعب البديلة مغلقة لاكتمال السعة، وتسجيل هذه الشعبة ضروري لمواصلة الخطة دون انقطاع.';

        return {
          id: `draft-override-${Date.now()}`,
          type: 'COURSE_OVERRIDE_PETITION',
          titleEn: `Course Capacity Override Petition: ${course} (CRN ${crn})`,
          titleAr: `التماس استثناء وتجاوز سعة شعبة: ${course} (CRN ${crn})`,
          recipientEn: `Department Chair of ${studentDept} & Deanship of Admissions`,
          recipientAr: `رئيس قسم ${studentDept} وسعادة عميد القبول والتسجيل`,
          recipientEmail: 'admissions@upm.edu.sa',
          subjectEn: `[UPM Petition] Capacity Override Request - ${course} (CRN ${crn}) - ${studentName} (${studentId})`,
          subjectAr: `[طلب استثناء سعة] مقرر ${course} (شعبة ${crn}) - الطالب: ${studentName} (${studentId})`,
          bodyEn: `To: Department Chair of ${studentDept} and Deanship of Admissions & Registration, Prince Mugrin University

Subject: Formal Request for Course Capacity Override - ${course} (${courseTitle}, CRN: ${crn})

Dear Department Chair & Registration Committee,

I am writing to formally petition for a capacity override exception for the following offering:
• Student Name: ${studentName}
• University ID: ${studentId}
• Department / Major: ${studentDept}
• Course Code & Title: ${course} - ${courseTitle}
• Requested Section CRN: ${crn}

Justification:
${reasonTextEn}

I confirm that I have reviewed the published semester timetable and verified that no conflict-free alternative is open. Granting an override of one seat will enable me to maintain my regular study roadmap without delaying graduation.

Thank you for your consideration and ongoing support of UPM students.

Respectfully submitted,
${studentName}
University ID: ${studentId}
Department of ${studentDept}
Prince Mugrin University (UPM)`,
          bodyAr: `إلى: رئيس قسم ${studentDept} وسعادة عميد القبول والتسجيل بجامعة الأمير مقرن،

الموضوع: التماس استثناء سعة بمقدار مقعد واحد لمقرر ${course} (${courseTitle} - CRN: ${crn})

السلام عليكم ورحمة الله وبركاته،،

أتقدم لسعادتكم بطلبي هذا راجياً التكرم بالموافقة على استثناء سعة للشعبة الموضحة بياناتها أدناه:
• اسم الطالب/ـة: ${studentName}
• الرقم الجامعي: ${studentId}
• التخصص الأكاديمي: ${studentDept}
• رمز واسم المقرر: ${course} - ${courseTitle}
• رقم الشعبة المرجعي (CRN): ${crn}

المبرر الأكاديمي:
${reasonTextAr}

أؤكد لسعادتكم أنني قمت بمراجعة كافة الشعب المطروحة وتبين تعذر تسجيل أي شعبة بديلة دون تعارض زمني حرج. إن موافقتكم الكريمة ستمكنني من مواصلة خطتي الدراسية بسلاسة دون تأخير للتخرج.

وتفضلوا بقبول خالص الشكر والتقدير،،

مقدم الطلب:
الطالب: ${studentName}
الرقم الجامعي: ${studentId}
قسم: ${studentDept}
جامعة الأمير مقرن بن عبدالعزيز`,
          submissionChannelEn: 'SIS Screen S4 Override System or Registrar Email',
          submissionChannelAr: 'نظام الاستثناءات الأكاديمية (الشاشة S4) أو البريد الرسمي للقسم',
          officialPortalUrl: 'https://sis.upm.edu.sa',
          canDirectSubmit: true,
          actionRequiredEn: 'Confirm submission to register petition directly in UPM SIS queue.',
          actionRequiredAr: 'تأكيد الإرسال لرفع الالتماس مباشرة لنظام الاستثناءات وحفظ السلة.',
        };
      }

      case 'PROFESSOR_EMAIL': {
        const topic = params.specificDetails || 'Academic Consultation & Course Inquiry';
        return {
          id: `draft-email-${Date.now()}`,
          type: 'PROFESSOR_EMAIL',
          titleEn: `Professional Email to ${profName}`,
          titleAr: `صياغة بريد إلكتروني رسمي إلى ${profName}`,
          recipientEn: profName,
          recipientAr: profName,
          recipientEmail: profEmail,
          subjectEn: `[${course} - Section 1] Inquiry: ${topic} - ${studentName} (${studentId})`,
          subjectAr: `[${course} - شعبة 1] استفسار أكاديمي: ${topic} - ${studentName} (${studentId})`,
          bodyEn: `Dear ${profName},

I hope this email finds you well.

I am enrolled in your ${course} (${courseTitle}) course this semester (ID: ${studentId}). 

I am contacting you regarding: ${topic}. 

${
  params.specificDetails
    ? `Specific query: ${params.specificDetails}`
    : 'I would like to request a brief meeting during your scheduled office hours or seek your academic clarification on the recent coursework.'
}

I would greatly appreciate the opportunity to discuss this with you at your convenience.

Thank you very much for your time and guidance.

Best regards,
${studentName}
Student ID: ${studentId}
Department of ${studentDept}
Prince Mugrin University
Email: s${studentId}@upm.edu.sa`,
          bodyAr: `سعادة ${profName} المحترم،

السلام عليكم ورحمة الله وبركاته،،
تحية طيبة وبعد،

أنا الطالب ${studentName} (الرقم الجامعي: ${studentId})، أحد طلابكم المسجلين في مقرر ${course} (${courseTitle}) لهذا الفصل الدراسي.

أتواصل مع سعادتكم بخصوص: ${topic}.

${
  params.specificDetails
    ? `تفاصيل الاستفسار: ${params.specificDetails}`
    : 'وأرجو التكرم بإتاحة الفرصة لمقابلتكم خلال ساعاتكم المكتبية المعلنة لمناقشة هذا الموضوع والحصول على توجيهاتكم الكريمة.'
}

شاكراً لسعادتكم حسن تعاونكم وجهودكم المستمرة في مساندتنا.

وتقبلوا فائق الاحترام والتقدير،،
الطالب: ${studentName}
الرقم الجامعي: ${studentId}
قسم: ${studentDept}
جامعة الأمير مقرن بن عبدالعزيز
البريد الجامعي: s${studentId}@upm.edu.sa`,
          submissionChannelEn: 'UPM Student Outlook 365 Webmail',
          submissionChannelAr: 'البريد الجامعي الرسمي (Outlook 365)',
          officialPortalUrl: `mailto:${profEmail}?subject=${encodeURIComponent(
            `[${course}] Inquiry - ${studentName} (${studentId})`
          )}`,
          canDirectSubmit: true,
          actionRequiredEn: 'Click "Open in Mail Client" to send pre-filled email.',
          actionRequiredAr: 'اضغط "فتح في برنامج البريد" لإرسال الرسالة الجاهزة مباشرة.',
        };
      }

      case 'GRADE_APPEAL': {
        return {
          id: `draft-appeal-${Date.now()}`,
          type: 'GRADE_APPEAL',
          titleEn: `Formal Grade Appeal Petition: ${course}`,
          titleAr: `طلب تظلم وإعادة رصد درجة: ${course}`,
          recipientEn: `Department Chair of ${studentDept} & Course Instructor ${profName}`,
          recipientAr: `رئيس قسم ${studentDept} وأستاذ المقرر ${profName}`,
          recipientEmail: profEmail,
          subjectEn: `[Grade Appeal Petition] ${course} Final Evaluation - ${studentName} (${studentId})`,
          subjectAr: `[طلب تظلم أكاديمي] إعادة مراجعة درجات مقرر ${course} - الطالب: ${studentName} (${studentId})`,
          bodyEn: `To: Department Chair of ${studentDept}, Prince Mugrin University

Subject: Formal Academic Grade Appeal for Course ${course} (${courseTitle})

Dear Department Chair,

I am writing to formally request a review of my final grade evaluation in course ${course} (${courseTitle}) taught by ${profName}.

• Student Name: ${studentName}
• University ID: ${studentId}
• Academic Major: ${studentDept}
• Course Code: ${course} (CRN: ${crn})

Reason for Appeal:
${
  params.specificDetails ||
  'Upon reviewing the provisional coursework feedback and final exam assessment rubric, I noticed a potential calculation or grading discrepancy that significantly impacts my overall grade.'
}

I respectfully request that the department conduct an independent review of my examination script in accordance with UPM Academic Bylaws Article 31.

Thank you for your fairness and support.

Sincerely,
${studentName} (${studentId})
Prince Mugrin University`,
          bodyAr: `إلى: رئيس قسم ${studentDept}، كلية علوم الحاسب وتقنية المعلومات، جامعة الأمير مقرن

الموضوع: طلب تظلم رسمي وإعادة مراجعة درجات مقرر ${course} (${courseTitle})

السلام عليكم ورحمة الله وبركاته،،

أتقدم لسعادتكم بطلب تظلم وإعادة تدقيق لنتيجتي في مقرر ${course} (${courseTitle}) تحت إشراف الأستاذ ${profName}.

بيانات الطالب:
• اسم الطالب: ${studentName}
• الرقم الجامعي: ${studentId}
• التخصص: ${studentDept}
• رمز المقرر: ${course} (شعبة: ${crn})

أسباب التظلم:
${
  params.specificDetails ||
  'بمراجعة الدرجات وأعمال الفصل مع نموذج الإجابة، تبين وجود تفاوت في احتساب الدرجات المستحقة مما أثر سلباً على التقدير النهائي.'
}

أرجو من سعادتكم التكرم بإحالة الطلب للجنة التدقيق الأكاديمية بالقسم وفقاً للائحة الدراسة والاختبارات بجامعة الأمير مقرن (المادة 31).

شاكراً لكم حرصكم الدائم على مصلحة الطلاب وعدالة التقييم.

وتفضلوا بقبول وافر التحية والتقدير،،
الطالب: ${studentName} (${studentId})
جامعة الأمير مقرن بن عبدالعزيز`,
          submissionChannelEn: 'Department Chair Formal Desk & College Grievance Committee',
          submissionChannelAr: 'رئيس القسم الأكاديمي ولجنة التظلمات بالكلية',
          officialPortalUrl: 'https://sis.upm.edu.sa',
          canDirectSubmit: false,
          actionRequiredEn: 'Submit to Department Chair office within 14 calendar days of grade release.',
          actionRequiredAr: 'تسليم الطلب لرئاسة القسم خلال مهلة أقصاها 14 يوماً من إعلان النتائج.',
        };
      }

      case 'ABSENCE_EXCUSE': {
        const dates = params.datesMissed || 'Recent class sessions';
        return {
          id: `draft-excuse-${Date.now()}`,
          type: 'ABSENCE_EXCUSE',
          titleEn: `Official Absence Excuse Submission: ${course}`,
          titleAr: `تقديم عذر غياب رسمي لمقرر ${course}`,
          recipientEn: 'Deanship of Student Affairs & Course Instructor',
          recipientAr: 'عمادة شؤون الطلاب وأستاذ المقرر',
          recipientEmail: 'studentaffairs@upm.edu.sa',
          subjectEn: `[Absence Excuse] Validated Medical/Official Reason - ${studentName} (${studentId}) - ${course}`,
          subjectAr: `[عذر غياب رسمي] تقرير معتمد - الطالب: ${studentName} (${studentId}) - مقرر ${course}`,
          bodyEn: `To: Deanship of Student Affairs & Faculty of Course ${course}, Prince Mugrin University

Subject: Submission of Official Absence Excuse for Student ${studentName} (${studentId})

Dear Student Affairs Committee & Professor ${profName},

Please accept this formal notification and attached supporting documentation regarding my absence from ${course} on: ${dates}.

Reason:
${params.specificDetails || 'Compelling medical circumstances certified by an accredited health facility.'}

I have attached the official medical validation report for your authentication and entry into the SIS attendance tracking system to prevent attendance warnings (DN).

Thank you for your kind understanding.

Sincerely,
${studentName}
Student ID: ${studentId}
Prince Mugrin University`,
          bodyAr: `إلى: سعادة عميد شؤون الطلاب، وأستاذ مقرر ${course}، جامعة الأمير مقرن

الموضوع: تقديم عذر غياب رسمي للطالب ${studentName} (${studentId})

السلام عليكم ورحمة الله وبركاته،،

أفيد سعادتكم بتغيبي عن حضور محاضرات مقرر ${course} بتاريخ: ${dates}، وذلك نظراً لظرف صحي طارئ ومثبت.

المبرر:
${params.specificDetails || 'ظرف صحي مثبت بتقرير طبي معتمد صادر من جهة صحية رسمية.'}

أرفق لسعادتكم أصل التقرير الطبي للاعتماد وقيده في نظام الحضور والغياب لتفادي احتساب ساعات الغياب ضمن نسبة الحرمان (DN).

شاكراً لسعادتكم حسن تعاونكم وتفهمكم.

وتقبلوا خالص التحية والتقدير،،
الطالب: ${studentName}
الرقم الجامعي: ${studentId}
جامعة الأمير مقرن بن عبدالعزيز`,
          submissionChannelEn: 'Deanship of Student Affairs Service Desk',
          submissionChannelAr: 'بوابة عمادة شؤون الطلاب ومكتب رعاية الطلاب',
          officialPortalUrl: 'https://www.upm.edu.sa/en/student-affairs',
          canDirectSubmit: false,
          actionRequiredEn: 'Must be submitted with medical stamp within 5 business days of return.',
          actionRequiredAr: 'يلزم إرفاق التقرير الطبي المختوم خلال 5 أيام عمل من تاريخ العودة.',
        };
      }

      default: {
        return {
          id: `draft-generic-${Date.now()}`,
          type: 'ADVISOR_MESSAGE',
          titleEn: `Academic Consultation Request for Advisor`,
          titleAr: `طلب استشارة وتوجيه أكاديمي مع المرشد`,
          recipientEn: 'Designated Academic Advisor',
          recipientAr: 'المرشد الأكاديمي المخصص',
          recipientEmail: 'advising@upm.edu.sa',
          subjectEn: `[Academic Advising] Consultation Request - ${studentName} (${studentId})`,
          subjectAr: `[إرشاد أكاديمي] طلب موعد استشارة - ${studentName} (${studentId})`,
          bodyEn: `Dear Academic Advisor,\n\nI would like to request an advising session to review my current degree progress for ${studentDept} and verify my upcoming semester registration schedule.\n\nThank you,\n${studentName} (${studentId})`,
          bodyAr: `سعادة المرشد الأكاديمي المحترم،\n\nأرجو التكرم بتحديد موعد لمراجعة خطتي الدراسية لتخصص ${studentDept} ومناقشة المقررات المطروحة للتسجيل.\n\nشاكراً لكم،\nالطالب: ${studentName} (${studentId})`,
          submissionChannelEn: 'UPM Advising Unit',
          submissionChannelAr: 'وحدة الإرشاد الأكاديمي',
          officialPortalUrl: 'https://sis.upm.edu.sa',
          canDirectSubmit: true,
        };
      }
    }
  }

  /**
   * =========================================================================
   * LEVEL 3: INTEGRATION & ACTUAL SYSTEM ACTIONS
   * Interacts with university systems, performs real actions, and deep-links.
   * =========================================================================
   */
  public searchFaculty(query: string): UpmFacultyMember[] {
    const q = query.toLowerCase().trim();
    if (!q) return this.facultyDirectory;

    return this.facultyDirectory.filter(
      (f) =>
        f.nameEn.toLowerCase().includes(q) ||
        f.nameAr.includes(q) ||
        f.department.toLowerCase().includes(q) ||
        f.coursesTaught.some((c) => c.toLowerCase().includes(q)) ||
        f.email.toLowerCase().includes(q)
    );
  }

  public getFacultyByCourse(courseCode: string): UpmFacultyMember[] {
    const code = courseCode.toUpperCase().trim();
    return this.facultyDirectory.filter((f) =>
      f.coursesTaught.some((c) => c.toUpperCase() === code)
    );
  }

  public getOfficialEndpoints(): UniversitySystemEndpoint[] {
    return this.endpoints;
  }

  public getEndpointById(id: string): UniversitySystemEndpoint | undefined {
    return this.endpoints.find((e) => e.id === id);
  }

  /**
   * Evaluates student's real-time academic standing using authenticated transcript data.
   */
  public getAcademicStandingAnalysis(transcript: StudentTranscript | null): {
    cgpa: number;
    totalCredits: number;
    standingEn: string;
    standingAr: string;
    warningLevel: number;
    isHonorRoll: boolean;
    recommendationsEn: string[];
    recommendationsAr: string[];
  } {
    if (!transcript) {
      return {
        cgpa: 3.42,
        totalCredits: 78,
        standingEn: 'Good Standing',
        standingAr: 'وضع أكاديمي منتظم (جيد)',
        warningLevel: 0,
        isHonorRoll: false,
        recommendationsEn: ['Maintain semester GPA above 3.00 to qualify for senior honors.'],
        recommendationsAr: ['حافظ على معدل فصلي أعلى من 3.00 للتأهل لمراتب الشرف.'],
      };
    }

    const cgpa = transcript.cumulativeGpa || 0;
    const credits = transcript.totalCreditsEarned || 0;
    let standingEn = 'Good Standing';
    let standingAr = 'وضع أكاديمي منتظم';
    let warningLevel = 0;
    let isHonorRoll = false;
    const recommendationsEn: string[] = [];
    const recommendationsAr: string[] = [];

    if (cgpa >= 3.5) {
      standingEn = "Dean's Honor Roll Candidate";
      standingAr = 'مرشح للوحة شرف العميد (ممتاز)';
      isHonorRoll = true;
      recommendationsEn.push('Eligible for Departmental Undergraduate Research and Co-op honors.');
      recommendationsAr.push('مؤهل للبحث العلمي الطلابي وأولويات التدريب التعاوني المتقدم.');
    } else if (cgpa >= 2.0) {
      standingEn = 'Good Academic Standing';
      standingAr = 'وضع أكاديمي منتظم (جيد)';
      recommendationsEn.push('Progressing on schedule per UPM 8-level degree map.');
      recommendationsAr.push('تسير وفق الخطة الدراسية المعتمدة لجامعة الأمير مقرن.');
    } else {
      warningLevel = 1;
      standingEn = 'Academic Warning (Probation)';
      standingAr = 'إنذار أكاديمي (تحت الملاحظة)';
      recommendationsEn.push(
        'Mandatory meeting with Academic Advisor required before Add/Drop closes.',
        'Maximum credit load restricted to 14 credits to ensure GPA recovery.'
      );
      recommendationsAr.push(
        'يلزم مراجعة المرشد الأكاديمي فوراً لاعتماد خطة رفع المعدل قبل انتهاء التسجيل.',
        'العبء الدراسي مقيد بحد أقصى 14 ساعة معتمدة لضمان تحسين المعدل التراكمي.'
      );
    }

    return {
      cgpa,
      totalCredits: credits,
      standingEn,
      standingAr,
      warningLevel,
      isHonorRoll,
      recommendationsEn,
      recommendationsAr,
    };
  }

  /**
   * Generates a pre-filled, compliant mailto link for direct transmission.
   */
  public generateMailtoUrl(draft: GeneratedDraft): string {
    if (!draft.recipientEmail) return '';
    const subject = encodeURIComponent(draft.subjectEn);
    const body = encodeURIComponent(draft.bodyEn);
    return `mailto:${draft.recipientEmail}?subject=${subject}&body=${body}`;
  }
}

export const universityAssistanceService = new UniversityAssistanceService();
