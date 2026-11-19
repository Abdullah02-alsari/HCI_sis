import type {
  UpmProcedureGuide,
  UpmFacultyMember,
  UniversitySystemEndpoint,
} from '../types/universityServices';

/**
 * =========================================================================
 * 1. OFFICIAL UNIVERSITY PROCEDURE GUIDES (LEVEL 1: GUIDANCE)
 * Specific to Prince Mugrin University (UPM), Medina, Saudi Arabia.
 * =========================================================================
 */
export const UPM_PROCEDURE_GUIDES: UpmProcedureGuide[] = [
  {
    id: 'academic-exception',
    category: 'EXCEPTIONS',
    titleEn: 'Requesting an Academic Exception & Capacity Override (Screen S4)',
    titleAr: 'طلب استثناء أكاديمي وتجاوز سعة الشعبة (الشاشة S4)',
    descriptionEn:
      'Official procedure to petition for closed-section capacity override, prerequisite waiver, or graduating senior study plan adjustments at Prince Mugrin University.',
    descriptionAr:
      'الإجراء الرسمي لتقديم التماس استثناء سعة شعبة مغلقة، أو تجاوز متطلب سابق، أو تعديل خطة تخرج طالب متوقع تخرجه في جامعة الأمير مقرن.',
    officialPolicyEn:
      'Per UPM Academic Council Regulations Article 24: Overrides are strictly limited to graduating seniors with bottleneck courses, prerequisite co-enrollment where failure in the prerequisite was not due to attendance DN, or departmental schedule chokepoints. Approvals require Department Chair concurrence and College Dean endorsement.',
    officialPolicyAr:
      'وفقاً للائحة الدراسة والاختبارات بجامعة الأمير مقرن (المادة 24): يقتصر قبول الاستثناءات على الطلبة الخريجين المتعثرين بسبب مقرر إجباري، أو التسجيل المتزامن للمتطلب السابق، أو إغلاق الشعب الوحيدة المتاحة. تتطلب الموافقة تأييد رئيس القسم واعتماد عميد الكلية.',
    stepsEn: [
      'Step 1: Identify the bottleneck course code and specific 5-digit CRN section.',
      'Step 2: Verify that all alternative open sections create an irreconcilable time conflict with mandatory degree courses.',
      'Step 3: Prepare formal justification (Graduating Senior, Prerequisite Co-requisite, or Accreditation Chokepoint).',
      'Step 4: Submit formal petition through SIS Override System (Screen S4) or Department Chair formal dispatch.',
      'Step 5: Track petition status via your 24-hour reserved cart token (OVR-2026-XXXX).',
      'Step 6: Upon Department Chair approval, Admissions & Registration processes registration within 2 business days.',
    ],
    stepsAr: [
      'الخطوة 1: تحديد رمز المقرر ورقم الشعبة المرجعي (CRN) المكون من 5 أرقام بدقة.',
      'الخطوة 2: التأكد من أن الشعب البديلة المفتوحة تسبب تعارضاً زمنياً لا يمكن حله مع مقررات الخطة.',
      'الخطوة 3: صياغة المبرر الأكاديمي الرسمي (طالب متوقع تخرجه، متطلب متزامن، أو انعدام البدائل).',
      'الخطوة 4: رفع الالتماس عبر نظام الاستثناءات (الشاشة S4) أو إرساله مباشرة لرئيس القسم.',
      'الخطوة 5: متابعة حالة الطلب برقم الحفظ المؤقت للسلة (Token: OVR-2026-XXXX) الصالح لمدة 24 ساعة.',
      'الخطوة 6: فور موافقة رئيس القسم، تتولى عمادة القبول والتسجيل إدراج الشعبة في جدولك خلال يومي عمل.',
    ],
    deadlineNoteEn: 'Deadline: Must be submitted by Thursday 4:00 PM of Add/Drop Week.',
    deadlineNoteAr: 'الموعد النهائي: يجب تقديم الطلب قبل نهاية يوم الخميس (الساعة 4:00 عصراً) في أسبوع الحذف والإضافة.',
    responsibleEntityEn: 'Department Chair & Deanship of Admissions and Registration',
    responsibleEntityAr: 'رئيس القسم الأكاديمي وعمادة القبول والتسجيل',
    officialPortalUrl: 'https://sis.upm.edu.sa',
    relatedCourseCodes: ['AI 418', 'SWE 301', 'CS 351', 'FC 401', 'MATH 201'],
  },
  {
    id: 'course-registration',
    category: 'REGISTRATION',
    titleEn: 'Course Registration, Add & Drop Procedures on UPM Banner SIS',
    titleAr: 'إجراءات التسجيل والحذف والإضافة عبر نظام بانر (UPM SIS)',
    descriptionEn:
      'Step-by-step instructions for registering semester offerings, managing CRNs, satisfying paired tutorial co-requisites, and observing 12-18 credit load policies.',
    descriptionAr:
      'دليل تفصيلي لتسجيل المقررات الفصلية، واختيار الشعب، وتسجيل حصص التمارين المقترنة، ومراعاة الحد الأدنى (12) والأقصى (18) للساعات.',
    officialPolicyEn:
      'Students must register between 12 and 18 credit hours. Students with Cumulative GPA >= 3.00 in their final year may request an overload up to 21 credits. Coupled sections (Lecture + Tutorial, e.g. MATH 101) must be registered concurrently.',
    officialPolicyAr:
      'العبء الدراسي المعتمد يتراوح بين 12 إلى 18 ساعة معتمدة. يجوز للطلبة المتوقع تخرجهم بمعدل تراكمي 3.00 فما فوق رفع العبء إلى 21 ساعة بموافقة العميد. الشعب المقترنة (المحاضرة + التمارين كـ MATH 101) يلزم تسجيلهما سوياً.',
    stepsEn: [
      'Step 1: Check your registration round appointment based on earned credit level.',
      'Step 2: Review your 8-level Degree Study Plan and identify prerequisite clearances.',
      'Step 3: Search course offerings by department or subject code in the Course Catalog.',
      'Step 4: For courses requiring paired tutorials or labs, select complementary sections without time conflict.',
      'Step 5: Verify total credit hours fall strictly within policy (12 to 18 credits).',
      'Step 6: Click "Confirm Registration" to execute registration on the student record.',
    ],
    stepsAr: [
      'الخطوة 1: مراجعة موعد بدء التسجيل المخصص لمستواك الدراسي حسب الساعات المنجزة.',
      'الخطوة 2: الاطلاع على خطتك الدراسية والتأكد من استيفاء المتطلبات السابقة للمقررات.',
      'الخطوة 3: البحث في دليل المقررات المطروحة حسب القسم أو رمز المقرر.',
      'الخطوة 4: للمقررات التي تتطلب حصص تمارين أو معامل مقترنة، اختر الشعب التكميلية المتوافقة زمنياً.',
      'الخطوة 5: التأكد من أن إجمالي الساعات المسجلة يتراوح بين 12 و18 ساعة معتمدة.',
      'الخطوة 6: الضغط على "تثبيت التسجيل النهائي" لحفظ الجدول في سجلك الأكاديمي الرسمي.',
    ],
    deadlineNoteEn: 'Add/Drop Period: First 5 business days of each academic semester.',
    deadlineNoteAr: 'فترة الحذف والإضافة: أول 5 أيام عمل من بداية الفصل الدراسي.',
    responsibleEntityEn: 'Deanship of Admissions and Registration',
    responsibleEntityAr: 'عمادة القبول والتسجيل',
    officialPortalUrl: 'https://sis.upm.edu.sa',
  },
  {
    id: 'semester-grades',
    category: 'GRADES',
    titleEn: 'Semester Grades, GPA Scale, and Academic Standing Guidelines',
    titleAr: 'الدرجات الفصلية، مقياس المعدل التراكمي (GPA)، والوضع الأكاديمي',
    descriptionEn:
      'Understanding UPM letter grade grading scale (4.00 max), Dean’s Honor List criteria, midterm feedback access, and academic warning regulations.',
    descriptionAr:
      'شرح نظام التقديرات المعتمد بجامعة الأمير مقرن (من 4.00)، شروط لوحة شرف العميد، ومتابعة الإنذارات الأكاديمية وسبل معالجتها.',
    officialPolicyEn:
      'UPM operates on a 4.00 Grade Point Average scale (A+: 4.00, A: 3.75, B+: 3.50, B: 3.00, C+: 2.50, C: 2.00, D+: 1.50, D: 1.00, F: 0.00). An Academic Warning is issued when cumulative GPA drops below 2.00.',
    officialPolicyAr:
      'تعتمد جامعة الأمير مقرن مقياس المعدل من 4.00 نقاط (A+: 4.00, A: 3.75, B+: 3.50, B: 3.00, C+: 2.50, C: 2.00, D+: 1.50, D: 1.00, F: 0.00). يوجه للحرص إنذار أكاديمي إذا قل المعدل التراكمي عن 2.00.',
    stepsEn: [
      'Step 1: Check provisional grades posted by instructors on D2L Brightspace gradebook.',
      'Step 2: Access official final grades through Banner SIS under Student Records -> Final Grades.',
      'Step 3: Review Term GPA and newly calculated Cumulative GPA.',
      'Step 4: If Cumulative GPA >= 3.50 with 15+ credits and no F/DN, student earns Dean’s Honor List certificate.',
      'Step 5: If CGPA < 2.00, student must meet academic advisor to construct a GPA recovery study plan.',
    ],
    stepsAr: [
      'الخطوة 1: مراجعة درجات الواجبات والاختبارات الفصلية عبر نظام D2L Brightspace.',
      'الخطوة 2: الدخول على الدرجات النهائية المعتمدة عبر بوابة SIS بانر تحت قائمة "السجلات الأكاديمية".',
      'الخطوة 3: الاطلاع على المعدل الفصلي والمعدل التراكمي العام الجديد.',
      'الخطوة 4: في حال تحقيق معدل 3.50 فما فوق مع عبء 15 ساعة ودون رسوب، يدرج الطالب في لوحة شرف العميد.',
      'الخطوة 5: في حال انخفاض المعدل عن 2.00، يلتزم الطالب بمراجعة مرشده لوضع خطة رفع المعدل وتجنب الإنذار.',
    ],
    responsibleEntityEn: 'Deanship of Admissions & Registration & College Deans',
    responsibleEntityAr: 'عمادة القبول والتسجيل وعمداء الكليات',
    officialPortalUrl: 'https://sis.upm.edu.sa',
  },
  {
    id: 'academic-records',
    category: 'RECORDS',
    titleEn: 'Official Academic Transcripts, Verification & Degree Audits',
    titleAr: 'السجل الأكاديمي الرسمي، الإفادات، والتدقيق للتخرج',
    descriptionEn:
      'How to generate digital unofficial transcripts, order official authenticated transcripts, and monitor degree completion progress.',
    descriptionAr:
      'طريقة استعراض السجل الأكاديمي الرقمي، وطلب السجل الرسمي المعتمد والمختوم، والتحقق من ساعات التخرج.',
    officialPolicyEn:
      'Unofficial transcripts can be printed via SIS anytime at no charge. Official signed & stamped transcripts or English degree certificates can be requested through the Student Services portal or in person at the Registrar Deanship.',
    officialPolicyAr:
      'يمكن للطلبة طباعة السجل غير الرسمي عبر نظام SIS في أي وقت مجاناً. بينما يتم طلب السجلات الرسمية المختومة والموثقة باللغتين العربية والإنجليزية عبر بوابة الخدمات الطلابية أو بمراجعة عمادة القبول والتسجيل.',
    stepsEn: [
      'Step 1: Open UPM SIS Portal -> Student Records -> Academic Transcript.',
      'Step 2: Select Transcript Level (Undergraduate) and Transcript Type (Web/Official).',
      'Step 3: Verify completed term credits, earned grades, transfer credits, and current CGPA.',
      'Step 4: For official hardcopy with university stamp, submit formal request via Registrar service desk.',
      'Step 5: Collect physical copy from Deanship of Admissions & Registration (Building A, Ground Floor).',
    ],
    stepsAr: [
      'الخطوة 1: تسجيل الدخول لنظام SIS -> السجلات الأكاديمية -> السجل الأكاديمي (Transcript).',
      'الخطوة 2: اختيار المستوى الأكاديمي (بكالوريوس) ونوع السجل (للعرض على الويب / رسمي).',
      'الخطوة 3: مراجعة المقررات المنجزة، التقديرات، الساعات المعادلة، والمعدل التراكمي.',
      'الخطوة 4: لطلب نسخة ورقية مختومة بختم الجامعة الرسمي، يتم تقديم طلب إفادة عبر مكتب خدمات التسجيل.',
      'الخطوة 5: استلام النسخة الرسمية من مقر عمادة القبول والتسجيل (مبنى A، الدور الأرضي).',
    ],
    responsibleEntityEn: 'Deanship of Admissions and Registration - Registrar Office',
    responsibleEntityAr: 'عمادة القبول والتسجيل - مكتب السجلات والشهادات',
    officialPortalUrl: 'https://sis.upm.edu.sa',
  },
  {
    id: 'contact-professors',
    category: 'COMMUNICATION',
    titleEn: 'UPM Faculty Communication Protocol, Office Hours & Professional Etiquette',
    titleAr: 'بروتوكول التواصل مع أعضاء هيئة التدريس بجامعة الأمير مقرن',
    descriptionEn:
      'University guidelines for reaching professors, scheduling appointments, and formatting professional emails to academic faculty.',
    descriptionAr:
      'إرشادات التواصل الرسمي مع الأساتذة، حجز المواعيد بالساعات المكتبية، وتنسيق رسائل البريد الإلكتروني الأكاديمي.',
    officialPolicyEn:
      'Per Prince Mugrin University (UPM) Communication Bylaws: All official communications with instructors must use the student’s verified @upm.edu.sa email address. Emails must specify the course code, section number, student full name, and university ID in the subject header.',
    officialPolicyAr:
      'يلتزم الطلاب باستخدام البريد الجامعي الرسمي (@upm.edu.sa) حصراً في كافة المراسلات. ويجب تضمين رمز المقرر، رقم الشعبة، الاسم الكامل، والرقم الجامعي في عنوان الرسالة.',
    stepsEn: [
      'Step 1: Lookup the professor’s office hours and location on their course syllabus or department directory.',
      'Step 2: Draft your email with a standard UPM academic header: [CourseCode - Sec] Subject - StudentName (ID).',
      'Step 3: Maintain respectful, clear, and professional tone explaining your academic inquiry.',
      'Step 4: Allow 24 to 48 business hours for a faculty response before escalating to department chair.',
      'Step 5: For in-person consultations, visit during posted office hours or request a booked appointment.',
    ],
    stepsAr: [
      'الخطوة 1: التحقق من الساعات المكتبية ومقر مكتب الأستاذ من توصيف المقرر أو دليل أعضاء هيئة التدريس.',
      'الخطوة 2: صياغة عنوان الرسالة وفق النموذج المعتمد: [رمز المقرر - الشعبة] موضوع الرسالة - اسم الطالب (الرقم الجامعي).',
      'الخطوة 3: الالتزام بأسلوب مهني وأكاديمي واضح ومحدد يعرض استفسارك باختصار.',
      'الخطوة 4: إتاحة مهلة 24 إلى 48 ساعة عمل لاستلام رد الأستاذ قبل مراجعة رئيس القسم.',
      'الخطوة 5: للاستشارات الحضورية، التوجه لمكتب الأستاذ خلال الساعات المكتبية المعلنة أو حجز موعد مسبق.',
    ],
    responsibleEntityEn: 'Academic Departments & Faculty Members',
    responsibleEntityAr: 'الأقسام الأكاديمية وأعضاء هيئة التدريس',
    officialPortalUrl: 'https://outlook.office.com/mail/',
  },
  {
    id: 'academic-advising',
    category: 'COMMUNICATION',
    titleEn: 'Academic Advising & Department Chair Support Channels',
    titleAr: 'قنوات الإرشاد الأكاديمي ومساندة رؤساء الأقسام',
    descriptionEn:
      'How to connect with your designated departmental academic advisor, plan career concentrations, and handle academic difficulties.',
    descriptionAr:
      'طرق التواصل مع المرشد الأكاديمي المخصص في قسمك، واختيار المسارات التخصصية، ومعالجة التعثر الأكاديمي.',
    officialPolicyEn:
      'Every enrolled UPM student is assigned a dedicated faculty advisor. Advisor clearance is mandatory for students under academic probation (CGPA < 2.00) or seeking credit overloads/underloads.',
    officialPolicyAr:
      'يخصص لكل طالب بجامعة الأمير مقرن مرشد أكاديمي من أعضاء هيئة التدريس. تتطلب موافقة المرشد إلزامياً للطلبة الحاصلين على إنذار أكاديمي أو الراغبين في استثناءات الساعات.',
    stepsEn: [
      'Step 1: Identify your designated advisor name shown on your SIS Student Profile banner.',
      'Step 2: Schedule a formal advising meeting at the mid-semester or prior to course registration.',
      'Step 3: Review completed vs remaining degree requirements against the official 8-level roadmap.',
      'Step 4: Formulate agreed course sequence to prevent chokepoints and co-op prerequisite delays.',
      'Step 5: Obtain advisor sign-off for any special petition before department chair review.',
    ],
    stepsAr: [
      'الخطوة 1: معرفة اسم مرشدك الأكاديمي الموضح في بطاقة الملف الشخصي بنظام SIS.',
      'الخطوة 2: حجز جلسة إرشادية في منتصف الفصل أو قبيل فترة التسجيل الفصلي.',
      'الخطوة 3: مراجعة الساعات المنجزة والمتبقية ومقارنتها بالخطة الشجرية للمقررات.',
      'الخطوة 4: التنسيق لتسجيل المواد المتطلبة لضمان عدم تأخر التدريب التعاوني (Co-op).',
      'الخطوة 5: اعتماد الخطة وتوصية المرشد قبل رفع أي التماس لرئيس القسم.',
    ],
    responsibleEntityEn: 'Academic Advising Unit & Department Chairs',
    responsibleEntityAr: 'وحدة الإرشاد الأكاديمي ورؤساء الأقسام',
    officialPortalUrl: 'https://sis.upm.edu.sa',
  },
  {
    id: 'academic-complaints',
    category: 'GRIEVANCES',
    titleEn: 'Academic Appeals, Grade Grievances, and Official Excuses',
    titleAr: 'التظلمات والاعتراض على الدرجات، وتقديم الأعذار الرسمية',
    descriptionEn:
      'Procedures for lodging formal grade review petitions, challenging final exam grading, and submitting validated medical excuses.',
    descriptionAr:
      'إجراءات التظلم الرسمي على درجات الاختبارات النهائية، والطعن في التصحيح، وتقديم الأعذار الطبية المعتمدة.',
    officialPolicyEn:
      'Per UPM Academic Bylaws Article 31: Final Grade Appeals must be formally submitted within two weeks of official grade publication. Valid medical or family excuses must be stamped by a recognized health facility and submitted to Student Affairs within 5 business days of absence.',
    officialPolicyAr:
      'يجب تقديم التماس إعادة تصحيح الاختبار النهائي خلال أسبوعين كحد أقصى من إعلان النتائج. وتسلم الأعذار الطبية المعتمدة لعمادة شؤون الطلاب خلال 5 أيام عمل من تاريخ التغيب لتجنب الحرمان (DN).',
    stepsEn: [
      'Step 1: Discuss grading discrepancy directly with course instructor within 48 hours.',
      'Step 2: If unresolved, submit formal Grade Appeal Form to the Department Chair stating specific calculation errors.',
      'Step 3: Department Chair appoints an independent 2-member faculty committee to re-audit exam scripts.',
      'Step 4: Committee report is endorsed by College Dean; grade change (if approved) is sent to Registrar.',
      'Step 5: For attendance absence, submit official medical excuse via Student Affairs within 5 business days.',
    ],
    stepsAr: [
      'الخطوة 1: مراجعة أستاذ المقرر مباشرة خلال 48 ساعة من إعلان النتائج لمطابقة كراسة الإجابة.',
      'الخطوة 2: في حال عدم الاقتناع، يرفع طلب تظلم رسمي لرئيس القسم مبيناً أوجه الخطأ الحسابي أو التقييمي.',
      'الخطوة 3: يشكل رئيس القسم لجنة أكاديمية محايدة من عضوين لإعادة تدقيق ورقة الإجابة ونموذج الحل.',
      'الخطوة 4: يرفع تقرير اللجنة لعميد الكلية للاعتماد، وتخاطب عمادة القبول والتسجيل لتعديل النتيجة إن وجدت زيادة.',
      'الخطوة 5: بخصوص الغياب، يقدم العذر الطبي المعتمد لعمادة شؤون الطلاب خلال 5 أيام عمل لرفع الغياب وتفادي الحرمان.',
    ],
    deadlineNoteEn: 'Grade appeals: strictly within 14 calendar days of final grade publication.',
    deadlineNoteAr: 'الاعتراض على الدرجات: خلال 14 يوماً من إعلان الدرجات النهائية.',
    responsibleEntityEn: 'College Grievance Committee & Deanship of Student Affairs',
    responsibleEntityAr: 'لجنة التظلمات بالكلية وعمادة شؤون الطلاب',
    officialPortalUrl: 'https://www.upm.edu.sa/en/student-affairs',
  },
  {
    id: 'd2l-platform',
    category: 'PLATFORMS',
    titleEn: 'UPM D2L Brightspace Learning Management System (LMS) Guide',
    titleAr: 'دليل منصة التعلم الإلكتروني D2L Brightspace بجامعة الأمير مقرن',
    descriptionEn:
      'How to access course materials, submit assignments via Dropbox, check Turnitin similarity indices, take quizzes, and track announcements on D2L.',
    descriptionAr:
      'كيفية الدخول للمقررات، تسليم الواجبات عبر صندوق الواجبات (Dropbox)، فحص نسبة الاقتباس (Turnitin)، وأداء الاختبارات.',
    officialPolicyEn:
      'D2L Brightspace (https://d2l.upm.edu.sa) is the official electronic learning portal. All assignment submissions are automatically verified through Turnitin. Students must ensure submitted files are readable (.pdf, .docx, .zip).',
    officialPolicyAr:
      'تعتبر منصة D2L Brightspace (https://d2l.upm.edu.sa) المنصة التعليمية المعتمدة بالجامعة. تخضع الواجبات للفحص الآلي للاقتباس عبر Turnitin. يلزم رفع الملفات بصيغ مقروءة معتمدة قبل موعد الإغلاق.',
    stepsEn: [
      'Step 1: Navigate to https://d2l.upm.edu.sa and log in using your university Office 365 credentials (@upm.edu.sa).',
      'Step 2: Access "My Courses" widget to view enrolled semester course shells.',
      'Step 3: Go to "Content" to download weekly lecture presentations, lab guides, and readings.',
      'Step 4: To submit coursework, navigate to "Assessments" -> "Assignments", upload file, and click Submit.',
      'Step 5: Verify confirmation email receipt and review Turnitin similarity report percentage.',
    ],
    stepsAr: [
      'الخطوة 1: الدخول على الرابط https://d2l.upm.edu.sa وتسجيل الدخول بحساب الجامعة الرسمي (@upm.edu.sa).',
      'الخطوة 2: استعراض المقررات المسجلة في واجهة "مقرراتي الدراسية" (My Courses).',
      'الخطوة 3: الانتقال إلى تبويب "المحتوى" (Content) لتحميل السلايدات وتوصيفات المقررات والأنشطة.',
      'الخطوة 4: لتسليم الواجبات، اختر "الواجبات" (Assignments)، أرفق الملف المطلوب، ثم اضغط "إرسال" (Submit).',
      'الخطوة 5: التأكد من وصول إشعار التأكيد على بريدك الإلكتروني والاطلاع على نسبة الاقتباس في Turnitin.',
    ],
    responsibleEntityEn: 'E-Learning & Educational Technology Center',
    responsibleEntityAr: 'مركز التعليم الإلكتروني وتقنيات التعليم',
    officialPortalUrl: 'https://d2l.upm.edu.sa',
  },
];

