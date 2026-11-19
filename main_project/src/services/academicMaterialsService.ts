import type { AcademicMaterial, SubjectSummary } from '../types/voiceAgent';
import { getAllCourses } from '../data/coursesData';
import {
  BASE_DEPARTMENT_OPTIONS,
  KNOWN_DEPARTMENT_NAMES,
  ENGINEERING_CODES,
  COMPUTING_CODES,
  SCIENCE_PREP_CODES,
  CORE_GEN_ED_CODES,
} from '../data/departments';
import { studyPlans } from '../data/studyPlansData';
import type { Course } from '../types/course';

// Static uploaded files located in public/materials/
const STATIC_ACADEMIC_MATERIALS: AcademicMaterial[] = [
  // --- AI 418 (Human-Computer Interaction) ---
  {
    id: 'mat-ai418-midterm-en',
    title: 'AI 418 Midterm Study Guide (English)',
    titleAr: 'دليل مراجعة منتصف الفصل AI 418 (إنجليزي)',
    subjectCode: 'AI',
    courseCode: 'AI 418',
    type: 'exam_guide',
    fileName: 'AI418_HCI_Midterm_Guide_EN.pdf',
    fileUrl: '/materials/courses/AI418_HCI_Midterm_Guide_EN.pdf',
    fileSize: '580 KB',
    fileType: 'pdf',
    description: 'Comprehensive HCI study guide covering design principles, heuristics, and evaluation.',
  },
  {
    id: 'mat-ai418-midterm-ar',
    title: 'AI 418 Midterm Study Guide (Arabic)',
    titleAr: 'دليل مراجعة منتصف الفصل AI 418 (عربي)',
    subjectCode: 'AI',
    courseCode: 'AI 418',
    type: 'exam_guide',
    fileName: 'AI418_HCI_Midterm_Guide_AR.pdf',
    fileUrl: '/materials/courses/AI418_HCI_Midterm_Guide_AR.pdf',
    fileSize: '456 KB',
    fileType: 'pdf',
    description: 'HCI course review and summary in Arabic with practice questions.',
  },
  {
    id: 'mat-ai418-mock-exam',
    title: 'AI 418 Midterm Study Guide & Mock Exam',
    titleAr: 'دليل مذاكرة واختبار تجريبي AI 418',
    subjectCode: 'AI',
    courseCode: 'AI 418',
    type: 'exam_guide',
    fileName: 'AI-418 Midterm Study Guide & Mock Exam (English Edition) (2).pdf',
    fileUrl: '/materials/courses/AI-418 Midterm Study Guide & Mock Exam (English Edition) (2).pdf',
    fileSize: '560 KB',
    fileType: 'pdf',
    description: 'Mock exam practice with answer explanations for AI 418.',
  },
  {
    id: 'mat-ai418-lab5',
    title: 'AI 418 Lab 5 Student Workbook',
    titleAr: 'كراسة تجارب معمل 5 - تفاعل الإنسان والحاسوب',
    subjectCode: 'AI',
    courseCode: 'AI 418',
    type: 'lab',
    fileName: 'AI418_Lab5_Student_Workbook.pdf',
    fileUrl: '/materials/courses/AI418_Lab5_Student_Workbook.pdf',
    fileSize: '380 KB',
    fileType: 'pdf',
    description: 'Hands-on lab workbook for usability testing and heuristics.',
  },
  {
    id: 'mat-ai418-lab7',
    title: 'AI 418 Lab 7 Interface Evaluation',
    titleAr: 'معمل 7 تقييم واجهات المستخدم AI 418',
    subjectCode: 'AI',
    courseCode: 'AI 418',
    type: 'lab',
    fileName: 'lab 7 hci.pdf',
    fileUrl: '/materials/courses/lab 7 hci.pdf',
    fileSize: '852 KB',
    fileType: 'pdf',
    description: 'Interface evaluation and interactive prototyping lab workbook.',
  },

  // --- AI 305 (Machine Learning) ---
  {
    id: 'mat-ai305-syllabus',
    title: 'AI 305 Syllabus - Fall 2026',
    titleAr: 'خطة وتوصيف مقرر AI 305 خريف 2026',
    subjectCode: 'AI',
    courseCode: 'AI 305',
    type: 'syllabus',
    fileName: 'AI 305 Syllabus - Fall 2026.pdf',
    fileUrl: '/materials/courses/AI 305 Syllabus - Fall 2026.pdf',
    fileSize: '433 KB',
    fileType: 'pdf',
    description: 'Official ABET-aligned course syllabus for Machine Learning.',
  },
  {
    id: 'mat-ai305-w1',
    title: 'AI 305 Week 1: Introduction to Machine Learning',
    titleAr: 'المحاضرة 1: مقدمة في تعلم الآلة',
    subjectCode: 'AI',
    courseCode: 'AI 305',
    type: 'lecture',
    fileName: 'AI305-w1-Introduction.pdf',
    fileUrl: '/materials/courses/AI305-w1-Introduction.pdf',
    fileSize: '2.2 MB',
    fileType: 'pdf',
    description: 'Foundations of ML: supervised vs unsupervised learning.',
  },
  {
    id: 'mat-ai305-w2',
    title: 'AI 305 Week 2: Linear Regression',
    titleAr: 'المحاضرة 2: الانحدار الخطي',
    subjectCode: 'AI',
    courseCode: 'AI 305',
    type: 'lecture',
    fileName: 'AI305-w2-Linear Regression_updated.pdf',
    fileUrl: '/materials/courses/AI305-w2-Linear Regression_updated.pdf',
    fileSize: '2.6 MB',
    fileType: 'pdf',
    description: 'Ordinary least squares, gradient descent, and cost function minimization.',
  },
  {
    id: 'mat-ai305-w3',
    title: 'AI 305 Week 3: Classification & Logistic Regression',
    titleAr: 'المحاضرة 3: التصنيف والانحدار اللوجستي',
    subjectCode: 'AI',
    courseCode: 'AI 305',
    type: 'lecture',
    fileName: 'AI305-w3-Classification and Logistic Regression-updated.pdf',
    fileUrl: '/materials/courses/AI305-w3-Classification and Logistic Regression-updated.pdf',
    fileSize: '843 KB',
    fileType: 'pdf',
    description: 'Binary and multi-class classification and decision boundaries.',
  },
  {
    id: 'mat-ai305-w4',
    title: 'AI 305 Week 4: Tree-based Methods & Random Forests',
    titleAr: 'المحاضرة 4: خوارزميات الأشجار والغابات العشوائية',
    subjectCode: 'AI',
    courseCode: 'AI 305',
    type: 'lecture',
    fileName: 'AI305-w4-Tree-based methods-updated.pdf',
    fileUrl: '/materials/courses/AI305-w4-Tree-based methods-updated.pdf',
    fileSize: '1.4 MB',
    fileType: 'pdf',
    description: 'Decision trees, information gain, pruning, and ensemble learning.',
  },
  {
    id: 'mat-ai305-midterm-guide',
    title: 'AI 305 Midterm Guide (Bilingual EN/AR)',
    titleAr: 'دليل مراجعة منتصف الفصل AI 305 ثنائي اللغة',
    subjectCode: 'AI',
    courseCode: 'AI 305',
    type: 'exam_guide',
    fileName: 'AI305_Final_Midterm_Guide_EN_AR.pdf',
    fileUrl: '/materials/courses/AI305_Final_Midterm_Guide_EN_AR.pdf',
    fileSize: '465 KB',
    fileType: 'pdf',
    description: 'Comprehensive review guide with bilingual summaries and formulas.',
  },
  {
    id: 'mat-ai305-svm',
    title: 'AI 305 SVM Complete Theoretical & Practical Guide',
    titleAr: 'الدليل الشامل لخوارزمية SVM في تعلم الآلة',
    subjectCode: 'AI',
    courseCode: 'AI 305',
    type: 'notes',
    fileName: 'SVM_Complete_Guide_AI305.pdf',
    fileUrl: '/materials/courses/SVM_Complete_Guide_AI305.pdf',
    fileSize: '316 KB',
    fileType: 'pdf',
    description: 'Support Vector Machines, kernel trick, hyperplane optimization.',
  },
  {
    id: 'mat-ai305-summary',
    title: 'AI 305 Detailed Course Summary Notes',
    titleAr: 'ملخص شامل ومفصل لمقرر تعلم الآلة',
    subjectCode: 'AI',
    courseCode: 'AI 305',
    type: 'notes',
    fileName: 'AI305_Summary_Detailed.pdf',
    fileUrl: '/materials/courses/AI305_Summary_Detailed.pdf',
    fileSize: '90 KB',
    fileType: 'pdf',
    description: 'High-yield conceptual summary for rapid revision.',
  },
  {
    id: 'mat-ai305-lab9',
    title: 'AI 305 Lab 9 Python Notebook',
    titleAr: 'معمل 9 دفتر بايثون العملي AI 305',
    subjectCode: 'AI',
    courseCode: 'AI 305',
    type: 'lab',
    fileName: 'AI305_Lab9-TODOs.ipynb',
    fileUrl: '/materials/courses/AI305_Lab9-TODOs.ipynb',
    fileSize: '230 KB',
    fileType: 'ipynb',
    description: 'Jupyter notebook template with hands-on ML implementation exercises.',
  },

  // --- AI 361 (Digital Image Processing) ---
  {
    id: 'mat-ai361-ch3-slides',
    title: 'AI 361 Ch 3: Matrix Operations on Digital Images (PPTX)',
    titleAr: 'سلايدات AI 361 الفصل 3: عمليات المصفوفات على الصور',
    subjectCode: 'AI',
    courseCode: 'AI 361',
    type: 'slides',
    fileName: '04_AI361-ImageProcessing_Ch3_Matrix-Operations-on-Digital-Images_v2.pptx',
    fileUrl: '/materials/courses/04_AI361-ImageProcessing_Ch3_Matrix-Operations-on-Digital-Images_v2.pptx',
    fileSize: '17.6 MB',
    fileType: 'pptx',
    description: 'Official slide deck for digital image matrix transformations and kernels.',
  },
  {
    id: 'mat-ai361-ch4-slides',
    title: 'AI 361 Ch 4: Spatial Domain Enhancements (PPTX)',
    titleAr: 'سلايدات AI 361 الفصل 4: تحسين الصور في المجال المكاني',
    subjectCode: 'AI',
    courseCode: 'AI 361',
    type: 'slides',
    fileName: '05_AI361-ImageProcessing_Ch4_Spatial-Domain-Enhancements_Intensity-Transformations_v1-[OLD].pptx',
    fileUrl: '/materials/courses/05_AI361-ImageProcessing_Ch4_Spatial-Domain-Enhancements_Intensity-Transformations_v1-[OLD].pptx',
    fileSize: '11.3 MB',
    fileType: 'pptx',
    description: 'Intensity transformations, histogram equalization, spatial filtering.',
  },
  {
    id: 'mat-ai361-ch5-slides',
    title: 'AI 361 Ch 5: Geometric Transformations (PPTX)',
    titleAr: 'سلايدات AI 361 الفصل 5: التحويلات الهندسية للصور',
    subjectCode: 'AI',
    courseCode: 'AI 361',
    type: 'slides',
    fileName: '06_AI361-ImageProcessing_Ch5_Spatial-Domain-Enhancements_Geometric-Transformations_v3.pptx',
    fileUrl: '/materials/courses/06_AI361-ImageProcessing_Ch5_Spatial-Domain-Enhancements_Geometric-Transformations_v3.pptx',
    fileSize: '5.4 MB',
    fileType: 'pptx',
    description: 'Affine transformations, interpolation, and geometric warping.',
  },
  {
    id: 'mat-ai361-quiz-notes',
    title: 'AI 361 Quiz Notes Ch 3–5 (30 Pages)',
    titleAr: 'مذكرة اختبار AI 361 الفصول 3-5 (30 صفحة)',
    subjectCode: 'AI',
    courseCode: 'AI 361',
    type: 'notes',
    fileName: 'AI361_Quiz_Notes_Ch3-5_30pages.pdf',
    fileUrl: '/materials/courses/AI361_Quiz_Notes_Ch3-5_30pages.pdf',
    fileSize: '4.7 MB',
    fileType: 'pdf',
    description: 'Extensive worked problems, matrix computations, and exam review.',
  },

  // --- MATH 303 (Numerical Analysis & Methods) ---
  {
    id: 'mat-math303-taylor',
    title: 'MATH 303: Taylor Polynomials & Series',
    titleAr: 'رياضيات 303: متسلسلات وكثيرات حدود تيلور',
    subjectCode: 'MATH',
    courseCode: 'MATH 303',
    type: 'lecture',
    fileName: '1.1 Taylor Poly_SEr.pdf',
    fileUrl: '/materials/courses/1.1 Taylor Poly_SEr.pdf',
    fileSize: '998 KB',
    fileType: 'pdf',
    description: 'Taylor polynomial approximations and remainder theorem.',
  },
  {
    id: 'mat-math303-errors',
    title: 'MATH 303: Round-off Errors & Machine Precision',
    titleAr: 'رياضيات 303: أخطاء التقريب ودقة الآلة',
    subjectCode: 'MATH',
    courseCode: 'MATH 303',
    type: 'lecture',
    fileName: '1.2 Round off Errors.pdf',
    fileUrl: '/materials/courses/1.2 Round off Errors.pdf',
    fileSize: '1.4 MB',
    fileType: 'pdf',
    description: 'Floating point arithmetic, truncation and round-off error propagation.',
  },
  {
    id: 'mat-math303-bisection',
    title: 'MATH 303: Bisection Root-Finding Method',
    titleAr: 'رياضيات 303: طريقة تنصيف الفترات لإيجاد الجذور',
    subjectCode: 'MATH',
    courseCode: 'MATH 303',
    type: 'lecture',
    fileName: '2.1 Bisection method.pdf',
    fileUrl: '/materials/courses/2.1 Bisection method.pdf',
    fileSize: '1.3 MB',
    fileType: 'pdf',
    description: 'Bracketing methods, convergence rates, and error bounds.',
  },
  {
    id: 'mat-math303-fixedpoint',
    title: 'MATH 303: Fixed Point Iteration',
    titleAr: 'رياضيات 303: طريقة النقطة الثابتة',
    subjectCode: 'MATH',
    courseCode: 'MATH 303',
    type: 'lecture',
    fileName: '2.2 fixedpoint.pdf',
    fileUrl: '/materials/courses/2.2 fixedpoint.pdf',
    fileSize: '1.5 MB',
    fileType: 'pdf',
    description: 'Contraction mapping theorem and iteration convergence criteria.',
  },
  {
    id: 'mat-math303-newton',
    title: 'MATH 303: Newton-Raphson & Secant Methods',
    titleAr: 'رياضيات 303: طريقة نيوتن رافسون وطريقة القاطع',
    subjectCode: 'MATH',
    courseCode: 'MATH 303',
    type: 'lecture',
    fileName: '2.3 Newton _Sec_false.pdf',
    fileUrl: '/materials/courses/2.3 Newton _Sec_false.pdf',
    fileSize: '756 KB',
    fileType: 'pdf',
    description: 'Quadratic convergence of Newton-Raphson method and secant approximation.',
  },
  {
    id: 'mat-math303-lagrange',
    title: 'MATH 303: Lagrange Interpolation Polynomials',
    titleAr: 'رياضيات 303: كثيرات حدود لاغرانج للاستيفاء',
    subjectCode: 'MATH',
    courseCode: 'MATH 303',
    type: 'lecture',
    fileName: '3.1 Lagrange Polynomial.pdf',
    fileUrl: '/materials/courses/3.1 Lagrange Polynomial.pdf',
    fileSize: '1.4 MB',
    fileType: 'pdf',
    description: 'Polynomial interpolation formulas, error terms, and Chebyshev nodes.',
  },
  {
    id: 'mat-math303-linear-sys-3',
    title: 'MATH 303: Solving Linear Systems (Part 3)',
    titleAr: 'رياضيات 303: حل منظومات المعادلات الخطية (الجزء 3)',
    subjectCode: 'MATH',
    courseCode: 'MATH 303',
    type: 'lecture',
    fileName: 'section7.3part3_Solving Linear System.pdf',
    fileUrl: '/materials/courses/section7.3part3_Solving Linear System.pdf',
    fileSize: '456 KB',
    fileType: 'pdf',
    description: 'Gaussian elimination, pivoting strategies, and LU factorization.',
  },
  {
    id: 'mat-math303-linear-sys-4',
    title: 'MATH 303: Solving Linear Systems (Part 4)',
    titleAr: 'رياضيات 303: حل منظومات المعادلات الخطية (الجزء 4)',
    subjectCode: 'MATH',
    courseCode: 'MATH 303',
    type: 'lecture',
    fileName: 'section7.3part4_Solving Linear System.pdf',
    fileUrl: '/materials/courses/section7.3part4_Solving Linear System.pdf',
    fileSize: '173 KB',
    fileType: 'pdf',
    description: 'Iterative techniques: Jacobi and Gauss-Seidel convergence.',
  },
  {
    id: 'mat-math303-exam-sol',
    title: 'MATH 303: Exam Solution Set Q4',
    titleAr: 'رياضيات 303: حلول نموذجية لأسئلة الاختبار',
    subjectCode: 'MATH',
    courseCode: 'MATH 303',
    type: 'exam_guide',
    fileName: 'Q4 math 303 sol..pdf',
    fileUrl: '/materials/courses/Q4 math 303 sol..pdf',
    fileSize: '544 KB',
    fileType: 'pdf',
    description: 'Step-by-step solutions for numerical methods exam questions.',
  },

  // --- Official UPM Study Plans & Handbooks across University ---
  {
    id: 'mat-plan-ai',
    title: 'UPM Artificial Intelligence Official Program Brochure',
    titleAr: 'دليل برنامج الذكاء الاصطناعي الرسمي UPM',
    subjectCode: 'AI',
    type: 'handbook',
    fileName: 'AI_Program_Brochure.pdf',
    fileUrl: '/materials/official_plans/AI_Program_Brochure.pdf',
    fileSize: '1.3 MB',
    fileType: 'pdf',
    description: 'Official degree requirements, program educational objectives, and courses.',
  },
  {
    id: 'mat-plan-se-brochure',
    title: 'UPM Software Engineering Program Brochure (AY 2025/26)',
    titleAr: 'دليل برنامج هندسة البرمجيات UPM',
    subjectCode: 'SE',
    type: 'handbook',
    fileName: 'SE_Program_Brochure_AY2025_26.pdf',
    fileUrl: '/materials/official_plans/SE_Program_Brochure_AY2025_26.pdf',
    fileSize: '630 KB',
    fileType: 'pdf',
    description: 'Software Engineering curriculum structure, tracks, and degree roadmap.',
  },
  {
    id: 'mat-plan-se-bulletin',
    title: 'UPM Software Engineering Academic Bulletin',
    titleAr: 'النشرة الأكاديمية لبرنامج هندسة البرمجيات UPM',
    subjectCode: 'SE',
    type: 'handbook',
    fileName: 'SE_Program_Bulletin_AY2025_26.pdf',
    fileUrl: '/materials/official_plans/SE_Program_Bulletin_AY2025_26.pdf',
    fileSize: '1.0 MB',
    fileType: 'pdf',
    description: 'Complete academic regulations, course catalog, and prerequisites for SE.',
  },
  {
    id: 'mat-plan-fc-plan',
    title: 'UPM Forensic Computing & Cyber Security Official Study Plan',
    titleAr: 'الخطة الدراسية الرسمية للأمن السيبراني والتحقيق الجنائي الرقمي',
    subjectCode: 'FC',
    type: 'study_plan',
    fileName: 'FC_Current_Study_Plan.pdf',
    fileUrl: '/materials/official_plans/FC_Current_Study_Plan.pdf',
    fileSize: '188 KB',
    fileType: 'pdf',
    description: 'Level-by-level study plan for Cybersecurity & Digital Forensics.',
  },
  {
    id: 'mat-plan-fc-handbook',
    title: 'UPM Forensic Computing & Cyber Security Program Handbook',
    titleAr: 'دليل الطالب لبرنامج الأمن السيبراني والتحقيق الجنائي الرقمي',
    subjectCode: 'FC',
    type: 'handbook',
    fileName: 'FC_Program_Handbook_v3_New.pdf',
    fileUrl: '/materials/official_plans/FC_Program_Handbook_v3_New.pdf',
    fileSize: '651 KB',
    fileType: 'pdf',
    description: 'Accreditation guide, career pathways, and curriculum details.',
  },
  {
    id: 'mat-plan-ee-desc',
    title: 'UPM Electrical Engineering Course Descriptions',
    titleAr: 'توصيف مقررات الهندسة الكهربائية UPM',
    subjectCode: 'EE',
    type: 'handbook',
    fileName: 'EE_Course_Description.pdf',
    fileUrl: '/materials/official_plans/EE_Course_Description.pdf',
    fileSize: '108 KB',
    fileType: 'pdf',
    description: 'Detailed course syllabus catalog for all Electrical Engineering subjects.',
  },
  {
    id: 'mat-plan-ce-desc',
    title: 'UPM Civil Engineering Course Descriptions',
    titleAr: 'توصيف مقررات الهندسة المدنية UPM',
    subjectCode: 'CE',
    type: 'handbook',
    fileName: 'CE_Course_Description.pdf',
    fileUrl: '/materials/official_plans/CE_Course_Description.pdf',
    fileSize: '138 KB',
    fileType: 'pdf',
    description: 'Comprehensive descriptions and syllabi for Civil Engineering courses.',
  },
  {
    id: 'mat-plan-ae-desc',
    title: 'UPM Architectural Engineering Course Descriptions',
    titleAr: 'توصيف مقررات الهندسة المعمارية UPM',
    subjectCode: 'AE',
    type: 'handbook',
    fileName: 'AE_Course_Description.pdf',
    fileUrl: '/materials/official_plans/AE_Course_Description.pdf',
    fileSize: '121 KB',
    fileType: 'pdf',
    description: 'Complete course outlines for Architectural Engineering.',
  },
  {
    id: 'mat-plan-intd-handbook',
    title: 'UPM Interior Design Engineering Program Handbook',
    titleAr: 'دليل برنامج هندسة التصميم الداخلي UPM',
    subjectCode: 'INTD',
    type: 'handbook',
    fileName: 'INTD_Program_Handbook.pdf',
    fileUrl: '/materials/official_plans/INTD_Program_Handbook.pdf',
    fileSize: '655 KB',
    fileType: 'pdf',
    description: 'Program handbook for Interior Design Engineering.',
  },
  {
    id: 'mat-plan-acct-desc',
    title: 'UPM Accounting Course Descriptions',
    titleAr: 'توصيف مقررات المحاسبة UPM',
    subjectCode: 'ACCT',
    type: 'handbook',
    fileName: 'ACCT_Course_Description.pdf',
    fileUrl: '/materials/official_plans/ACCT_Course_Description.pdf',
    fileSize: '208 KB',
    fileType: 'pdf',
    description: 'Course catalog for Accounting program.',
  },
  {
    id: 'mat-plan-fin-desc',
    title: 'UPM Finance Course Descriptions',
    titleAr: 'توصيف مقررات المالية UPM',
    subjectCode: 'FIN',
    type: 'handbook',
    fileName: 'FIN_Course_Description.pdf',
    fileUrl: '/materials/official_plans/FIN_Course_Description.pdf',
    fileSize: '229 KB',
    fileType: 'pdf',
    description: 'Course catalog for Finance program.',
  },
];

