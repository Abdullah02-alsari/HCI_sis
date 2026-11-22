import type {
  UpmProcedureGuide,
  UpmFacultyMember,
  UniversitySystemEndpoint,
  UpmCampusLocation,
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
    officeLocation: 'UNVERIFIED',
    officeHoursEn: 'Consult course syllabus on D2L or contact instructor via university email',
    officeHoursAr: 'يرجى مراجعة توصيف المقرر عبر D2L أو التواصل مع عضو هيئة التدريس عبر البريد الجامعي',
    coursesTaught: ['AI 418', 'AI 361', 'AI 499'],
    isIdentityVerified: true,
    isOfficeVerified: false,
  },
  {
    id: 'fac-jomaa',
    nameEn: 'Dr. Rami Mohammed Jomaa',
    nameAr: 'د. رامي محمد جمعة',
    department: 'AI',
    titleEn: 'Assistant Professor of Computing & AI',
    titleAr: 'أستاذ مساعد في الحوسبة والذكاء الاصطناعي',
    email: 'r.jomaa@upm.edu.sa',
    officeLocation: 'UNVERIFIED',
    officeHoursEn: 'Consult course syllabus on D2L or contact instructor via university email',
    officeHoursAr: 'يرجى مراجعة توصيف المقرر عبر D2L أو التواصل مع عضو هيئة التدريس عبر البريد الجامعي',
    coursesTaught: ['AI 305', 'AI 418', 'CS 214'],
    isIdentityVerified: true,
    isOfficeVerified: false,
  },
  {
    id: 'fac-barsim',
    nameEn: 'Dr. Karim Said Barsim',
    nameAr: 'د. كريم سعيد برسيم',
    department: 'SE',
    titleEn: 'Assistant Professor of Software Engineering',
    titleAr: 'أستاذ مساعد في هندسة البرمجيات',
    email: 'k.barsim@upm.edu.sa',
    officeLocation: 'UNVERIFIED',
    officeHoursEn: 'Consult course syllabus on D2L or contact instructor via university email',
    officeHoursAr: 'يرجى مراجعة توصيف المقرر عبر D2L أو التواصل مع عضو هيئة التدريس عبر البريد الجامعي',
    coursesTaught: ['SWE 301', 'SWE 211', 'SWE 420', 'AI 361'],
    isIdentityVerified: true,
    isOfficeVerified: false,
  },
  {
    id: 'fac-bukhari',
    nameEn: 'Dr. Syed Saqib Bukhari',
    nameAr: 'د. سيد ثاقب بخاري',
    department: 'AI',
    titleEn: 'Assistant Professor of Deep Learning & Vision',
    titleAr: 'أستاذ مساعد في التعلم العميق والرؤية الحاسوبية',
    email: 's.bukhari@upm.edu.sa',
    officeLocation: 'UNVERIFIED',
    officeHoursEn: 'Consult course syllabus on D2L or contact instructor via university email',
    officeHoursAr: 'يرجى مراجعة توصيف المقرر عبر D2L أو التواصل مع عضو هيئة التدريس عبر البريد الجامعي',
    coursesTaught: ['AI 361', 'AI 410', 'CS 351', 'AI 312'],
    isIdentityVerified: true,
    isOfficeVerified: false,
  },
  {
    id: 'fac-alsadeq',
    nameEn: 'Eng. Feras Ghazi A Alsadeq',
    nameAr: 'م. فراس غازي الصادق',
    department: 'AI',
    titleEn: 'Lecturer & AI Laboratories Specialist',
    titleAr: 'محاضر وأخصائي معامل الذكاء الاصطناعي',
    email: 'f.alsadeq@upm.edu.sa',
    officeLocation: 'UNVERIFIED',
    officeHoursEn: 'Consult course syllabus on D2L or contact instructor via university email',
    officeHoursAr: 'يرجى مراجعة توصيف المقرر عبر D2L أو التواصل مع عضو هيئة التدريس عبر البريد الجامعي',
    coursesTaught: ['AI 418', 'AI 305', 'CS 101', 'AI 361', 'AI 438'],
    isIdentityVerified: true,
    isOfficeVerified: false,
  },
  {
    id: 'fac-almiladi',
    nameEn: 'Dr. Abdurazzag Suliman Almiladi',
    nameAr: 'د. عبدالرزاق سليمان الميلادي',
    department: 'CS',
    titleEn: 'Associate Professor of Computer Science',
    titleAr: 'أستاذ مشارك في علوم الحاسب',
    email: 'a.almiladi@upm.edu.sa',
    officeLocation: 'UNVERIFIED',
    officeHoursEn: 'Consult course syllabus on D2L or contact instructor via university email',
    officeHoursAr: 'يرجى مراجعة توصيف المقرر عبر D2L أو التواصل مع عضو هيئة التدريس عبر البريد الجامعي',
    coursesTaught: ['CS 214', 'CS 101', 'CS 322', 'AI 381', 'SE 262'],
    isIdentityVerified: true,
    isOfficeVerified: false,
  },
  {
    id: 'fac-elhayek',
    nameEn: 'Dr. Ahmad Elhayek',
    nameAr: 'د. أحمد الحايك',
    department: 'FC',
    titleEn: 'Assistant Professor of Cybersecurity & Forensics',
    titleAr: 'أستاذ مساعد في الأمن السيبراني والأدلة الرقمية',
    email: 'a.elhayek@upm.edu.sa',
    officeLocation: 'UNVERIFIED',
    officeHoursEn: 'Consult course syllabus on D2L or contact instructor via university email',
    officeHoursAr: 'يرجى مراجعة توصيف المقرر عبر D2L أو التواصل مع عضو هيئة التدريس عبر البريد الجامعي',
    coursesTaught: ['CYS 401', 'CYS 410', 'FC 301', 'AI 495'],
    isIdentityVerified: true,
    isOfficeVerified: false,
  },
  {
    id: 'fac-aljuhani',
    nameEn: 'Ms. Reem Hamed Aljuhani',
    nameAr: 'أ. ريم حامد الجهني',
    department: 'CS',
    titleEn: 'Lecturer in Computing & Information Technology',
    titleAr: 'محاضر في علوم الحاسب وتقنية المعلومات',
    email: 'r.aljuhani@upm.edu.sa',
    officeLocation: 'UNVERIFIED',
    officeHoursEn: 'Consult course syllabus on D2L or contact instructor via university email',
    officeHoursAr: 'يرجى مراجعة توصيف المقرر عبر D2L أو التواصل مع عضو هيئة التدريس عبر البريد الجامعي',
    coursesTaught: ['CS 101', 'PCOM 101', 'SWE 211', 'AI 493'],
    isIdentityVerified: true,
    isOfficeVerified: false,
  },
  {
    id: 'fac-hassan',
    nameEn: 'Dr. Abdulrahman Hassan',
    nameAr: 'د. عبدالرحمن حسن',
    department: 'AI',
    titleEn: 'Assistant Professor of Data Science',
    titleAr: 'أستاذ مساعد في علوم البيانات والذكاء الاصطناعي',
    email: 'a.hassan@upm.edu.sa',
    officeLocation: 'UNVERIFIED',
    officeHoursEn: 'Consult course syllabus on D2L or contact instructor via university email',
    officeHoursAr: 'يرجى مراجعة توصيف المقرر عبر D2L أو التواصل مع عضو هيئة التدريس عبر البريد الجامعي',
    coursesTaught: ['AI 305', 'STAT 201', 'AI 418'],
    isIdentityVerified: true,
    isOfficeVerified: false,
  },
  {
    id: 'fac-ghamdi',
    nameEn: 'Dr. Tareq Al-Ghamdi',
    nameAr: 'د. طارق الغامدي',
    department: 'MATH',
    titleEn: 'Associate Professor of Applied Mathematics',
    titleAr: 'أستاذ مشارك في الرياضيات التطبيقية',
    email: 't.ghamdi@upm.edu.sa',
    officeLocation: 'UNVERIFIED',
    officeHoursEn: 'Consult course syllabus on D2L or contact instructor via university email',
    officeHoursAr: 'يرجى مراجعة توصيف المقرر عبر D2L أو التواصل مع عضو هيئة التدريس عبر البريد الجامعي',
    coursesTaught: ['MATH 101', 'MATH 102', 'MATH 201', 'MATH 303'],
    isIdentityVerified: true,
    isOfficeVerified: false,
  },
  {
    id: 'fac-otaibi',
    nameEn: 'Dr. Mohammed Al-Otaibi',
    nameAr: 'د. محمد العتيبي',
    department: 'PHYS',
    titleEn: 'Assistant Professor of Physics & Applied Sciences',
    titleAr: 'أستاذ مساعد في الفيزياء والعلوم التطبيقية',
    email: 'm.otaibi@upm.edu.sa',
    officeLocation: 'UNVERIFIED',
    officeHoursEn: 'Consult course syllabus on D2L or contact instructor via university email',
    officeHoursAr: 'يرجى مراجعة توصيف المقرر عبر D2L أو التواصل مع عضو هيئة التدريس عبر البريد الجامعي',
    coursesTaught: ['PHYS 101', 'PHYS 102'],
    isIdentityVerified: true,
    isOfficeVerified: false,
  },
];

/**
 * Verified University Campus Facilities, Deanships, and Administrative Offices
 */