/**
 * =========================================================================
 * 2. AUTHENTIC FACULTY & ADVISOR DIRECTORY (LEVEL 3 INTEGRATION)
 * Real faculty teaching university courses at Prince Mugrin University.
 * =========================================================================
 */
export const UPM_FACULTY_DIRECTORY: UpmFacultyMember[] = [
  {
    id: 'fac-soufan',
    nameEn: 'Dr. Othman Soufan',
    nameAr: 'د. عثمان صوفان',
    department: 'AI',
    titleEn: 'Associate Professor & AI Department Academic Lead',
    titleAr: 'أستاذ مشارك والمشرف الأكاديمي لقسم الذكاء الاصطناعي',
    email: 'o.soufan@upm.edu.sa',
    officeLocation: 'Building B - Faculty Office 214',
    officeHoursEn: 'Mon & Wed: 10:00 AM - 12:00 PM',
    officeHoursAr: 'الاثنين والأربعاء: 10:00 ص - 12:00 م',
    coursesTaught: ['AI 418', 'AI 361', 'AI 499'],
  },
  {
    id: 'fac-jomaa',
    nameEn: 'Dr. Rami Mohammed Jomaa',
    nameAr: 'د. رامي محمد جمعة',
    department: 'AI',
    titleEn: 'Assistant Professor of Computing & AI',
    titleAr: 'أستاذ مساعد في الحوسبة والذكاء الاصطناعي',
    email: 'r.jomaa@upm.edu.sa',
    officeLocation: 'Building B - Faculty Office 218',
    officeHoursEn: 'Sun & Tue: 11:00 AM - 1:00 PM',
    officeHoursAr: 'الأحد والثلاثاء: 11:00 ص - 1:00 م',
    coursesTaught: ['AI 305', 'AI 418', 'CS 214'],
  },
  {
    id: 'fac-barsim',
    nameEn: 'Dr. Karim Said Barsim',
    nameAr: 'د. كريم سعيد برسيم',
    department: 'SE',
    titleEn: 'Assistant Professor of Software Engineering',
    titleAr: 'أستاذ مساعد في هندسة البرمجيات',
    email: 'k.barsim@upm.edu.sa',
    officeLocation: 'Building B - Faculty Office 220',
    officeHoursEn: 'Mon & Thu: 1:00 PM - 3:00 PM',
    officeHoursAr: 'الاثنين والخميس: 1:00 م - 3:00 م',
    coursesTaught: ['SWE 301', 'SWE 211', 'SWE 420'],
  },
  {
    id: 'fac-bukhari',
    nameEn: 'Dr. Syed Saqib Bukhari',
    nameAr: 'د. سيد ثاقب بخاري',
    department: 'AI',
    titleEn: 'Assistant Professor of Deep Learning & Vision',
    titleAr: 'أستاذ مساعد في التعلم العميق والرؤية الحاسوبية',
    email: 's.bukhari@upm.edu.sa',
    officeLocation: 'Building B - Faculty Office 222',
    officeHoursEn: 'Tue & Thu: 9:00 AM - 11:00 AM',
    officeHoursAr: 'الثلاثاء والخميس: 9:00 ص - 11:00 ص',
    coursesTaught: ['AI 361', 'AI 410', 'CS 351'],
  },
  {
    id: 'fac-alsadeq',
    nameEn: 'Eng. Feras Ghazi A Alsadeq',
    nameAr: 'م. فراس غازي الصادق',
    department: 'AI',
    titleEn: 'Lecturer & AI Laboratories Specialist',
    titleAr: 'محاضر وأخصائي معامل الذكاء الاصطناعي',
    email: 'f.alsadeq@upm.edu.sa',
    officeLocation: 'Building B - Computing Lab 104',
    officeHoursEn: 'Daily: 1:00 PM - 2:30 PM',
    officeHoursAr: 'يومياً: 1:00 م - 2:30 م',
    coursesTaught: ['AI 418', 'AI 305', 'CS 101'],
  },
  {
    id: 'fac-almiladi',
    nameEn: 'Dr. Abdurazzag Suliman Almiladi',
    nameAr: 'د. عبدالرزاق سليمان الميلادي',
    department: 'CS',
    titleEn: 'Associate Professor of Computer Science',
    titleAr: 'أستاذ مشارك في علوم الحاسب',
    email: 'a.almiladi@upm.edu.sa',
    officeLocation: 'Building B - Faculty Office 210',
    officeHoursEn: 'Sun & Wed: 12:00 PM - 2:00 PM',
    officeHoursAr: 'الأحد والأربعاء: 12:00 م - 2:00 م',
    coursesTaught: ['CS 214', 'CS 101', 'CS 322'],
  },
  {
    id: 'fac-elhayek',
    nameEn: 'Dr. Ahmad Elhayek',
    nameAr: 'د. أحمد الحايك',
    department: 'FC',
    titleEn: 'Assistant Professor of Cybersecurity & Forensics',
    titleAr: 'أستاذ مساعد في الأمن السيبراني والأدلة الرقمية',
    email: 'a.elhayek@upm.edu.sa',
    officeLocation: 'Building B - Faculty Office 216',
    officeHoursEn: 'Mon & Wed: 9:00 AM - 11:00 AM',
    officeHoursAr: 'الاثنين والأربعاء: 9:00 ص - 11:00 ص',
    coursesTaught: ['CYS 401', 'CYS 410', 'FC 301'],
  },
  {
    id: 'fac-aljuhani',
    nameEn: 'Ms. Reem Hamed Aljuhani',
    nameAr: 'أ. ريم حامد الجهني',
    department: 'CS',
    titleEn: 'Lecturer in Computing & Information Technology',
    titleAr: 'محاضر في علوم الحاسب وتقنية المعلومات',
    email: 'r.aljuhani@upm.edu.sa',
    officeLocation: 'Building C - Office 112',
    officeHoursEn: 'Sun & Tue: 10:00 AM - 12:00 PM',
    officeHoursAr: 'الأحد والثلاثاء: 10:00 ص - 12:00 م',
    coursesTaught: ['CS 101', 'PCOM 101', 'SWE 211'],
  },
  {
    id: 'fac-hassan',
    nameEn: 'Dr. Abdulrahman Hassan',
    nameAr: 'د. عبدالرحمن حسن',
    department: 'AI',
    titleEn: 'Assistant Professor of Data Science',
    titleAr: 'أستاذ مساعد في علوم البيانات والذكاء الاصطناعي',
    email: 'a.hassan@upm.edu.sa',
    officeLocation: 'Building B - Faculty Office 224',
    officeHoursEn: 'Mon & Thu: 11:00 AM - 1:00 PM',
    officeHoursAr: 'الاثنين والخميس: 11:00 ص - 1:00 م',
    coursesTaught: ['AI 305', 'STAT 201', 'AI 418'],
  },
  {
    id: 'fac-ghamdi',
    nameEn: 'Dr. Tareq Al-Ghamdi',
    nameAr: 'د. طارق الغامدي',
    department: 'MATH',
    titleEn: 'Associate Professor of Applied Mathematics',
    titleAr: 'أستاذ مشارك في الرياضيات التطبيقية',
    email: 't.ghamdi@upm.edu.sa',
    officeLocation: 'Building A - Faculty Office 305',
    officeHoursEn: 'Sun & Wed: 9:00 AM - 11:00 AM',
    officeHoursAr: 'الأحد والأربعاء: 9:00 ص - 11:00 ص',
    coursesTaught: ['MATH 101', 'MATH 102', 'MATH 201', 'MATH 303'],
  },
  {
    id: 'fac-otaibi',
    nameEn: 'Dr. Mohammed Al-Otaibi',
    nameAr: 'د. محمد العتيبي',
    department: 'PHYS',
    titleEn: 'Assistant Professor of Physics & Applied Sciences',
    titleAr: 'أستاذ مساعد في الفيزياء والعلوم التطبيقية',
    email: 'm.otaibi@upm.edu.sa',
    officeLocation: 'Building A - Faculty Office 310',
    officeHoursEn: 'Mon & Thu: 10:00 AM - 12:00 PM',
    officeHoursAr: 'الاثنين والخميس: 10:00 ص - 12:00 م',
    coursesTaught: ['PHYS 101', 'PHYS 102'],
  },
];