class AcademicMaterialsService {
  private materials: AcademicMaterial[] = [...STATIC_ACADEMIC_MATERIALS];
  private cachedSubjects: SubjectSummary[] | null = null;

  /**
   * Discovers all available academic subjects dynamically across the portal.
   */
  public getAllSubjects(): SubjectSummary[] {
    if (this.cachedSubjects) return this.cachedSubjects;
    const courses = getAllCourses();
    const subjectMap = new Map<string, { code: string; name: string; courseCount: number; category: SubjectSummary['category'] }>();

    // 1. Load from known base department options
    for (const opt of BASE_DEPARTMENT_OPTIONS) {
      const code = opt.code.toUpperCase();
      let category: SubjectSummary['category'] = 'Business & Other';
      if (ENGINEERING_CODES.has(code)) category = 'Engineering';
      else if (COMPUTING_CODES.has(code)) category = 'Computing';
      else if (SCIENCE_PREP_CODES.has(code)) category = 'Science & Prep';
      else if (CORE_GEN_ED_CODES.has(code)) category = 'General Education';

      subjectMap.set(code, {
        code,
        name: opt.name,
        courseCount: 0,
        category,
      });
    }

    // 2. Count real courses in catalog
    for (const course of courses) {
      const dept = (course.department || course.courseCode.split(' ')[0] || 'GEN').toUpperCase();
      if (!subjectMap.has(dept)) {
        const name = KNOWN_DEPARTMENT_NAMES[dept] || `${dept} Department`;
        let category: SubjectSummary['category'] = 'Business & Other';
        if (ENGINEERING_CODES.has(dept)) category = 'Engineering';
        else if (COMPUTING_CODES.has(dept)) category = 'Computing';
        else if (SCIENCE_PREP_CODES.has(dept)) category = 'Science & Prep';
        else if (CORE_GEN_ED_CODES.has(dept)) category = 'General Education';

        subjectMap.set(dept, { code: dept, name, courseCount: 0, category });
      }
      subjectMap.get(dept)!.courseCount += 1;
    }

    // 3. Assemble with materials count
    const result: SubjectSummary[] = [];
    for (const item of subjectMap.values()) {
      const matCount = this.getMaterialsForSubject(item.code).length;
      result.push({
        code: item.code,
        name: item.name,
        category: item.category,
        courseCount: item.courseCount,
        materialsCount: matCount,
      });
    }

    // Sort by Category then Code
    const order: Record<SubjectSummary['category'], number> = {
      Computing: 1,
      Engineering: 2,
      'Science & Prep': 3,
      'General Education': 4,
      'Business & Other': 5,
    };

    this.cachedSubjects = result.sort((a, b) => {
      const catDiff = order[a.category] - order[b.category];
      if (catDiff !== 0) return catDiff;
      return a.code.localeCompare(b.code);
    });
    return this.cachedSubjects;
  }