export const UPM_CAMPUS_LOCATIONS: UpmCampusLocation[] = [
  {
    id: 'loc-admissions-registrar',
    nameEn: 'Deanship of Admissions & Registration (Registrar Office)',
    nameAr: 'عمادة القبول والتسجيل (مكتب التسجيل والوثائق)',
    building: 'Building A',
    floor: 'Ground Floor',
    roomNumber: 'G-102',
    descriptionEn: 'Official admission services, course add/drop verification, transcript stamping, and student files.',
    descriptionAr: 'خدمات القبول والتسجيل، استلام السجلات الأكاديمية الرسمية وتصديق الشهادات والإفادات.',
    category: 'DEANSHIP',
    hoursEn: 'Sun - Thu: 8:00 AM - 3:00 PM',
    hoursAr: 'الأحد - الخميس: 8:00 ص - 3:00 م',
  },
  {
    id: 'loc-student-affairs',
    nameEn: 'Deanship of Student Affairs',
    nameAr: 'عمادة شؤون الطلاب',
    building: 'Building A',
    floor: 'Ground Floor',
    roomNumber: 'G-108',
    descriptionEn: 'Student activities, validated medical excuses, absence appeals, and student clubs.',
    descriptionAr: 'أنشطة الطلاب، اعتماد الأعذار الطبية، لجان التظلم، والأندية الطلابية.',
    category: 'DEANSHIP',
    hoursEn: 'Sun - Thu: 8:00 AM - 3:00 PM',
    hoursAr: 'الأحد - الخميس: 8:00 ص - 3:00 م',
  },
  {
    id: 'loc-engineering-computing-deanship',
    nameEn: 'College of Engineering & Computing Deanship',
    nameAr: 'عمادة كلية الهندسة وعلوم الحاسب',
    building: 'Building B',
    floor: 'First Floor',
    roomNumber: 'B-101',
    descriptionEn: 'Dean office for computing and engineering degree programs, academic petitions, and graduation clearance.',
    descriptionAr: 'مكتب عميد كلية الهندسة والحاسب، التماسات التخرج ومراجعة الخطط المعتمدة.',
    category: 'DEANSHIP',
    hoursEn: 'Sun - Thu: 8:30 AM - 2:30 PM',
    hoursAr: 'الأحد - الخميس: 8:30 ص - 2:30 م',
  },
  {
    id: 'loc-ai-dept',
    nameEn: 'Department of Artificial Intelligence',
    nameAr: 'قسم الذكاء الاصطناعي',
    building: 'Building B',
    floor: 'Second Floor',
    roomNumber: '214',
    descriptionEn: 'Academic Lead Dr. Othman Soufan, faculty advisors, AI degree plan guidance, and override review.',
    descriptionAr: 'المشرف الأكاديمي د. عثمان صوفان، الإرشاد الأكاديمي لمقررات الذكاء الاصطناعي، ومراجعة التماسات السعة.',
    category: 'DEPARTMENT',
    hoursEn: 'Sun - Thu: 9:00 AM - 2:00 PM',
    hoursAr: 'الأحد - الخميس: 9:00 ص - 2:00 م',
  },
  {
    id: 'loc-se-dept',
    nameEn: 'Department of Software Engineering',
    nameAr: 'قسم هندسة البرمجيات',
    building: 'Building B',
    floor: 'Second Floor',
    roomNumber: '220',
    descriptionEn: 'Department Lead Dr. Karim Said Barsim, software engineering curriculum advising, and senior design projects.',
    descriptionAr: 'رئيس القسم د. كريم سعيد برسيم، إرشاد خطة هندسة البرمجيات ومشاريع التخرج.',
    category: 'DEPARTMENT',
    hoursEn: 'Sun - Thu: 9:00 AM - 2:00 PM',
    hoursAr: 'الأحد - الخميس: 9:00 ص - 2:00 م',
  },
  {
    id: 'loc-cs-dept',
    nameEn: 'Department of Computer Science',
    nameAr: 'قسم علوم الحاسب',
    building: 'Building B',
    floor: 'Second Floor',
    roomNumber: '210',
    descriptionEn: 'Associate Professor Dr. Abdurazzag Almiladi, CS foundation advising, and lab coordination.',
    descriptionAr: 'د. عبدالرزاق الميلادي، إرشاد مقررات علوم الحاسب والتنسيق المخبري.',
    category: 'DEPARTMENT',
    hoursEn: 'Sun - Thu: 9:00 AM - 2:00 PM',
    hoursAr: 'الأحد - الخميس: 9:00 ص - 2:00 م',
  },
  {
    id: 'loc-fc-dept',
    nameEn: 'Department of Forensic Computing & Cyber Security',
    nameAr: 'قسم الأمن السيبراني والأدلة الجنائية الرقمية',
    building: 'Building B',
    floor: 'Second Floor',
    roomNumber: '216',
    descriptionEn: 'Dr. Ahmad Elhayek, cybersecurity labs, and digital forensics curriculum advising.',
    descriptionAr: 'د. أحمد الحايك، معامل الأمن السيبراني والأدلة الرقمية.',
    category: 'DEPARTMENT',
    hoursEn: 'Sun - Thu: 9:00 AM - 2:00 PM',
    hoursAr: 'الأحد - الخميس: 9:00 ص - 2:00 م',
  },
  {
    id: 'loc-math-phys-dept',
    nameEn: 'Department of Mathematics & Natural Sciences',
    nameAr: 'قسم الرياضيات والعلوم الطبيعية',
    building: 'Building A',
    floor: 'Third Floor',
    roomNumber: '305 / 310',
    descriptionEn: 'Dr. Tareq Al-Ghamdi (Math) & Dr. Mohammed Al-Otaibi (Physics), foundational science curriculum.',
    descriptionAr: 'د. طارق الغامدي (رياضيات) ود. محمد العتيبي (فيزياء)، مقررات العلوم الأساسية.',
    category: 'DEPARTMENT',
    hoursEn: 'Sun - Thu: 9:00 AM - 1:00 PM',
    hoursAr: 'الأحد - الخميس: 9:00 ص - 1:00 م',
  },
  {
    id: 'loc-female-campus',
    nameEn: 'Female Campus Administration & Computing Section',
    nameAr: 'إدارة شطر الطالبات وأقسام الحوسبة',
    building: 'Building C',
    floor: 'Ground & First Floor',
    roomNumber: 'C-112',
    descriptionEn: 'Female faculty offices, Ms. Reem Aljuhani office, student affairs for female campus, and labs.',
    descriptionAr: 'مكاتب عضوات هيئة التدريس، مكتب أ. ريم الجهني (مكتب 112)، ومعامل شطر الطالبات.',
    category: 'DEPARTMENT',
    hoursEn: 'Sun - Thu: 8:00 AM - 3:00 PM',
    hoursAr: 'الأحد - الخميس: 8:00 ص - 3:00 م',
  },
  {
    id: 'loc-library',
    nameEn: 'Central University Library & Learning Commons',
    nameAr: 'المكتبة الجامعية المركزية وقاعات الاستذكار',
    building: 'Building A',
    floor: 'Second Floor',
    descriptionEn: 'Digital academic journals, study carrels, printing stations, and textbook reference reserve.',
    descriptionAr: 'المراجع الأكاديمية، قاعات المذاكرة الفردية والجماعية، وخدمات الطباعة الطلابية.',
    category: 'FACILITY',
    hoursEn: 'Daily: 8:00 AM - 8:00 PM',
    hoursAr: 'يومياً: 8:00 ص - 8:00 م',
  },
  {
    id: 'loc-medical-clinic',
    nameEn: 'UPM Student Medical Health Center',
    nameAr: 'المركز الصحي والعيادة الطبية الجامعية',
    building: 'Building A',
    floor: 'Ground Floor',
    roomNumber: 'G-115',
    descriptionEn: 'First aid, primary medical assessment, and validation of student medical excuses.',
    descriptionAr: 'الإسعافات الأولية، الرعاية الطبية الأولية، وتصديق الإجازات المرضية.',
    category: 'FACILITY',
    hoursEn: 'Sun - Thu: 8:00 AM - 4:00 PM',
    hoursAr: 'الأحد - الخميس: 8:00 ص - 4:00 م',
  },
  {
    id: 'loc-computing-labs',
    nameEn: 'AI & Advanced Computing Laboratories',
    nameAr: 'معامل الذكاء الاصطناعي والحوسبة المتقدمة',
    building: 'Building B',
    floor: 'Ground Floor',
    roomNumber: 'Lab 104 & Lab 106',
    descriptionEn: 'Eng. Feras Alsadeq lab supervision, deep learning GPU workstations, and robotics benches.',
    descriptionAr: 'إشراف م. فراس الصادق، محطات معالجة التعلم العميق GPU ومعامل الروبوتات.',
    category: 'LAB',
    hoursEn: 'Daily: 8:00 AM - 5:00 PM',
    hoursAr: 'يومياً: 8:00 ص - 5:00 م',
  },
];

/**
 * Comprehensive UPM Faculty and Catalog Instructors Registry
 * Contains both verified faculty with confirmed office rooms and catalog instructors with unverified offices.
 */