/**
 * =========================================================================
 * 3. OFFICIAL UNIVERSITY SYSTEM ENDPOINTS (LEVEL 3 INTEGRATION)
 * =========================================================================
 */
export const UPM_SYSTEM_ENDPOINTS: UniversitySystemEndpoint[] = [
  {
    id: 'upm-sis-banner',
    nameEn: 'UPM SIS Portal (Banner)',
    nameAr: 'نظام بانر الأكاديمي (UPM SIS)',
    descriptionEn: 'Official student information portal for course registration, schedule builder, grades, and transcripts.',
    descriptionAr: 'البوابة الأكاديمية الرسمية لتسجيل المقررات، إدارة الجدول، واستعراض الدرجات والسجل الأكاديمي.',
    url: 'https://sis.upm.edu.sa',
    serviceCategory: 'SIS',
    authType: 'BANNER_SSO',
    integrationStatus: 'ACTIVE_EMBEDDED',
  },
  {
    id: 'upm-d2l-lms',
    nameEn: 'UPM D2L Brightspace LMS',
    nameAr: 'منصة التعليم الإلكتروني (D2L)',
    descriptionEn: 'Access weekly lecture slide decks, syllabus documents, Dropbox assignment submissions, and quizzes.',
    descriptionAr: 'الوصول إلى السلايدات الأسبوعية، توصيفات المقررات، تسليم الواجبات، والاختبارات الفصلية.',
    url: 'https://d2l.upm.edu.sa',
    serviceCategory: 'LMS',
    authType: 'SSO_OFFICE365',
    integrationStatus: 'DIRECT_SSO_PORTAL',
  },
  {
    id: 'upm-student-email',
    nameEn: 'UPM Student Webmail (Outlook 365)',
    nameAr: 'البريد الجامعي للطلاب (Outlook 365)',
    descriptionEn: 'Official student email (@upm.edu.sa) for receiving official announcements and communicating with professors.',
    descriptionAr: 'البريد الإلكتروني الرسمي للتواصل مع أعضاء هيئة التدريس واستقبال التعاميم والإعلانات الجامعية.',
    url: 'https://outlook.office.com/mail/',
    serviceCategory: 'EMAIL',
    authType: 'SSO_OFFICE365',
    integrationStatus: 'DIRECT_SSO_PORTAL',
  },
  {
    id: 'upm-registrar-portal',
    nameEn: 'Deanship of Admissions & Registration',
    nameAr: 'عمادة القبول والتسجيل',
    descriptionEn: 'Official academic calendar, graduation clearance, official stamped transcripts, and academic regulations.',
    descriptionAr: 'التقويم الأكاديمي المعتمد، إخلاء طرف الخريجين، السجلات الأكاديمية المختومة، ولوائح الدراسة.',
    url: 'https://www.upm.edu.sa/en/admissions-registration',
    serviceCategory: 'REGISTRAR',
    authType: 'PUBLIC',
    integrationStatus: 'DIRECT_SSO_PORTAL',
  },
  {
    id: 'upm-student-affairs',
    nameEn: 'Deanship of Student Affairs',
    nameAr: 'عمادة شؤون الطلاب',
    descriptionEn: 'Student grievance submissions, certified absence excuse validation, clubs, and student welfare.',
    descriptionAr: 'تقديم التظلمات، اعتماد الأعذار الطبية والرسمية، الأنشطة والأندية الطلابية، والخدمات المساندة.',
    url: 'https://www.upm.edu.sa/en/student-affairs',
    serviceCategory: 'STUDENT_AFFAIRS',
    authType: 'PUBLIC',
    integrationStatus: 'DIRECT_SSO_PORTAL',
  },
];