  /**
   * Retrieves all static materials for a subject code (e.g. 'AI', 'MATH', 'SE').
   */
  public getMaterialsForSubject(deptCode: string): AcademicMaterial[] {
    const code = deptCode.trim().toUpperCase();
    return this.materials.filter((m) => m.subjectCode.toUpperCase() === code);
  }

  /**
   * Retrieves all materials for a specific course code (e.g. 'AI 418', 'AI 305', 'MATH 303').
   */
  public getMaterialsForCourse(courseCode: string): AcademicMaterial[] {
    const cleanCode = courseCode.trim().toUpperCase().replace(/\s+/g, ' ');
    return this.materials.filter((m) => {
      if (!m.courseCode) return false;
      const mCode = m.courseCode.toUpperCase().replace(/\s+/g, ' ');
      return mCode === cleanCode;
    });
  }

  /**
   * Searches across all materials by query (course code, title, topic, or keyword).
   */
  public searchMaterials(query: string): AcademicMaterial[] {
    const q = query.trim().toLowerCase();
    if (!q) return this.materials;

    const terms = q.split(/\s+/).filter(Boolean);

    return this.materials.filter((item) => {
      const haystack = [
        item.title,
        item.titleAr || '',
        item.courseCode || '',
        item.subjectCode,
        item.type,
        item.description || '',
        item.fileName,
      ]
        .join(' ')
        .toLowerCase();

      return terms.every((term) => haystack.includes(term));
    });
  }