export const UNVERIFIED_INSTRUCTORS: UpmFacultyMember[] = [
  {
    "id": "inst-layan-abdulhalim-m-alghazi",
    "nameEn": "Layan Abdulhalim M Alghazi",
    "nameAr": "أ. ليان عبدالحليم الغازي",
    "department": "AI",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "layan-abdulhalim-m-alghazi@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "AI 312"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-abdullah-abdulrahman",
    "nameEn": "Abdullah Abdulrahman",
    "nameAr": "أ. عبدالله عبدالرحمن",
    "department": "AI",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "abdullah-abdulrahman@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "AI 438"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-arch-hisham-al-khatib",
    "nameEn": "Arch Hisham Al-Khatib",
    "nameAr": "م. هشام الخطيب",
    "department": "ARE",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "arch-hisham-al-khatib@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "ARE 201"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-nabil-al-zahrani",
    "nameEn": "Dr Nabil Al-Zahrani",
    "nameAr": "د. نبيل الزهراني",
    "department": "ARE",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-nabil-al-zahrani@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "ARE 211",
      "ARE 320"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-tariq-al-najjar",
    "nameEn": "Dr Tariq Al-Najjar",
    "nameAr": "د. طارق النجار",
    "department": "CE",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-tariq-al-najjar@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "CE 201",
      "CE 311"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-eng-youssef-al-harbi",
    "nameEn": "Eng Youssef Al-Harbi",
    "nameAr": "م. يوسف الحربي",
    "department": "CE",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "eng-youssef-al-harbi@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "CE 201",
      "CE 203"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-hamad-al-amri",
    "nameEn": "Dr Hamad Al-Amri",
    "nameAr": "د. حمد العمري",
    "department": "CE",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-hamad-al-amri@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "CE 203"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-mansoor-al-qurashi",
    "nameEn": "Dr Mansoor Al-Qurashi",
    "nameAr": "د. منصور القرشي",
    "department": "CHEM",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-mansoor-al-qurashi@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "CHEM 101"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-eng-abdullah-bakr",
    "nameEn": "Eng Abdullah Bakr",
    "nameAr": "م. عبدالله بكر",
    "department": "CHEM",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "eng-abdullah-bakr@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "CHEM 101"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-ali-hasan-hasan",
    "nameEn": "Ali Hasan Hasan",
    "nameAr": "أ. علي حسن حسن",
    "department": "CS",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "ali-hasan-hasan@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "CS 111",
      "CS 112"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-albara-khalifa",
    "nameEn": "AlBara Khalifa",
    "nameAr": "أ. البراء خليفة",
    "department": "CS",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "albara-khalifa@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "CS 112",
      "CS 221"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-yousef-alghamdi",
    "nameEn": "Yousef Alghamdi",
    "nameAr": "أ. يوسف الغامدي",
    "department": "CS",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "yousef-alghamdi@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "CS 113",
      "CS 117",
      "CS 217"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-ali-makky-a-ibrahim",
    "nameEn": "Ali Makky A Ibrahim",
    "nameAr": "أ. علي مكي إبراهيم",
    "department": "CS",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "ali-makky-a-ibrahim@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "CS 113",
      "CS 351"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-osama-mohammed",
    "nameEn": "Osama Mohammed",
    "nameAr": "أ. أسامة محمد",
    "department": "CS",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "osama-mohammed@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "CS 141",
      "CS 201",
      "CS 351"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-masud-hasan",
    "nameEn": "Masud Hasan",
    "nameAr": "د. مسعود حسن",
    "department": "CS",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "masud-hasan@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "CS 211"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-mohammed-alturi",
    "nameEn": "Mohammed Alturi",
    "nameAr": "أ. محمد التوري",
    "department": "CS",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "mohammed-alturi@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "CS 217",
      "CS 232"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-mr-mohammed-al-qadhi",
    "nameEn": "Mr Mohammed Al-Qadhi",
    "nameAr": "أ. محمد القاضي",
    "department": "CS",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "mr-mohammed-al-qadhi@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "CS 221",
      "CS 232"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-ashraf-hafez-badawi",
    "nameEn": "Ashraf Hafez Badawi",
    "nameAr": "أ. أشرف حافظ بدوي",
    "department": "CS",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "ashraf-hafez-badawi@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "CS 224"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-ali-ahmed",
    "nameEn": "Ali Ahmed",
    "nameAr": "أ. علي أحمد",
    "department": "CS",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "ali-ahmed@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "CS 317",
      "SE 495"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-khaled-boukesra",
    "nameEn": "Khaled Boukesra",
    "nameAr": "د. خالد بوكسرة",
    "department": "CS",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "khaled-boukesra@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "CS 351",
      "SE 262",
      "SE 464",
      "SE 473"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-mohamed-mostafa-zayed",
    "nameEn": "Mohamed Mostafa Zayed",
    "nameAr": "أ. Mohamed Mostafa Zayed",
    "department": "CS",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "mohamed-mostafa-zayed@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "CS 487"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-walid-al-husseini",
    "nameEn": "Dr Walid Al-Husseini",
    "nameAr": "د. وليد الحسيني",
    "department": "EE",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-walid-al-husseini@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "EE 201"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-eng-khalid-al-amri",
    "nameEn": "Eng Khalid Al-Amri",
    "nameAr": "م. خالد العمري",
    "department": "EE",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "eng-khalid-al-amri@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "EE 201"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-mounir-bouziane",
    "nameEn": "Dr Mounir Bouziane",
    "nameAr": "د. منير بوزيان",
    "department": "EE",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-mounir-bouziane@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "EE 203"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-eng-tariq-al-zahrani",
    "nameEn": "Eng Tariq Al-Zahrani",
    "nameAr": "م. طارق الزهراني",
    "department": "EE",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "eng-tariq-al-zahrani@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "EE 203",
      "EE 350"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-hicham-chaoui",
    "nameEn": "Dr Hicham Chaoui",
    "nameAr": "د. هشام شاوي",
    "department": "EE",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-hicham-chaoui@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "EE 311"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-ahmed-al-qurashi",
    "nameEn": "Dr Ahmed Al-Qurashi",
    "nameAr": "د. أحمد القرشي",
    "department": "EE",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-ahmed-al-qurashi@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "EE 350"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-abdulkarim-abdullah-a-amin",
    "nameEn": "Abdulkarim Abdullah A Amin",
    "nameAr": "أ. Abdulkarim Abdullah A Amin",
    "department": "FC",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "abdulkarim-abdullah-a-amin@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "FC 112",
      "FC 313",
      "FC 407",
      "FC 472"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-mr-syed-sadiq",
    "nameEn": "Mr Syed Sadiq",
    "nameAr": "أ. Mr Syed Sadiq",
    "department": "FC",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "mr-syed-sadiq@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "FC 254",
      "FC 305",
      "FC 353",
      "FC 491"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-muhammed-noumaan-shah",
    "nameEn": "Muhammed Noumaan Shah",
    "nameAr": "د. محمد نعمان شاه",
    "department": "FC",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "muhammed-noumaan-shah@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "FC 254",
      "FC 282",
      "FC 353",
      "FC 382"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-ahmed-riza-cheema",
    "nameEn": "Ahmed Riza Cheema",
    "nameAr": "د. أحمد رضا شيما",
    "department": "FC",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "ahmed-riza-cheema@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "FC 281",
      "FC 381",
      "FC 462",
      "FC 491"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-mohammed-omar-basuliman",
    "nameEn": "Mohammed Omar Basuliman",
    "nameAr": "أ. محمد عمر باسليمان",
    "department": "FC",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "mohammed-omar-basuliman@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "FC 281",
      "FC 305",
      "FC 381"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-naveed-ahmed-faiz-muhammad",
    "nameEn": "Naveed Ahmed Faiz Muhammad",
    "nameAr": "د. نويد أحمد فايز",
    "department": "FC",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "naveed-ahmed-faiz-muhammad@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "FC 282",
      "FC 382",
      "FC 492"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-mohammed-alshaboti",
    "nameEn": "Mohammed Alshaboti",
    "nameAr": "أ. محمد الشبوطي",
    "department": "FC",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "mohammed-alshaboti@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "FC 304",
      "FC 311",
      "FC 312",
      "FC 403",
      "FC 491"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-jehad-emad-a-abutowimah",
    "nameEn": "Jehad Emad A Abutowimah",
    "nameAr": "أ. Jehad Emad A Abutowimah",
    "department": "FC",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "jehad-emad-a-abutowimah@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "FC 304",
      "FC 383",
      "FC 403"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-hammad-anjum-zubairi-zubairi",
    "nameEn": "Hammad Anjum Zubairi Zubairi",
    "nameAr": "د. حماد أنجم زبيري",
    "department": "FC",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "hammad-anjum-zubairi-zubairi@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "FC 311",
      "FC 312",
      "FC 331",
      "FC 332",
      "FC 376"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-umara-noor",
    "nameEn": "Umara Noor",
    "nameAr": "أ. Umara Noor",
    "department": "FC",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "umara-noor@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "FC 315",
      "FC 372"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-mr-ahmed-syed-kamran",
    "nameEn": "Mr Ahmed Syed Kamran",
    "nameAr": "أ. Mr Ahmed Syed Kamran",
    "department": "FC",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "mr-ahmed-syed-kamran@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "FC 322",
      "FC 331",
      "FC 332",
      "FC 421"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-adel-ali-ahmed-abdullah",
    "nameEn": "Adel Ali Ahmed Abdullah",
    "nameAr": "أ. Adel Ali Ahmed Abdullah",
    "department": "FC",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "adel-ali-ahmed-abdullah@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "FC 376",
      "FC 383",
      "FC 411"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-mohamed-abdur-rahman",
    "nameEn": "Dr Mohamed Abdur Rahman",
    "nameAr": "د. محمد عبدالرحمن",
    "department": "FC",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-mohamed-abdur-rahman@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "FC 491"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-sami-al-mansoor",
    "nameEn": "Dr Sami Al-Mansoor",
    "nameAr": "د. سامي المنصور",
    "department": "GE",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-sami-al-mansoor@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "GE 105",
      "GE 201"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-eng-majed-al-subaie",
    "nameEn": "Eng Majed Al-Subaie",
    "nameAr": "م. ماجد السبيعي",
    "department": "GE",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "eng-majed-al-subaie@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "GE 105",
      "PHYS 101",
      "PHYS 102"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-mona-al-shehri",
    "nameEn": "Dr Mona Al-Shehri",
    "nameAr": "د. منى الشهري",
    "department": "GED",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-mona-al-shehri@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "GED 101"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-faisal-al-otaibi",
    "nameEn": "Dr Faisal Al-Otaibi",
    "nameAr": "د. فيصل العتيبي",
    "department": "GED",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-faisal-al-otaibi@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "GED 202"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-abdullah-al-ghamdi",
    "nameEn": "Dr Abdullah Al-Ghamdi",
    "nameAr": "د. عبدالله الغامدي",
    "department": "HAL",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-abdullah-al-ghamdi@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "HAL 101"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-jonathan-wright",
    "nameEn": "Dr Jonathan Wright",
    "nameAr": "د. جوناثان رايت",
    "department": "HAL",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-jonathan-wright@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "HAL 102"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-tarek-mansour",
    "nameEn": "Dr Tarek Mansour",
    "nameAr": "د. طارق منصور",
    "department": "IS",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-tarek-mansour@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "IS 201"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-samer-al-ghamdi",
    "nameEn": "Dr Samer Al-Ghamdi",
    "nameAr": "د. سامر الغامدي",
    "department": "IS",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-samer-al-ghamdi@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "IS 320"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-eng-anas-bakr",
    "nameEn": "Eng Anas Bakr",
    "nameAr": "م. أنس بكر",
    "department": "IS",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "eng-anas-bakr@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "IS 320"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-reem-al-harbi",
    "nameEn": "Dr Reem Al-Harbi",
    "nameAr": "د. ريم الحربي",
    "department": "IS",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-reem-al-harbi@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "IS 340"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-yasser-fawzi",
    "nameEn": "Dr Yasser Fawzi",
    "nameAr": "د. ياسر فوزي",
    "department": "IS",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-yasser-fawzi@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "IS 415"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-abdulrahman-al-matrafi",
    "nameEn": "Dr Abdulrahman Al-Matrafi",
    "nameAr": "د. عبدالرحمن المطرفي",
    "department": "ISLM",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-abdulrahman-al-matrafi@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "ISLM 101"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-saleh-al-tuwaijri",
    "nameEn": "Dr Saleh Al-Tuwaijri",
    "nameAr": "د. صالح التويجري",
    "department": "ISLM",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-saleh-al-tuwaijri@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "ISLM 201"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-abdulelah-mohammed-qadiri",
    "nameEn": "Abdulelah Mohammed Qadiri",
    "nameAr": "أ. عبدالإله القادري",
    "department": "MATH",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "abdulelah-mohammed-qadiri@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "MATH 101"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-faez-alqarni",
    "nameEn": "Dr Faez Alqarni",
    "nameAr": "د. فايز القرني",
    "department": "MATH",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-faez-alqarni@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "MATH 101"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-mohammed-albaraddouni",
    "nameEn": "Mohammed Albaraddouni",
    "nameAr": "أ. محمد البردوني",
    "department": "MATH",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "mohammed-albaraddouni@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "MATH 101",
      "MATH 102",
      "MATH 111"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-ahmed-saeed-m-al-fares",
    "nameEn": "Ahmed Saeed M Al Fares",
    "nameAr": "أ. أحمد سعيد الفارس",
    "department": "MATH",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "ahmed-saeed-m-al-fares@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "MATH 102",
      "MATH 201",
      "MATH 204"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-lakhdar-ragoub",
    "nameEn": "Lakhdar Ragoub",
    "nameAr": "د. لخضر رقوب",
    "department": "MATH",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "lakhdar-ragoub@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "MATH 102",
      "MATH 201"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-djamila-seba",
    "nameEn": "Djamila Seba",
    "nameAr": "د. جميلة سبع",
    "department": "MATH",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "djamila-seba@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "MATH 301"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-ibrahim-alsubhi",
    "nameEn": "Ibrahim Alsubhi",
    "nameAr": "أ. إبراهيم الصبحي",
    "department": "MATH",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "ibrahim-alsubhi@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "MATH 303"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-farhan-al-matrafi",
    "nameEn": "Dr Farhan Al-Matrafi",
    "nameAr": "د. فرحان المطرفي",
    "department": "ME",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-farhan-al-matrafi@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "ME 201"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-eng-omar-al-jabri",
    "nameEn": "Eng Omar Al-Jabri",
    "nameAr": "م. عمر الجابري",
    "department": "ME",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "eng-omar-al-jabri@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "ME 201"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-basem-al-najjar",
    "nameEn": "Dr Basem Al-Najjar",
    "nameAr": "د. باسم النجار",
    "department": "ME",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-basem-al-najjar@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "ME 203"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-ziad-haddad",
    "nameEn": "Dr Ziad Haddad",
    "nameAr": "د. زياد حداد",
    "department": "ME",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-ziad-haddad@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "ME 210"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-eng-salem-ba-wazir",
    "nameEn": "Eng Salem Ba-Wazir",
    "nameAr": "م. سالم باوزير",
    "department": "ME",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "eng-salem-ba-wazir@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "ME 210",
      "ME 305"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-hassan-al-garni",
    "nameEn": "Dr Hassan Al-Garni",
    "nameAr": "د. حسن القرني",
    "department": "ME",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-hassan-al-garni@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "ME 305"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-eng-rania-al-harbi",
    "nameEn": "Eng Rania Al-Harbi",
    "nameAr": "م. رانيا الحربي",
    "department": "PCOM",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "eng-rania-al-harbi@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "PCOM 101"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-eng-hani-al-amri",
    "nameEn": "Eng Hani Al-Amri",
    "nameAr": "م. هاني العمري",
    "department": "PCOM",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "eng-hani-al-amri@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "PCOM 102"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-emad-al-zahrani",
    "nameEn": "Dr Emad Al-Zahrani",
    "nameAr": "د. عماد الزهراني",
    "department": "PHYS",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-emad-al-zahrani@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "PHYS 101"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-kamal-mansoor",
    "nameEn": "Dr Kamal Mansoor",
    "nameAr": "د. كمال منصور",
    "department": "PHYS",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-kamal-mansoor@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "PHYS 102"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-basit-shahzad",
    "nameEn": "Basit Shahzad",
    "nameAr": "د. باسط شاهزاد",
    "department": "SE",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "basit-shahzad@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "SE 311",
      "SE 323"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-saima-shaheen",
    "nameEn": "Saima Shaheen",
    "nameAr": "د. صائمة شاهين",
    "department": "SE",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "saima-shaheen@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "SE 431"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-sarah-al-harbi",
    "nameEn": "Dr Sarah Al-Harbi",
    "nameAr": "د. سارة الحربي",
    "department": "SOC",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-sarah-al-harbi@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "SOC 101"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-nader-al-khatib",
    "nameEn": "Dr Nader Al-Khatib",
    "nameAr": "د. نادر الخطيب",
    "department": "SOC",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-nader-al-khatib@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "SOC 201"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-hesham-hassan",
    "nameEn": "Dr Hesham Hassan",
    "nameAr": "د. هشام حسن",
    "department": "STAT",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-hesham-hassan@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "STAT 201"
    ],
    "isOfficeVerified": false
  },
  {
    "id": "inst-dr-firas-al-husseini",
    "nameEn": "Dr Firas Al-Husseini",
    "nameAr": "د. فراس الحسيني",
    "department": "STAT",
    "titleEn": "Course Instructor",
    "titleAr": "عضو هيئة تدريس",
    "email": "dr-firas-al-husseini@upm.edu.sa",
    "officeLocation": "UNVERIFIED",
    "officeHoursEn": "Consult course syllabus on D2L or department office",
    "officeHoursAr": "يرجى مراجعة توصيف المقرر على D2L أو سكرتارية القسم",
    "coursesTaught": [
      "STAT 319"
    ],
    "isOfficeVerified": false
  }
];