  /**
   * Universal downloader for any material.
   * If a static file exists, triggers direct download.
   * If not, dynamically synthesizes academic content (Syllabus/Handout/Study Plan) and downloads it.
   */
  public async downloadMaterial(material: AcademicMaterial): Promise<boolean> {
    try {
      if (material.fileUrl) {
        // Direct download via simulated anchor click
        const link = document.createElement('a');
        link.href = material.fileUrl;
        link.download = material.fileName;
        link.target = '_blank';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        return true;
      }

      // Generate dynamic content
      const content = material.contentGenerator ? material.contentGenerator() : this.generateDefaultContent(material);
      const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = material.fileName.endsWith('.md') ? material.fileName : `${material.fileName}.md`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      return true;
    } catch (err) {
      console.error('Download failed:', err);
      return false;
    }
  }

  /**
   * Automatically locates or synthesizes a course syllabus and downloads it.
   */
  public async downloadCourseSyllabus(courseCode: string): Promise<{ success: boolean; material: AcademicMaterial }> {
    const clean = courseCode.trim().toUpperCase().replace(/\s+/g, ' ');
    const existing = this.getMaterialsForCourse(clean).find((m) => m.type === 'syllabus');

    if (existing && existing.fileUrl) {
      await this.downloadMaterial(existing);
      return { success: true, material: existing };
    }

    // Synthesize official syllabus on-the-fly for any course in university catalog
    const allCourses = getAllCourses();
    const course = allCourses.find((c) => c.courseCode.toUpperCase() === clean);

    const generated: AcademicMaterial = {
      id: `gen-syl-${clean.replace(/\s+/g, '-')}`,
      title: `${clean} Official Course Syllabus`,
      titleAr: `توصيف وخطة مقرر ${clean} الرسمي`,
      subjectCode: clean.split(' ')[0],
      courseCode: clean,
      type: 'syllabus',
      fileName: `${clean.replace(/\s+/g, '_')}_Official_Syllabus.md`,
      fileType: 'generated',
      fileSize: '15 KB',
      description: `Official academic syllabus, weekly lecture plan, prerequisites, and evaluation scheme for ${clean}.`,
      contentGenerator: () => this.generateSyllabusDocument(course, clean),
    };

    // Cache in materials list so user can see it in HUD
    this.materials.push(generated);
    await this.downloadMaterial(generated);
    return { success: true, material: generated };
  }

  /**
   * Downloads official study plan for any department.
   */
  public async downloadStudyPlan(deptCode: string): Promise<{ success: boolean; material: AcademicMaterial }> {
    const dept = deptCode.trim().toUpperCase();
    const existing = this.materials.find(
      (m) => m.subjectCode.toUpperCase() === dept && (m.type === 'study_plan' || m.type === 'handbook')
    );

    if (existing && existing.fileUrl) {
      await this.downloadMaterial(existing);
      return { success: true, material: existing };
    }

    const plan = studyPlans.find((p) => p.majorCode.toUpperCase() === dept);
    const deptName = KNOWN_DEPARTMENT_NAMES[dept] || dept;

    const generated: AcademicMaterial = {
      id: `gen-plan-${dept}`,
      title: `${deptName} (${dept}) Degree Study Plan`,
      titleAr: `الخطة الدراسية لتخصص ${deptName}`,
      subjectCode: dept,
      type: 'study_plan',
      fileName: `${dept}_Degree_Study_Plan_UPM.md`,
      fileType: 'generated',
      fileSize: '24 KB',
      description: `8-semester graduation roadmap, prerequisite chain, and credit distribution for ${dept}.`,
      contentGenerator: () => this.generateStudyPlanDocument(plan, dept, deptName),
    };

    this.materials.push(generated);
    await this.downloadMaterial(generated);
    return { success: true, material: generated };
  }