export const UPM_ALL_INSTRUCTORS: UpmFacultyMember[] = [
  ...UPM_FACULTY_DIRECTORY,
  ...UNVERIFIED_INSTRUCTORS,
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

/**
 * Department Chair & Leadership Result Structure
 */
export interface DepartmentChairResult {
  isSupported: boolean;
  departmentCode?: string;
  departmentNameEn?: string;
  departmentNameAr?: string;
  chairNameEn?: string;
  chairNameAr?: string;
  roleEn?: string;
  roleAr?: string;
  email?: string;
  officeLocation?: string;
  sourceEn: string;
  sourceAr: string;
  messageEn: string;
  messageAr: string;
}

/**
 * Check if query is asking for a department chair, department head, or academic lead
 */
export function isDepartmentChairInquiry(text: string): boolean {
  return (
    /\b(chair|department chair|dept chair|head of department|head of the department|head of (?:the )?(?:[a-zA-Z\s]+ )?department|academic lead|department lead)\b/i.test(text) ||
    /(رئيس قسم|رئيس القسم|رؤساء الأقسام|رئاسة القسم|مشرف أكاديمي|مشرف اكاديمي|المشرف الأكاديمي|المشرف الاكاديمي)/i.test(text)
  );
}

/**
 * Search for official department chair grounded strictly in Prince Mugrin University sources of truth:
 * 1. UPM Official Campus & Department Directory (UPM_CAMPUS_LOCATIONS: loc-se-dept, loc-ai-dept)
 * 2. UPM Official Faculty Directory (UPM_FACULTY_DIRECTORY)
 *
 * Only returns isSupported: true when explicitly supported by university sources.
 * For departments without documented chairs (e.g. EE, ME, CE, etc.), returns isSupported: false
 * with clear notification that chair information is not listed in available records.
 * NEVER invents or hallucinates chair names.
 */
export function searchDepartmentChair(query: string, studentMajor?: string): DepartmentChairResult {
  const rawQ = query.trim();

  // 1. Detect if an explicit department was queried
  const isSE = /(software|se\b|برمجيات|هندسة البرمجيات)/i.test(rawQ);
  const isAI = /(ai\b|artificial intelligence|ذكاء|الذكاء الاصطناعي)/i.test(rawQ);
  const isEE = /(electrical|ee\b|كهربائية|الكهربائية)/i.test(rawQ);
  const isCS = /(computer science|cs\b|علوم حاسب|علوم الحاسب)/i.test(rawQ);
  const isFC = /(cyber|forensic|fc\b|أمن سيبراني|السيبراني|الأدلة الجنائية)/i.test(rawQ);
  const isME = /(mechanical|me\b|ميكانيكية|الميكانيكية)/i.test(rawQ);
  const isCE = /(civil|ce\b|مدنية|المدنية)/i.test(rawQ);
  const isARE = /(architectural|architecture|are\b|معمارية|عمارة|العمارة)/i.test(rawQ);
  const isMATH = /(math|mathematics|رياضيات)/i.test(rawQ);
  const isPHYS = /(physics|phys\b|فيزياء)/i.test(rawQ);
  const isBSA = /(business|bsa\b|إدارة أعمال|ادارة اعمال)/i.test(rawQ);

  const hasExplicitDept = isSE || isAI || isEE || isCS || isFC || isME || isCE || isARE || isMATH || isPHYS || isBSA;

  // 2. If Software Engineering is explicitly mentioned OR (no department mentioned and student major is SE)
  if (isSE || (!hasExplicitDept && studentMajor?.toUpperCase() === 'SE')) {
    return {
      isSupported: true,
      departmentCode: 'SE',
      departmentNameEn: 'Software Engineering',
      departmentNameAr: 'هندسة البرمجيات',
      chairNameEn: 'Dr. Karim Said Barsim',
      chairNameAr: 'د. كريم سعيد برسيم',
      roleEn: 'Department Lead',
      roleAr: 'رئيس القسم',
      email: 'k.barsim@upm.edu.sa',
      officeLocation: 'Building B, Room 220',
      sourceEn: 'Prince Mugrin University Official Campus & Department Directory (Building B, Room 220)',
      sourceAr: 'دليل المرافق والأقسام الأكاديمية المعتمد بجامعة الأمير مقرن (مبنى B، مكتب 220)',
      messageEn: 'According to the Prince Mugrin University Official Campus & Department Directory (Building B, Room 220), the Department Lead for Software Engineering is **Dr. Karim Said Barsim** (email: k.barsim@upm.edu.sa).',
      messageAr: 'وفقاً لدليل المرافق والأقسام الأكاديمية المعتمد بجامعة الأمير مقرن (مبنى B، مكتب 220)، فإن رئيس قسم هندسة البرمجيات هو **د. كريم سعيد برسيم** (البريد الجامعي: k.barsim@upm.edu.sa).',
    };
  }

  // 3. If Artificial Intelligence is explicitly mentioned OR (no department mentioned and student major is AI)
  if (isAI || (!hasExplicitDept && studentMajor?.toUpperCase() === 'AI')) {
    return {
      isSupported: true,
      departmentCode: 'AI',
      departmentNameEn: 'Artificial Intelligence',
      departmentNameAr: 'الذكاء الاصطناعي',
      chairNameEn: 'Dr. Othman Soufan',
      chairNameAr: 'د. عثمان صوفان',
      roleEn: 'AI Department Academic Lead',
      roleAr: 'المشرف الأكاديمي لقسم الذكاء الاصطناعي',
      email: 'o.soufan@upm.edu.sa',
      officeLocation: 'Building B, Room 214',
      sourceEn: 'Prince Mugrin University Official Campus & Department Directory (Building B, Room 214)',
      sourceAr: 'دليل المرافق والأقسام الأكاديمية المعتمد بجامعة الأمير مقرن (مبنى B، مكتب 214)',
      messageEn: 'According to the Prince Mugrin University Official Campus & Department Directory (Building B, Room 214), the Academic Lead for Artificial Intelligence is **Dr. Othman Soufan** (email: o.soufan@upm.edu.sa).',
      messageAr: 'وفقاً لدليل المرافق والأقسام الأكاديمية المعتمد بجامعة الأمير مقرن (مبنى B، مكتب 214)، فإن المشرف الأكاديمي لقسم الذكاء الاصطناعي هو **د. عثمان صوفان** (البريد الجامعي: o.soufan@upm.edu.sa).',
    };
  }

  // 4. Any other department (EE, CS, FC, ME, CE, ARE, MATH, BSA, etc.) or unknown
  let deptNameEn = 'this department';
  let deptNameAr = 'هذا القسم';

  if (isEE || (!hasExplicitDept && studentMajor?.toUpperCase() === 'EE')) {
    deptNameEn = 'Electrical Engineering';
    deptNameAr = 'الهندسة الكهربائية';
  } else if (isCS || (!hasExplicitDept && studentMajor?.toUpperCase() === 'CS')) {
    deptNameEn = 'Computer Science';
    deptNameAr = 'علوم الحاسب';
  } else if (isFC || (!hasExplicitDept && studentMajor?.toUpperCase() === 'FC')) {
    deptNameEn = 'Forensic Computing & Cyber Security';
    deptNameAr = 'الأمن السيبراني والأدلة الجنائية';
  } else if (isME || (!hasExplicitDept && studentMajor?.toUpperCase() === 'ME')) {
    deptNameEn = 'Mechanical Engineering';
    deptNameAr = 'الهندسة الميكانيكية';
  } else if (isCE || (!hasExplicitDept && studentMajor?.toUpperCase() === 'CE')) {
    deptNameEn = 'Civil Engineering';
    deptNameAr = 'الهندسة المدنية';
  } else if (isARE || (!hasExplicitDept && studentMajor?.toUpperCase() === 'ARE')) {
    deptNameEn = 'Architectural Engineering';
    deptNameAr = 'الهندسة المعمارية';
  } else if (isMATH || (!hasExplicitDept && studentMajor?.toUpperCase() === 'MATH')) {
    deptNameEn = 'Mathematics & Natural Sciences';
    deptNameAr = 'الرياضيات والعلوم الطبيعية';
  } else if (isBSA || (!hasExplicitDept && studentMajor?.toUpperCase() === 'BSA')) {
    deptNameEn = 'Business Administration';
    deptNameAr = 'إدارة الأعمال';
  }

  return {
    isSupported: false,
    sourceEn: 'Prince Mugrin University Directory Verification',
    sourceAr: 'سجلات ودليل جامعة الأمير مقرن',
    messageEn: `Department chair information for ${deptNameEn} is not listed or verified in the available Prince Mugrin University records. Please consult the College Deanship in Building B (Room B-101) or check official university channels (sis.upm.edu.sa).`,
    messageAr: `معلومات رئيس القسم لـ ${deptNameAr} غير متوفرة أو غير مدرجة في السجلات المعتمدة المتاحة لجامعة الأمير مقرن. يرجى مراجعة عمادة الكلية في مبنى B (مكتب B-101) أو الرجوع للبوابة الإلكترونية الرسمية (sis.upm.edu.sa).`,
  };
}

/**
 * Structured Grounded Faculty Match
 */
export interface GroundedFacultyMatch {
  id?: string;
  nameEn: string;
  nameAr: string;
  department: string;
  titleEn: string;
  titleAr: string;
  email: string;
  officeLocation: string;
  isOfficeVerified: boolean;
  isIdentityVerified: boolean;
  officeHoursEn?: string;
  officeHoursAr?: string;
  coursesTaught: string[];
  specialRoleEn?: string;
  specialRoleAr?: string;
}

/**
 * Grounded Faculty Search Result Structure
 */
export interface FacultySearchResult {
  status: 'found' | 'unverified' | 'not_found';
  isListed: boolean;
  matchType?: 'person' | 'course' | 'department' | 'role';
  roleCategory?: 'chair' | 'lead' | 'advisor' | 'lab_coordinator' | 'instructor';
  matches: GroundedFacultyMatch[];
  sourceEn: string;
  sourceAr: string;
  messageEn: string;
  messageAr: string;
  // Compatibility with department chair callers
  chairNameEn?: string;
  chairNameAr?: string;
  roleEn?: string;
  roleAr?: string;
  departmentCode?: string;
  departmentNameEn?: string;
  departmentNameAr?: string;
  email?: string;
  officeLocation?: string;
  isSupported?: boolean;
}

/**
 * Check if query is an inquiry about faculty, instructors, professors, advisors, or leadership
 */
export function isFacultyInquiry(text: string): boolean {
  if (isDepartmentChairInquiry(text)) return true;

  // General faculty keywords in English and Arabic
  if (
    /\b(faculty|professors?|profs?|doctors?|drs?|instructors?|advisors?|leads?|chairs?|who teaches|who is teaching|who gives|office of|office hours|email of|contact.*professor|reach.*professor)\b/i.test(text) ||
    /(دكتور|دكتورة|د\.|أستاذ|أستاذة|استاذ|استاذة|مدرس|معلم|مرشد|مشرف|رئيس قسم|رؤساء الأقسام|أعضاء هيئة التدريس|اعضاء هيئة التدريس|دكاترة|أساتذة|من يدرس|مين يدرس|من المدرس|مين المدرس|مين يعطيها|من يعطيها|مدرس المادة|دكتور المادة|إيميل|ايميل|مكتب|ساعات مكتبية)/i.test(text)
  ) {
    return true;
  }

  // Specific faculty surnames or full names
  if (
    /\b(soufan|jomaa|barsim|bukhari|alsadeq|almiladi|elhayek|aljuhani|al-ghamdi|ghamdi|al-otaibi|otaibi|al-najjar|al-amri|al-qurashi)\b/i.test(text) ||
    /(صوفان|جمعة|برسيم|بخاري|الصادق|الميلادي|الحايك|الجهني|الغامدي|العتيبي|النجار|العمري|القرشي)/i.test(text)
  ) {
    return true;
  }

  // Course code combined with teaching inquiry
  const hasCourse = /\b([A-Za-z]{2,4})[- ]?([0-9]{3})\b/i.test(text) || /[A-Za-z]{2,4}[- ]?[٠-٩]{3}/.test(text);
  if (hasCourse && /(يدرس|مدرس|يعطيها|مين|من|teach|who|instructor)/i.test(text)) {
    return true;
  }

  return false;
}

/**
 * Searches the official Prince Mugrin University directory for faculty, instructors, advisors, and leads.
 * Grounded strictly in UPM_FACULTY_DIRECTORY, UPM_ALL_INSTRUCTORS, and UPM_CAMPUS_LOCATIONS.
 * NEVER invents or hallucinates unlisted faculty, office numbers, or roles.
 */
export function searchFacultyGrounded(
  query: string,
  options?: { department?: string; courseCode?: string; studentMajor?: string }
): FacultySearchResult {
  const rawQ = (query || '').trim();
  const studentMajor = options?.studentMajor || options?.department;

  // 1. Check Department Chair & Academic Leadership
  if (isDepartmentChairInquiry(rawQ)) {
    const chairInfo = searchDepartmentChair(rawQ, studentMajor);
    if (chairInfo.isSupported) {
      return {
        status: 'found',
        isListed: true,
        matchType: 'role',
        roleCategory: chairInfo.departmentCode === 'SE' ? 'chair' : 'lead',
        matches: [
          {
            id: chairInfo.departmentCode === 'SE' ? 'fac-barsim' : 'fac-soufan',
            nameEn: chairInfo.chairNameEn!,
            nameAr: chairInfo.chairNameAr!,
            department: chairInfo.departmentCode!,
            titleEn: chairInfo.roleEn!,
            titleAr: chairInfo.roleAr!,
            email: chairInfo.email!,
            officeLocation: chairInfo.officeLocation!,
            isOfficeVerified: true,
            isIdentityVerified: true,
            coursesTaught:
              chairInfo.departmentCode === 'SE'
                ? ['SWE 301', 'SWE 211', 'SWE 420', 'AI 361']
                : ['AI 418', 'AI 361', 'AI 499'],
            specialRoleEn: chairInfo.roleEn,
            specialRoleAr: chairInfo.roleAr,
          },
        ],
        sourceEn: chairInfo.sourceEn,
        sourceAr: chairInfo.sourceAr,
        messageEn: chairInfo.messageEn,
        messageAr: chairInfo.messageAr,
        chairNameEn: chairInfo.chairNameEn,
        chairNameAr: chairInfo.chairNameAr,
        roleEn: chairInfo.roleEn,
        roleAr: chairInfo.roleAr,
        departmentCode: chairInfo.departmentCode,
        departmentNameEn: chairInfo.departmentNameEn,
        departmentNameAr: chairInfo.departmentNameAr,
        email: chairInfo.email,
        officeLocation: chairInfo.officeLocation,
        isSupported: true,
      };
    } else {
      return {
        status: 'unverified',
        isListed: false,
        matchType: 'role',
        roleCategory: 'chair',
        matches: [],
        sourceEn: chairInfo.sourceEn,
        sourceAr: chairInfo.sourceAr,
        messageEn: chairInfo.messageEn,
        messageAr: chairInfo.messageAr,
        chairNameEn: undefined,
        chairNameAr: undefined,
        isSupported: false,
      };
    }
  }

  // 2. Check Specific Campus/Academic Roles from UPM_CAMPUS_LOCATIONS
  // 2a. CS Foundation Advisor
  const isCsAdvisor =
    /\b(cs advisor|computer science advisor|cs foundation advisor|advisor for cs)\b/i.test(rawQ) ||
    /(مرشد علوم الحاسب|مرشد قسم علوم الحاسب|مرشد الحوسبة)/i.test(rawQ);
  if (isCsAdvisor) {
    const almiladi = UPM_FACULTY_DIRECTORY.find((f) => f.id === 'fac-almiladi')!;
    const msgEn = `According to the Prince Mugrin University Official Faculty Directory, the CS Foundation Advisor is **Dr. Abdurazzag Suliman Almiladi** (${almiladi.titleEn}, email: ${almiladi.email}). Please note he serves as the academic advisor for computer science foundation courses, not the department chair. His private office location is UNVERIFIED in the general directory; students should consult the course syllabus on D2L or contact the Computer Science Department administration in Building B.`;
    const msgAr = `وفقاً لدليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن، فإن مرشد مقررات علوم الحاسب هو **د. عبدالرزاق سليمان الميلادي** (${almiladi.titleAr}، البريد الجامعي: ${almiladi.email}). ونحيطكم علماً بأنه يتولى الإرشاد الأكاديمي لمقررات الأساسيات في علوم الحاسب وليس رئيساً للقسم. مقر مكتبه الخاص غير معتمد في الدليل العام، ويمكن مراجعة توصيف المقرر عبر D2L أو إدارة قسم علوم الحاسب في مبنى B.`;
    return {
      status: 'found',
      isListed: true,
      matchType: 'role',
      roleCategory: 'advisor',
      matches: [
        {
          id: almiladi.id,
          nameEn: almiladi.nameEn,
          nameAr: almiladi.nameAr,
          department: almiladi.department,
          titleEn: almiladi.titleEn,
          titleAr: almiladi.titleAr,
          email: almiladi.email,
          officeLocation: 'UNVERIFIED',
          isOfficeVerified: false,
          isIdentityVerified: true,
          coursesTaught: almiladi.coursesTaught,
          specialRoleEn: 'CS Foundation Advisor',
          specialRoleAr: 'مرشد مقررات علوم الحاسب',
        },
      ],
      sourceEn: 'Prince Mugrin University Official Faculty Directory',
      sourceAr: 'دليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن',
      messageEn: msgEn,
      messageAr: msgAr,
    };
  }

  // 2b. Cybersecurity Lab Coordinator
  const isCyberLab =
    /\b(cybersecurity lab|forensics lab|security lab coordinator)\b/i.test(rawQ) ||
    /(معامل الأمن السيبراني|معمل الأمن السيبراني|مشرف معامل الأمن السيبراني|منسق معامل الأمن السيبراني)/i.test(rawQ);
  if (isCyberLab) {
    const elhayek = UPM_FACULTY_DIRECTORY.find((f) => f.id === 'fac-elhayek')!;
    const msgEn = `According to the Prince Mugrin University Official Faculty Directory, the Cybersecurity Lab Coordinator is **Dr. Ahmad Elhayek** (${elhayek.titleEn}, email: ${elhayek.email}). His private faculty office is UNVERIFIED in the general directory; students should consult the course syllabus on D2L or contact the department in Building B.`;
    const msgAr = `وفقاً لدليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن، فإن منسق معامل الأمن السيبراني هو **د. أحمد الحايك** (${elhayek.titleAr}، البريد الجامعي: ${elhayek.email}). مقر مكتبه الخاص غير معتمد في الدليل العام، ويمكن مراجعة توصيف المقرر عبر D2L أو إدارة القسم في مبنى B.`;
    return {
      status: 'found',
      isListed: true,
      matchType: 'role',
      roleCategory: 'lab_coordinator',
      matches: [
        {
          id: elhayek.id,
          nameEn: elhayek.nameEn,
          nameAr: elhayek.nameAr,
          department: elhayek.department,
          titleEn: elhayek.titleEn,
          titleAr: elhayek.titleAr,
          email: elhayek.email,
          officeLocation: 'UNVERIFIED',
          isOfficeVerified: false,
          isIdentityVerified: true,
          coursesTaught: elhayek.coursesTaught,
          specialRoleEn: 'Cybersecurity Lab Coordinator',
          specialRoleAr: 'منسق معامل الأمن السيبراني',
        },
      ],
      sourceEn: 'Prince Mugrin University Official Faculty Directory',
      sourceAr: 'دليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن',
      messageEn: msgEn,
      messageAr: msgAr,
    };
  }

  // 2c. AI & Advanced Computing Laboratories Specialist
  const isAiLab =
    /\b(ai lab|computing lab|robotics lab|deep learning lab)\b/i.test(rawQ) ||
    /(معامل الذكاء|معمل الذكاء|مشرف معامل الذكاء|أخصائي معامل الذكاء|اخصائي معامل الذكاء)/i.test(rawQ);
  if (isAiLab) {
    const alsadeq = UPM_FACULTY_DIRECTORY.find((f) => f.id === 'fac-alsadeq')!;
    const msgEn = `According to the Prince Mugrin University Official Faculty Directory, the AI & Advanced Computing Laboratories are supervised by **Eng. Feras Ghazi A Alsadeq** (${alsadeq.titleEn}, email: ${alsadeq.email}). His private office is UNVERIFIED in the general directory; students should consult course syllabi on D2L or visit the department in Building B.`;
    const msgAr = `وفقاً لدليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن، يتولى الإشراف على معامل الذكاء الاصطناعي والحوسبة المتقدمة **م. فراس غازي الصادق** (${alsadeq.titleAr}، البريد الجامعي: ${alsadeq.email}). مقر مكتبه الخاص غير معتمد في الدليل العام، ويمكن مراجعة توصيف المقرر عبر D2L أو إدارة القسم في مبنى B.`;
    return {
      status: 'found',
      isListed: true,
      matchType: 'role',
      roleCategory: 'lab_coordinator',
      matches: [
        {
          id: alsadeq.id,
          nameEn: alsadeq.nameEn,
          nameAr: alsadeq.nameAr,
          department: alsadeq.department,
          titleEn: alsadeq.titleEn,
          titleAr: alsadeq.titleAr,
          email: alsadeq.email,
          officeLocation: 'UNVERIFIED',
          isOfficeVerified: false,
          isIdentityVerified: true,
          coursesTaught: alsadeq.coursesTaught,
          specialRoleEn: 'AI Laboratories Specialist',
          specialRoleAr: 'أخصائي معامل الذكاء الاصطناعي',
        },
      ],
      sourceEn: 'Prince Mugrin University Official Faculty Directory',
      sourceAr: 'دليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن',
      messageEn: msgEn,
      messageAr: msgAr,
    };
  }

  // 3. Inquiry by Course Code (Who teaches [Course]?)
  const extractedCourse = options?.courseCode || (() => {
    const normalized = rawQ.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d).toString());
    const m = normalized.match(/\b([A-Za-z]{2,4})[- ]?([0-9]{3})\b/);
    return m ? `${m[1].toUpperCase()} ${m[2]}` : null;
  })();

  const asksWhoTeaches =
    /\b(who teaches|who is teaching|who gives|instructor|professor|faculty|teaches|taught by)\b/i.test(rawQ) ||
    /(من يدرس|مين يدرس|من المدرس|مين المدرس|من الدكتور|مين الدكتور|مين يعطيها|من يعطيها|مدرس المادة|دكتور المادة|استاذ المادة|أستاذ المادة)/i.test(rawQ);

  if (extractedCourse && (asksWhoTeaches || rawQ.toUpperCase().trim() === extractedCourse)) {
    const courseFaculty = UPM_ALL_INSTRUCTORS.filter((f) =>
      f.coursesTaught.some((c) => c.toUpperCase() === extractedCourse)
    ).sort((a, b) => (b.isIdentityVerified ? 1 : 0) - (a.isIdentityVerified ? 1 : 0));

    if (courseFaculty.length > 0) {
      const formattedEn = courseFaculty
        .map(
          (f) =>
            `- **${f.nameEn}** (${f.titleEn}, ${f.department}) | Email: ${f.email} | Office: UNVERIFIED in public directory (consult course syllabus on D2L)`
        )
        .join('\n');
      const formattedAr = courseFaculty
        .map(
          (f) =>
            `- **${f.nameAr}** (${f.titleAr}، قسم ${f.department}) | البريد الجامعي: ${f.email} | مقر المكتب: غير معتمد في الدليل العام (يرجى مراجعة توصيف المقرر عبر D2L)`
        )
        .join('\n');

      return {
        status: 'found',
        isListed: true,
        matchType: 'course',
        matches: courseFaculty.map((f) => ({
          id: f.id,
          nameEn: f.nameEn,
          nameAr: f.nameAr,
          department: f.department,
          titleEn: f.titleEn,
          titleAr: f.titleAr,
          email: f.email,
          officeLocation: 'UNVERIFIED',
          isOfficeVerified: false,
          isIdentityVerified: !!f.isIdentityVerified,
          officeHoursEn: f.officeHoursEn,
          officeHoursAr: f.officeHoursAr,
          coursesTaught: f.coursesTaught,
        })),
        sourceEn: 'Prince Mugrin University Official Faculty Directory',
        sourceAr: 'دليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن',
        messageEn: `According to the Prince Mugrin University Official Faculty Directory, instructor(s) for **${extractedCourse}** are:\n${formattedEn}`,
        messageAr: `وفقاً لدليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن، فإن مدرسي مقرر **${extractedCourse}** هم:\n${formattedAr}`,
      };
    } else {
      return {
        status: 'not_found',
        isListed: false,
        matchType: 'course',
        matches: [],
        sourceEn: 'Prince Mugrin University Official Faculty Directory',
        sourceAr: 'دليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن',
        messageEn: `No instructor information is currently assigned or listed for course **${extractedCourse}** in the Prince Mugrin University Official Faculty Directory. Please check the course syllabus on D2L or contact the department administration in Building B.`,
        messageAr: `لا توجد معلومات مدرس معتمدة مسجلة حالياً لمقرر **${extractedCourse}** في دليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن. يرجى مراجعة توصيف المقرر عبر D2L أو مراجعة إدارة القسم في مبنى B.`,
      };
    }
  }

  // 4. Inquiry by Department or Specialization (Faculty list in Department)
  const isDeptInquiry =
    /\b(professors?|faculty|instructors?|teachers?|doctors?|who teaches)\s+(in|of|for|at)\s+(the\s+)?(ai|artificial intelligence|software engineering|se|computer science|cs|cybersecurity|forensics?|cys|fc|mathematics?|math|physics?|phys|civil|ce|mechanical|me|electrical|ee|chemistry|chem|statistics|stat|business|business administration|bsa|law|legal|finance|accounting)\b/i.test(rawQ) ||
    /(أعضاء هيئة التدريس|اعضاء هيئة التدريس|أساتذة|اساتذة|دكاترة|مدرسي|مدرسين|من يدرس)\s+(في\s+)?(قسم\s+)?(الذكاء الاصطناعي|الذكاء|هندسة البرمجيات|البرمجيات|علوم الحاسب|الحاسب|الأمن السيبراني|الامن السيبراني|الأدلة الجنائية|الرياضيات|الفيزياء|الكيمياء|الإحصاء|الهندسة الكهربائية|الهندسة المدنية|الهندسة الميكانيكية|إدارة الأعمال|ادارة الاعمال|القانون|المحاسبة|المالية)/i.test(rawQ);

  if (isDeptInquiry) {
    let targetDept = '';
    let deptNameEn = '';
    let deptNameAr = '';

    if (/ai|artificial intelligence|ذكاء/i.test(rawQ)) {
      targetDept = 'AI';
      deptNameEn = 'Artificial Intelligence';
      deptNameAr = 'الذكاء الاصطناعي';
    } else if (/software|se\b|برمجيات/i.test(rawQ)) {
      targetDept = 'SE';
      deptNameEn = 'Software Engineering';
      deptNameAr = 'هندسة البرمجيات';
    } else if (/computer science|cs\b|علوم حاسب|علوم الحاسب|الحاسب/i.test(rawQ)) {
      targetDept = 'CS';
      deptNameEn = 'Computer Science';
      deptNameAr = 'علوم الحاسب';
    } else if (/cyber|forensic|fc\b|cys\b|أمن سيبراني|السيبراني|الأدلة الجنائية/i.test(rawQ)) {
      targetDept = 'FC';
      deptNameEn = 'Forensic Computing & Cyber Security';
      deptNameAr = 'الأمن السيبراني والأدلة الجنائية';
    } else if (/math|mathematics|رياضيات/i.test(rawQ)) {
      targetDept = 'MATH';
      deptNameEn = 'Mathematics';
      deptNameAr = 'الرياضيات';
    } else if (/physics|phys\b|فيزياء/i.test(rawQ)) {
      targetDept = 'PHYS';
      deptNameEn = 'Physics';
      deptNameAr = 'الفيزياء';
    } else if (/civil|ce\b|مدنية|المدنية/i.test(rawQ)) {
      targetDept = 'CE';
      deptNameEn = 'Civil Engineering';
      deptNameAr = 'الهندسة المدنية';
    } else if (/electrical|ee\b|كهربائية|الكهربائية/i.test(rawQ)) {
      targetDept = 'EE';
      deptNameEn = 'Electrical Engineering';
      deptNameAr = 'الهندسة الكهربائية';
    } else if (/mechanical|me\b|ميكانيكية|الميكانيكية/i.test(rawQ)) {
      targetDept = 'ME';
      deptNameEn = 'Mechanical Engineering';
      deptNameAr = 'الهندسة الميكانيكية';
    } else if (/chem|كيمياء/i.test(rawQ)) {
      targetDept = 'CHEM';
      deptNameEn = 'Chemistry';
      deptNameAr = 'الكيمياء';
    } else if (/stat|إحصاء|احصاء/i.test(rawQ)) {
      targetDept = 'STAT';
      deptNameEn = 'Statistics';
      deptNameAr = 'الإحصاء';
    } else if (/business|bsa\b|إدارة أعمال|ادارة اعمال/i.test(rawQ)) {
      targetDept = 'BSA';
      deptNameEn = 'Business Administration';
      deptNameAr = 'إدارة الأعمال';
    } else if (/law|legal|قانون/i.test(rawQ)) {
      targetDept = 'LAW';
      deptNameEn = 'Law';
      deptNameAr = 'القانون';
    }

    if (targetDept) {
      const deptFaculty = UPM_ALL_INSTRUCTORS.filter((f) => f.department === targetDept).sort(
        (a, b) => (b.isIdentityVerified ? 1 : 0) - (a.isIdentityVerified ? 1 : 0)
      );

      if (deptFaculty.length > 0) {
        const formattedEn = deptFaculty
          .map(
            (f) =>
              `- **${f.nameEn}** (${f.titleEn}) | Email: ${f.email} | Courses: ${f.coursesTaught.join(', ')} | Office: UNVERIFIED`
          )
          .join('\n');
        const formattedAr = deptFaculty
          .map(
            (f) =>
              `- **${f.nameAr}** (${f.titleAr}) | البريد الجامعي: ${f.email} | المقررات: ${f.coursesTaught.join('، ')} | مقر المكتب: غير معتمد بالدليل العام`
          )
          .join('\n');

        return {
          status: 'found',
          isListed: true,
          matchType: 'department',
          matches: deptFaculty.map((f) => ({
            id: f.id,
            nameEn: f.nameEn,
            nameAr: f.nameAr,
            department: f.department,
            titleEn: f.titleEn,
            titleAr: f.titleAr,
            email: f.email,
            officeLocation: 'UNVERIFIED',
            isOfficeVerified: false,
            isIdentityVerified: !!f.isIdentityVerified,
            officeHoursEn: f.officeHoursEn,
            officeHoursAr: f.officeHoursAr,
            coursesTaught: f.coursesTaught,
          })),
          sourceEn: 'Prince Mugrin University Official Faculty Directory',
          sourceAr: 'دليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن',
          messageEn: `According to the Prince Mugrin University Official Faculty Directory, faculty members in **${deptNameEn}** include:\n${formattedEn}\n\nNote: Individual office room numbers are unverified in the public directory; consult course syllabi on D2L or visit Building B.`,
          messageAr: `وفقاً لدليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن، فإن أعضاء هيئة التدريس في قسم **${deptNameAr}** هم:\n${formattedAr}\n\nملاحظة: أرقام المكاتب الخاصة غير معتمدة في الدليل العام؛ يرجى مراجعة توصيف المقرر عبر D2L أو إدارة القسم بمبنى B.`,
        };
      } else {
        return {
          status: 'not_found',
          isListed: false,
          matchType: 'department',
          matches: [],
          sourceEn: 'Prince Mugrin University Official Faculty Directory',
          sourceAr: 'دليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن',
          messageEn: `No faculty members are currently listed or verified for the **${deptNameEn}** department in the available Prince Mugrin University Official Faculty Directory. Please consult the College Deanship in Building B (Room B-101).`,
          messageAr: `لا يوجد أعضاء هيئة تدريس مسجلين أو معتمدين حالياً لقسم **${deptNameAr}** في دليل أعضاء هيئة التدريس المتاح بجامعة الأمير مقرن. يرجى مراجعة عمادة الكلية في مبنى B (مكتب B-101).`,
        };
      }
    }
  }

  // 5. Inquiry by Professor Name (Arabic and English)
  const cleanQ = rawQ
    .toLowerCase()
    .replace(/\b(who is|where is|office of|office hours of|email of|contact|reach|tell me about|information about|dr|doctor|prof|professor|eng|mr|ms|office|room|building|location)\b/gi, ' ')
    .replace(/(أين|اين|مكتب|مقر|الدكتور|دكتور|الأستاذ|الاستاذ|المهندس|مهندس|أستاذة|استاذة|وين|مكان|مين|من|إيميل|ايميل|ساعات|أوقات|معلومات عن|عن)\s+/g, ' ')
    .replace(/[؟?.,!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (cleanQ.length >= 2) {
    const scoredMatches: { faculty: UpmFacultyMember; score: number }[] = [];

    for (const f of UPM_ALL_INSTRUCTORS) {
      let score = 0;
      const nameEn = f.nameEn.toLowerCase();
      const nameAr = f.nameAr.toLowerCase();

      // Cleaned names without prefixes
      const cleanEn = nameEn.replace(/^(dr|eng|mr|ms|prof)\.?\s+/i, '').trim();
      const cleanAr = nameAr.replace(/^(د|م|أ|أستاذ|دكتور)\.?\s+/i, '').trim();

      // Exact matches
      if (cleanQ === cleanEn || cleanQ === cleanAr || cleanQ === nameEn || cleanQ === nameAr) {
        score += 100;
      } else if (cleanEn.includes(cleanQ) || cleanQ.includes(cleanEn)) {
        score += 85;
      } else if (cleanAr.includes(cleanQ) || cleanQ.includes(cleanAr)) {
        score += 85;
      } else {
        // Token and surname matching
        const enTokens = cleanEn.split(/\s+/).filter((t) => t.length >= 3);
        for (const token of enTokens) {
          if (new RegExp(`\\b${token}\\b`, 'i').test(cleanQ) || cleanQ.includes(token)) {
            score += token.length >= 5 ? 65 : 45;
          }
        }

        const arTokens = cleanAr.split(/\s+/).filter((t) => t.length >= 3);
        for (const token of arTokens) {
          if (cleanQ.includes(token)) {
            score += token.length >= 4 ? 65 : 45;
          }
        }
      }

      if (score > 0) {
        if (f.isIdentityVerified) score += 10;
        scoredMatches.push({ faculty: f, score });
      }
    }

    if (scoredMatches.length > 0) {
      scoredMatches.sort((a, b) => b.score - a.score);
      const topScore = scoredMatches[0].score;
      if (topScore >= 40) {
        const topMatches = scoredMatches
          .filter((m) => m.score >= topScore - 20)
          .slice(0, 3)
          .map((m) => m.faculty);

        const primary = topMatches[0];
        const isVerifiedOffice = primary.isOfficeVerified && primary.officeLocation !== 'UNVERIFIED';

        const coursesStrEn = primary.coursesTaught.length > 0 ? primary.coursesTaught.join(', ') : 'None listed';
        const coursesStrAr = primary.coursesTaught.length > 0 ? primary.coursesTaught.join('، ') : 'لا توجد مقررات مدرجة';

        const officeNoteEn = isVerifiedOffice
          ? `Office: ${primary.officeLocation} | Hours: ${primary.officeHoursEn}`
          : `Office: UNVERIFIED in public directory (consult course syllabus on D2L or visit Department in Building B)`;
        const officeNoteAr = isVerifiedOffice
          ? `مقر المكتب: ${primary.officeLocation} | الساعات المكتبية: ${primary.officeHoursAr}`
          : `مقر المكتب: غير معتمد في الدليل العام (يرجى مراجعة توصيف المقرر عبر D2L أو مراجعة إدارة القسم بمبنى B)`;

        const msgEn = `According to the Prince Mugrin University Official Faculty Directory:\n- **Name:** ${primary.nameEn} (${primary.nameAr})\n- **Department:** ${primary.department}\n- **Title / Role:** ${primary.titleEn}\n- **Official Email:** ${primary.email}\n- **Courses Taught:** ${coursesStrEn}\n- **${officeNoteEn}**`;
        const msgAr = `وفقاً لدليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن:\n- **الاسم:** ${primary.nameAr} (${primary.nameEn})\n- **القسم:** ${primary.department}\n- **الرتبة / الدور الأكاديمي:** ${primary.titleAr}\n- **البريد الجامعي:** ${primary.email}\n- **المقررات:** ${coursesStrAr}\n- **${officeNoteAr}**`;

        return {
          status: 'found',
          isListed: true,
          matchType: 'person',
          matches: topMatches.map((f) => ({
            id: f.id,
            nameEn: f.nameEn,
            nameAr: f.nameAr,
            department: f.department,
            titleEn: f.titleEn,
            titleAr: f.titleAr,
            email: f.email,
            officeLocation: f.isOfficeVerified ? f.officeLocation : 'UNVERIFIED',
            isOfficeVerified: !!f.isOfficeVerified,
            isIdentityVerified: !!f.isIdentityVerified,
            officeHoursEn: f.officeHoursEn,
            officeHoursAr: f.officeHoursAr,
            coursesTaught: f.coursesTaught,
          })),
          sourceEn: 'Prince Mugrin University Official Faculty Directory',
          sourceAr: 'دليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن',
          messageEn: msgEn,
          messageAr: msgAr,
        };
      }
    }
  }

  // 6. Unlisted / Not Found Person
  const nameMatch = rawQ.match(/(?:dr\.?|doctor|prof\.?|professor|eng\.?|mr\.?|ms\.?|دكتور|دكتورة|د\.|أستاذ|استاذ|المهندس|مهندس|م\.)\s+([a-zA-Z\u0600-\u06FF\s]+)/i);
  const queriedTarget = (nameMatch ? nameMatch[1] : (cleanQ || rawQ)).replace(/[؟?.,!]/g, '').trim();

  return {
    status: 'not_found',
    isListed: false,
    matchType: 'person',
    matches: [],
    sourceEn: 'Prince Mugrin University Official Faculty Directory',
    sourceAr: 'دليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن',
    messageEn: `No faculty record was found for **${queriedTarget}** in the Prince Mugrin University Official Faculty Directory. The information could not be verified from available university records. Under university policy, unverified faculty details cannot be provided. Please consult the College Deanship in Building B (Room B-101) or check official university channels (sis.upm.edu.sa).`,
    messageAr: `لم يتم العثور على سجل للأستاذ **${queriedTarget}** في دليل أعضاء هيئة التدريس المعتمد بجامعة الأمير مقرن، ولا يمكن التحقق من هذه المعلومات من السجلات الجامعية المتاحة. وفقاً للوائح الجامعة، لا يمكن تقديم بيانات غير مسجلة. يرجى مراجعة عمادة الكلية في مبنى B (مكتب B-101) أو الرجوع للبوابة الأكاديمية (sis.upm.edu.sa).`,
  };
}