  private generateDefaultContent(material: AcademicMaterial): string {
    return `# University of Prince Mugrin (UPM)
## Academic Resource: ${material.title}
**Subject:** ${material.subjectCode} | **Course:** ${material.courseCode || 'All'} | **Type:** ${material.type}

---

### Description
${material.description || 'Official academic resource attached to the UPM Student Information System.'}

### Institutional Information
- **Institution:** University of Prince Mugrin (جامعة الأمير مقرن بن عبد العزيز)
- **Academic Year:** 2026–2027
- **Verification:** Verified by College Curriculum & Assessment Committee

*Document retrieved via UPM Voice AI Academic Agent.*
`;
  }

  private generateSyllabusDocument(course: Course | undefined, courseCode: string): string {
    const dept = course?.department || courseCode.split(' ')[0];
    const title = course?.courseName || `${courseCode} Academic Course`;
    const credits = course?.credits || 3;
    const sectionsCount = course?.sections.length || 0;

    return `# University of Prince Mugrin (UPM)
## College of Computing & Information Technology / College of Engineering
### Course Syllabus: ${courseCode} – ${title}

---

### 1. General Course Information
- **Course Code:** ${courseCode}
- **Course Title:** ${title}
- **Department:** ${dept} (${KNOWN_DEPARTMENT_NAMES[dept] || dept})
- **Credit Hours:** ${credits} Credit Hours
- **Term:** Fall 2026 / Spring 2027
- **Offered Sections:** ${sectionsCount} sections currently open for registration

### 2. Course Description & Learning Objectives
This course provides comprehensive instruction in ${title}, blending theoretical foundations with practical applications aligned with ABET Student Outcomes (SO1 & SO3).

#### Student Learning Outcomes (SLOs):
1. **SLO 1:** Demonstrate a solid understanding of fundamental principles and theoretical frameworks in ${courseCode}.
2. **SLO 2:** Analyze complex engineering and computational problems and formulate algorithmic and empirical solutions.
3. **SLO 3:** Design, implement, and evaluate systems or processes that satisfy specified academic and industrial requirements.
4. **SLO 4:** Communicate technical findings effectively in written and oral presentations.

### 3. Weekly Topical Outline
| Week | Topics & Lecture Focus | Lab / Practical Activity |
|:---|:---|:---|
| Week 1 | Introduction, Course Overview, Syllabus Review | Development Environment Setup |
| Week 2 | Core Theoretical Foundations & Principles | Lab 1: Foundational Practice |
| Week 3 | Problem Analysis & Formal Specifications | Lab 2: Formative Exercises |
| Week 4 | Architectural Frameworks & Core Algorithms | Lab 3: Algorithmic Implementation |
| Week 5 | Design Patterns & Practical Methodologies | Lab 4: Hands-on Case Studies |
| Week 6 | Midterm Review & Collaborative Synthesis | Midterm Exam Revision |
| Week 7 | **Midterm Examination** | Midterm Debrief & Feedback |
| Week 8 | Advanced Methodologies & Special Topics | Lab 5: Intermediate Applications |
| Week 9 | System Optimization & Empirical Evaluation | Lab 6: Performance Benchmarking |
| Week 10 | Security, Ethics, and Professional Practice | Lab 7: Case Study Review |
| Week 11 | Industrial Applications & Current Innovations | Lab 8: Advanced Implementation |
| Week 12 | Project Presentations & Final Comprehensive Review | Capstone Project Demos |

### 4. Grading Criteria & Assessment Scheme
- **Assignments & Lab Reports:** 20%
- **Quizzes & Continuous Assessment:** 15%
- **Midterm Examination:** 25%
- **Course Capstone Project:** 15%
- **Final Examination:** 25%
- **Total:** 100%

### 5. Recommended References & Textbook
- Main Course Textbook: *Standard Curriculum Reference in ${dept}*, Pearson / McGraw-Hill.
- Digital Library & SIS Portal: Available 24/7 via UPM Blackboard and SIS Portal.

---
*Generated by UPM Voice AI Academic Assistant for Student Portal Services.*
`;
  }

  private generateStudyPlanDocument(plan: any, dept: string, deptName: string): string {
    const totalCredits = plan?.statedCredits || 132;
    const levels = plan?.levels || [];

    let levelsTable = '';
    if (levels.length > 0) {
      levelsTable = levels
        .map((lvl: any, idx: number) => {
          const reqs = lvl.requirements || [];
          const rows = reqs
            .map((r: any) => `  - **${r.courseCode}** (${r.courseTitle}) – ${r.credits} Credits`)
            .join('\n');
          return `#### Level ${idx + 1} (${lvl.credits} Credits)\n${rows}`;
        })
        .join('\n\n');
    } else {
      levelsTable = 'Degree requirements structured across 8 academic levels (132 Total Credits).';
    }

    return `# University of Prince Mugrin (UPM)
## Official Degree Study Plan
### Major: ${deptName} (${dept})
**Total Required Credits:** ${totalCredits} Credit Hours | **Degree:** Bachelor of Science (B.Sc.)

---

### Program Overview
The ${deptName} program at the University of Prince Mugrin prepares students for leadership in industry, research, and technical innovation through an accredited curriculum conforming to national (NCAAA) and international (ABET) standards.

### Degree Curriculum by Academic Level

${levelsTable}

### Academic Policies & Regulations
- **Minimum Enrolled Credits per Regular Semester:** 12 Credits.
- **Maximum Enrolled Credits per Regular Semester:** 18 Credits (11 Credits for Academic Probation / GPA < 2.00).
- **Prerequisites Policy:** All prerequisite courses must be completed with grade 'D' or above prior to enrolling in subsequent coursework.

---
*Retrieved and generated via UPM Student Voice AI Assistant.*
`;
  }
}

export const academicMaterialsService = new AcademicMaterialsService();
