import type { StudentTranscript, TranscriptCourse, TranscriptTerm, CoursePlanStatus, Transcript } from '../types/transcript';
import type { Course, EnrolledSection } from '../types/course';
import { normalizeCourseCode } from '../utils/studyPlan';

const TRANSCRIPT_STORAGE_PREFIX = 'upm_transcript_';

export const DEMO_TRANSCRIPTS: Record<string, StudentTranscript> = {
  // Official Electrical Engineering Transcript for Tariq Al-Mansoor
  '4310001': {
    studentId: '4310001',
    studentName: 'Tariq Al-Mansoor',
    major: 'Electrical Engineering',
    department: 'EE',
    college: 'College of Engineering',
    degree: 'Bachelor of Science in Electrical Engineering',
    admitTerm: 'Fall 2022-2023',
    academicStanding: 'Good Standing',
    cumulativeGpa: 3.01,
    totalCreditsEarned: 86,
    terms: [
      {
        termId: 'prep-2022-fall',
        termName: 'Acad Year 2022 - 2023 Fall',
        academicYear: 'Preparatory Year',
        level: 1,
        termGpa: 3.50,
        termCreditsEarned: 12,
        courses: [
          { courseCode: 'ENGL 001', courseTitle: 'Preparatory English  I', credits: 4, grade: 'B+', points: 3.5, term: 'Acad Year 2022 - 2023 Fall', status: 'Passed' },
          { courseCode: 'MATH 001', courseTitle: 'Preparatory Year Mathematics I (Science )', credits: 4, grade: 'A+', points: 4.0, term: 'Acad Year 2022 - 2023 Fall', status: 'Passed' },
          { courseCode: 'ENGL 002', courseTitle: 'Preparatory English II', credits: 4, grade: 'B', points: 3.0, term: 'Acad Year 2022 - 2023 Fall', status: 'Passed' },
        ],
      },
      {
        termId: 'prep-2022-spring',
        termName: 'Acad Year 2022 - 2023 Spring',
        academicYear: 'Preparatory Year',
        level: 2,
        termGpa: 3.30,
        termCreditsEarned: 15,
        courses: [
          { courseCode: 'ENGL 003', courseTitle: 'Preparatory English III', credits: 4, grade: 'B', points: 3.0, term: 'Acad Year 2022 - 2023 Spring', status: 'Passed' },
          { courseCode: 'MATH 002', courseTitle: 'Preparatory Math for Science II', credits: 4, grade: 'A', points: 3.75, term: 'Acad Year 2022 - 2023 Spring', status: 'Passed' },
          { courseCode: 'PCS 001', courseTitle: 'Preparatory Computer Skills', credits: 3, grade: 'B+', points: 3.5, term: 'Acad Year 2022 - 2023 Spring', status: 'Passed' },
          { courseCode: 'ENGL 004', courseTitle: 'Preparatory English IV', credits: 4, grade: 'B', points: 3.0, term: 'Acad Year 2022 - 2023 Spring', status: 'Passed' },
        ],
      },
      {
        termId: 'prep-2023-fall',
        termName: 'Acad Year 2023 - 2024 Fall',
        academicYear: 'Preparatory Year',
        level: 3,
        termGpa: 3.00,
        termCreditsEarned: 4,
        courses: [
          { courseCode: 'ENGL 005', courseTitle: 'Preparatory English V', credits: 4, grade: 'B', points: 3.0, term: 'Acad Year 2023 - 2024 Fall', status: 'Passed' },
        ],
      },
      {
        termId: 'ug-2023-fall',
        termName: 'Acad Year 2023 - 2024 Fall',
        academicYear: 'Year 1',
        level: 1,
        termGpa: 3.80,
        termCreditsEarned: 10,
        courses: [
          { courseCode: 'GIAS 102', courseTitle: 'Arabic Language Skills', credits: 3, grade: 'A+', points: 4.0, term: 'Acad Year 2023 - 2024 Fall', status: 'Passed' },
          { courseCode: 'GIAS 221', courseTitle: 'Prophet Mohamed (PBUH) Biography', credits: 3, grade: 'A+', points: 4.0, term: 'Acad Year 2023 - 2024 Fall', status: 'Passed' },
          { courseCode: 'MATH 101', courseTitle: 'Calculus I', credits: 4, grade: 'B+', points: 3.5, term: 'Acad Year 2023 - 2024 Fall', status: 'Passed' },
        ],
      },
      {
        termId: 'ug-2023-spring',
        termName: 'Acad Year 2023 - 2024 Spring',
        academicYear: 'Year 1',
        level: 2,
        termGpa: 2.17,
        termCreditsEarned: 18,
        courses: [
          { courseCode: 'CHEM 101', courseTitle: 'General Chemistry', credits: 4, grade: 'B', points: 3.0, term: 'Acad Year 2023 - 2024 Spring', status: 'Passed' },
          { courseCode: 'CS 141', courseTitle: 'Introduction to Computing for Engineers', credits: 3, grade: 'C+', points: 2.5, term: 'Acad Year 2023 - 2024 Spring', status: 'Passed' },
          { courseCode: 'ENGL 101', courseTitle: 'First Year Composition', credits: 3, grade: 'C+', points: 2.5, term: 'Acad Year 2023 - 2024 Spring', status: 'Passed' },
          { courseCode: 'MATH 102', courseTitle: 'Calculus II', credits: 4, grade: 'C', points: 2.0, term: 'Acad Year 2023 - 2024 Spring', status: 'Passed' },
          { courseCode: 'PHYS 101', courseTitle: 'General Physics I', credits: 4, grade: 'D', points: 1.0, term: 'Acad Year 2023 - 2024 Spring', status: 'Passed' },
        ],
      },
      {
        termId: 'ug-2024-fall',
        termName: 'Acad Year 2024 - 2025 Fall',
        academicYear: 'Year 2',
        level: 3,
        termGpa: 3.06,
        termCreditsEarned: 16,
        courses: [
          { courseCode: 'EE 111', courseTitle: 'Introduction to Programming (Python)', credits: 3, grade: 'A+', points: 4.0, term: 'Acad Year 2024 - 2025 Fall', status: 'Passed' },
          { courseCode: 'ENGL 102', courseTitle: 'Introduction to Report Writing', credits: 3, grade: 'C', points: 2.0, term: 'Acad Year 2024 - 2025 Fall', status: 'Passed' },
          { courseCode: 'GIAS 101', courseTitle: 'Islamic Culture', credits: 3, grade: 'B', points: 3.0, term: 'Acad Year 2024 - 2025 Fall', status: 'Passed' },
          { courseCode: 'MATH 201', courseTitle: 'Differential Equation', credits: 3, grade: 'A+', points: 4.0, term: 'Acad Year 2024 - 2025 Fall', status: 'Passed' },
          { courseCode: 'PHYS 102', courseTitle: 'General Physics II', credits: 4, grade: 'C+', points: 2.5, term: 'Acad Year 2024 - 2025 Fall', status: 'Passed' },
        ],
      },
      {
        termId: 'ug-2024-spring',
        termName: 'Acad Year 2024 - 2025 Spring',
        academicYear: 'Year 2',
        level: 4,
        termGpa: 3.77,
        termCreditsEarned: 12,
        courses: [
          { courseCode: 'ENGG 103', courseTitle: 'Introduction to Engineering Drawing', credits: 1, grade: 'A+', points: 4.0, term: 'Acad Year 2024 - 2025 Spring', status: 'Passed' },
          { courseCode: 'ENGG 304', courseTitle: 'Introduction to Engineering Economy', credits: 2, grade: 'A', points: 3.75, term: 'Acad Year 2024 - 2025 Spring', status: 'Passed' },
          { courseCode: 'GDMC 323', courseTitle: 'World Civilizations', credits: 3, grade: 'A', points: 3.75, term: 'Acad Year 2024 - 2025 Spring', status: 'Passed' },
          { courseCode: 'MATH 202', courseTitle: 'Calculus III', credits: 3, grade: 'A', points: 3.75, term: 'Acad Year 2024 - 2025 Spring', status: 'Passed' },
          { courseCode: 'STAT 342', courseTitle: 'Statistical Methods for Engineers', credits: 3, grade: 'A', points: 3.75, term: 'Acad Year 2024 - 2025 Spring', status: 'Passed' },
        ],
      },
      {
        termId: 'ug-2025-fall',
        termName: 'Acad Year 2025 - 2026 Fall',
        academicYear: 'Year 3',
        level: 5,
        termGpa: 2.59,
        termCreditsEarned: 14,
        courses: [
          { courseCode: 'EE 201', courseTitle: 'Electric Circuits I', credits: 3, grade: 'B', points: 3.0, term: 'Acad Year 2025 - 2026 Fall', status: 'Passed' },
          { courseCode: 'EE 203', courseTitle: 'Electric Circuits I lab', credits: 1, grade: 'A', points: 3.75, term: 'Acad Year 2025 - 2026 Fall', status: 'Passed' },
          { courseCode: 'EE 231', courseTitle: 'Logic Circuits Design', credits: 3, grade: 'B', points: 3.0, term: 'Acad Year 2025 - 2026 Fall', status: 'Passed' },
          { courseCode: 'EE 233', courseTitle: 'Logic Circuits Design Laboratory', credits: 1, grade: 'A+', points: 4.0, term: 'Acad Year 2025 - 2026 Fall', status: 'Passed' },
          { courseCode: 'ENGL 201', courseTitle: 'Technical Writing', credits: 3, grade: 'D+', points: 1.5, term: 'Acad Year 2025 - 2026 Fall', status: 'Passed' },
          { courseCode: 'MATH 204', courseTitle: 'Linear Algebra', credits: 3, grade: 'C', points: 2.0, term: 'Acad Year 2025 - 2026 Fall', status: 'Passed' },
        ],
      },
      {
        termId: 'ug-2025-spring',
        termName: 'Acad Year 2025 - 2026 Spring',
        academicYear: 'Year 3',
        level: 6,
        termGpa: 3.20,
        termCreditsEarned: 16,
        courses: [
          { courseCode: 'AI 283', courseTitle: 'Introduction to Artificial Intelligence', credits: 3, grade: 'C+', points: 2.5, term: 'Acad Year 2025 - 2026 Spring', status: 'Passed' },
          { courseCode: 'EE 202', courseTitle: 'Electric Circuits II', credits: 3, grade: 'B', points: 3.0, term: 'Acad Year 2025 - 2026 Spring', status: 'Passed' },
          { courseCode: 'EE 222', courseTitle: 'Electronic Circuits I', credits: 3, grade: 'B+', points: 3.5, term: 'Acad Year 2025 - 2026 Spring', status: 'Passed' },
          { courseCode: 'EE 224', courseTitle: 'Electronic Circuits lab1', credits: 1, grade: 'A+', points: 4.0, term: 'Acad Year 2025 - 2026 Spring', status: 'Passed' },
          { courseCode: 'ENGG 401', courseTitle: 'Engineering Management', credits: 3, grade: 'B', points: 3.0, term: 'Acad Year 2025 - 2026 Spring', status: 'Passed' },
          { courseCode: 'GSOS 214', courseTitle: 'Work and Society', credits: 3, grade: 'A', points: 3.75, term: 'Acad Year 2025 - 2026 Spring', status: 'Passed' },
        ],
      },
    ],
  },
  // AI Major Senior Transcript Record
  '441000001': {
    studentId: '441000001',
    studentName: 'Senior AI Student',
    major: 'B.Sc.In Artificial intelligenc',
    department: 'AI',
    college: 'College of Computer and Cyber Sciences',
    degree: 'B.Sc.In Artificial intelligenc (BSCAI)',
    admitTerm: 'Fall 2021-2022',
    academicStanding: 'Good Standing',
    cumulativeGpa: 3.22,
    totalCreditsEarned: 126,
    terms: [
      {
            "termId": "term-1",
            "termName": "Acad Year 2021 - 2022 Fall",
            "academicYear": "Preparatory Year",
            "level": 1,
            "termGpa": 3.22,
            "termCreditsEarned": 4,
            "courses": [
                  {
                        "courseCode": "ENGL 000",
                        "courseTitle": "English for Beginners",
                        "credits": 4,
                        "grade": "A+",
                        "points": 4.0,
                        "term": "Acad Year 2021 - 2022 Fall",
                        "status": "Passed"
                  }
            ]
      },
      {
            "termId": "term-2",
            "termName": "Acad Year 2021 - 2022 Spring",
            "academicYear": "Preparatory Year",
            "level": 2,
            "termGpa": 3.22,
            "termCreditsEarned": 12,
            "courses": [
                  {
                        "courseCode": "ENGL 001",
                        "courseTitle": "Preparatory English  I",
                        "credits": 4,
                        "grade": "A",
                        "points": 4.0,
                        "term": "Acad Year 2021 - 2022 Spring",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "ENGL 002",
                        "courseTitle": "Preparatory English II",
                        "credits": 4,
                        "grade": "A",
                        "points": 4.0,
                        "term": "Acad Year 2021 - 2022 Spring",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "MATH 001",
                        "courseTitle": "Preparatory Math for Science I",
                        "credits": 4,
                        "grade": "A",
                        "points": 4.0,
                        "term": "Acad Year 2021 - 2022 Spring",
                        "status": "Passed"
                  }
            ]
      },
      {
            "termId": "term-3",
            "termName": "Acad Year 2022 - 2023 Fall",
            "academicYear": "Preparatory Year",
            "level": 3,
            "termGpa": 3.22,
            "termCreditsEarned": 15,
            "courses": [
                  {
                        "courseCode": "ENGL 003",
                        "courseTitle": "Preparatory English III",
                        "credits": 4,
                        "grade": "A",
                        "points": 4.0,
                        "term": "Acad Year 2022 - 2023 Fall",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "ENGL 004",
                        "courseTitle": "Preparatory English IV",
                        "credits": 4,
                        "grade": "B+",
                        "points": 3.5,
                        "term": "Acad Year 2022 - 2023 Fall",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "MATH 002",
                        "courseTitle": "Preparatory Math for ScienceII",
                        "credits": 4,
                        "grade": "A",
                        "points": 4.0,
                        "term": "Acad Year 2022 - 2023 Fall",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "PCS 001",
                        "courseTitle": "Preparatory Computer Skills",
                        "credits": 3,
                        "grade": "C+",
                        "points": 3.0,
                        "term": "Acad Year 2022 - 2023 Fall",
                        "status": "Passed"
                  }
            ]
      },
      {
            "termId": "term-4",
            "termName": "Acad Year 2022 - 2023 Spring",
            "academicYear": "Year 2",
            "level": 4,
            "termGpa": 3.22,
            "termCreditsEarned": 15,
            "courses": [
                  {
                        "courseCode": "CS 111",
                        "courseTitle": "Introduction to Computing and",
                        "credits": 4,
                        "grade": "A",
                        "points": 4.0,
                        "term": "Acad Year 2022 - 2023 Spring",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "ENGL 005",
                        "courseTitle": "Preparatory English V",
                        "credits": 4,
                        "grade": "C+",
                        "points": 3.0,
                        "term": "Acad Year 2022 - 2023 Spring",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "GSOS 214",
                        "courseTitle": "Work and Society",
                        "credits": 3,
                        "grade": "A+",
                        "points": 4.0,
                        "term": "Acad Year 2022 - 2023 Spring",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "MATH 101",
                        "courseTitle": "Calculus I",
                        "credits": 4,
                        "grade": "A+",
                        "points": 4.0,
                        "term": "Acad Year 2022 - 2023 Spring",
                        "status": "Passed"
                  }
            ]
      },
      {
            "termId": "term-5",
            "termName": "Acad Year 2023 - 2024 Fall",
            "academicYear": "Year 3",
            "level": 5,
            "termGpa": 3.22,
            "termCreditsEarned": 14,
            "courses": [
                  {
                        "courseCode": "CS 112",
                        "courseTitle": "Object Oriented Programming",
                        "credits": 4,
                        "grade": "B+",
                        "points": 3.5,
                        "term": "Acad Year 2023 - 2024 Fall",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "ENGL 101",
                        "courseTitle": "First Year Composition",
                        "credits": 3,
                        "grade": "C+",
                        "points": 3.0,
                        "term": "Acad Year 2023 - 2024 Fall",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "GIAS 102",
                        "courseTitle": "Arabic Language Skills",
                        "credits": 3,
                        "grade": "A+",
                        "points": 4.0,
                        "term": "Acad Year 2023 - 2024 Fall",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "MATH 102",
                        "courseTitle": "Calculus II",
                        "credits": 4,
                        "grade": "A+",
                        "points": 4.0,
                        "term": "Acad Year 2023 - 2024 Fall",
                        "status": "Passed"
                  }
            ]
      },
      {
            "termId": "term-6",
            "termName": "Acad Year 2023 - 2024 Spring",
            "academicYear": "Year 3",
            "level": 6,
            "termGpa": 3.22,
            "termCreditsEarned": 15,
            "courses": [
                  {
                        "courseCode": "AI 372",
                        "courseTitle": "Ethics and Professionalism",
                        "credits": 2,
                        "grade": "B+",
                        "points": 3.5,
                        "term": "Acad Year 2023 - 2024 Spring",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "CS 232",
                        "courseTitle": "Computer Networks",
                        "credits": 4,
                        "grade": "A",
                        "points": 4.0,
                        "term": "Acad Year 2023 - 2024 Spring",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "MATH 204",
                        "courseTitle": "Linear Algebra",
                        "credits": 3,
                        "grade": "A",
                        "points": 4.0,
                        "term": "Acad Year 2023 - 2024 Spring",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "SE 262",
                        "courseTitle": "Software Engineering",
                        "credits": 3,
                        "grade": "C+",
                        "points": 3.0,
                        "term": "Acad Year 2023 - 2024 Spring",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "STAT 232",
                        "courseTitle": "Probability and Statistics",
                        "credits": 3,
                        "grade": "B+",
                        "points": 3.5,
                        "term": "Acad Year 2023 - 2024 Spring",
                        "status": "Passed"
                  }
            ]
      },
      {
            "termId": "term-7",
            "termName": "Acad Year 2024 - 2025 Fall",
            "academicYear": "Year 4",
            "level": 7,
            "termGpa": 3.22,
            "termCreditsEarned": 21,
            "courses": [
                  {
                        "courseCode": "AI 305",
                        "courseTitle": "Intro to Machine Learning",
                        "credits": 4,
                        "grade": "C+",
                        "points": 3.0,
                        "term": "Acad Year 2024 - 2025 Fall",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "AI 361",
                        "courseTitle": "Image Processing",
                        "credits": 4,
                        "grade": "C+",
                        "points": 3.0,
                        "term": "Acad Year 2024 - 2025 Fall",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "AI 381",
                        "courseTitle": "Artificial Intelligence I",
                        "credits": 3,
                        "grade": "C+",
                        "points": 3.0,
                        "term": "Acad Year 2024 - 2025 Fall",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "CS 351",
                        "courseTitle": "Fundamental of Database System",
                        "credits": 4,
                        "grade": "A",
                        "points": 4.0,
                        "term": "Acad Year 2024 - 2025 Fall",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "GIAS 101",
                        "courseTitle": "Islamic Culture",
                        "credits": 3,
                        "grade": "B+",
                        "points": 3.5,
                        "term": "Acad Year 2024 - 2025 Fall",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "MATH 201",
                        "courseTitle": "Differential Equation",
                        "credits": 3,
                        "grade": "A+",
                        "points": 4.0,
                        "term": "Acad Year 2024 - 2025 Fall",
                        "status": "Passed"
                  }
            ]
      },
      {
            "termId": "term-8",
            "termName": "Acad Year 2024 - 2025 Spring",
            "academicYear": "Year 4",
            "level": 8,
            "termGpa": 3.22,
            "termCreditsEarned": 21,
            "courses": [
                  {
                        "courseCode": "AI 306",
                        "courseTitle": "Data Mining",
                        "credits": 3,
                        "grade": "A",
                        "points": 4.0,
                        "term": "Acad Year 2024 - 2025 Spring",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "AI 382",
                        "courseTitle": "Artificial Intelligence II",
                        "credits": 3,
                        "grade": "A",
                        "points": 4.0,
                        "term": "Acad Year 2024 - 2025 Spring",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "AI 385",
                        "courseTitle": "Introduction to Computer Visio",
                        "credits": 4,
                        "grade": "B+",
                        "points": 3.5,
                        "term": "Acad Year 2024 - 2025 Spring",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "AI 407",
                        "courseTitle": "Introduction to Robotics",
                        "credits": 4,
                        "grade": "C+",
                        "points": 3.0,
                        "term": "Acad Year 2024 - 2025 Spring",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "AI 417",
                        "courseTitle": "Introduction Deep Learning",
                        "credits": 4,
                        "grade": "B+",
                        "points": 3.5,
                        "term": "Acad Year 2024 - 2025 Spring",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "FC 112",
                        "courseTitle": "Introduction to Cyber Security",
                        "credits": 3,
                        "grade": "A",
                        "points": 4.0,
                        "term": "Acad Year 2024 - 2025 Spring",
                        "status": "Passed"
                  }
            ]
      },
      {
            "termId": "term-9",
            "termName": "Acad Year 2024 - 2025 Summer",
            "academicYear": "Year 4",
            "level": 9,
            "termGpa": 3.22,
            "termCreditsEarned": 7,
            "courses": [
                  {
                        "courseCode": "CS 201",
                        "courseTitle": "Introduction to Discrete Syste",
                        "credits": 3,
                        "grade": "A+",
                        "points": 4.0,
                        "term": "Acad Year 2024 - 2025 Summer",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "CS 211",
                        "courseTitle": "Data Structures and Algorithms",
                        "credits": 4,
                        "grade": "A",
                        "points": 4.0,
                        "term": "Acad Year 2024 - 2025 Summer",
                        "status": "Passed"
                  }
            ]
      },
      {
            "termId": "term-10",
            "termName": "Acad Year 2025 - 2026 Fall",
            "academicYear": "Year 4",
            "level": 10,
            "termGpa": 3.22,
            "termCreditsEarned": 20,
            "courses": [
                  {
                        "courseCode": "AI 438",
                        "courseTitle": "Selected topics in Data Scienc",
                        "credits": 2,
                        "grade": "B+",
                        "points": 3.5,
                        "term": "Acad Year 2025 - 2026 Fall",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "AI 491",
                        "courseTitle": "Capstone project I",
                        "credits": 3,
                        "grade": "A",
                        "points": 4.0,
                        "term": "Acad Year 2025 - 2026 Fall",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "AI 495",
                        "courseTitle": "Advance Deep Learn for Visual",
                        "credits": 3,
                        "grade": "A",
                        "points": 4.0,
                        "term": "Acad Year 2025 - 2026 Fall",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "CS 485",
                        "courseTitle": "Bioinformatics Algorithms",
                        "credits": 3,
                        "grade": "D+",
                        "points": 3.0,
                        "term": "Acad Year 2025 - 2026 Fall",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "GHAL 222",
                        "courseTitle": "History of KSA from Foundation",
                        "credits": 3,
                        "grade": "A+",
                        "points": 4.0,
                        "term": "Acad Year 2025 - 2026 Fall",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "MATH 303",
                        "courseTitle": "Numerical Methods",
                        "credits": 3,
                        "grade": "A+",
                        "points": 4.0,
                        "term": "Acad Year 2025 - 2026 Fall",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "PHYS 111",
                        "courseTitle": "Principles of Physics",
                        "credits": 3,
                        "grade": "A",
                        "points": 4.0,
                        "term": "Acad Year 2025 - 2026 Fall",
                        "status": "Passed"
                  }
            ]
      },
      {
            "termId": "term-11",
            "termName": "Acad Year 2025 - 2026 Spring",
            "academicYear": "Year 4",
            "level": 11,
            "termGpa": 3.22,
            "termCreditsEarned": 19,
            "courses": [
                  {
                        "courseCode": "AI 312",
                        "courseTitle": "Natural Language Processing",
                        "credits": 3,
                        "grade": "A",
                        "points": 4.0,
                        "term": "Acad Year 2025 - 2026 Spring",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "AI 483",
                        "courseTitle": "Agentic AI",
                        "credits": 3,
                        "grade": "A+",
                        "points": 4.0,
                        "term": "Acad Year 2025 - 2026 Spring",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "AI 492",
                        "courseTitle": "Capstone project II",
                        "credits": 3,
                        "grade": "A",
                        "points": 4.0,
                        "term": "Acad Year 2025 - 2026 Spring",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "CS 221",
                        "courseTitle": "Fundamentals of Operating Syst",
                        "credits": 4,
                        "grade": "C+",
                        "points": 3.0,
                        "term": "Acad Year 2025 - 2026 Spring",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "CS 317",
                        "courseTitle": "Web Application Development",
                        "credits": 3,
                        "grade": "B+",
                        "points": 3.5,
                        "term": "Acad Year 2025 - 2026 Spring",
                        "status": "Passed"
                  },
                  {
                        "courseCode": "ENGL 102",
                        "courseTitle": "Introduction to Report Writing",
                        "credits": 3,
                        "grade": "A",
                        "points": 4.0,
                        "term": "Acad Year 2025 - 2026 Spring",
                        "status": "Passed"
                  }
            ]
      },
      {
            "termId": "term-12",
            "termName": "Acad Year 2025 - 2026 Summer",
            "academicYear": "Year 4",
            "level": 12,
            "termGpa": 3.22,
            "termCreditsEarned": 1,
            "courses": [
                  {
                        "courseCode": "AI 394",
                        "courseTitle": "Summer Practical Training",
                        "credits": 1,
                        "grade": "A+",
                        "points": 4.0,
                        "term": "Acad Year 2025 - 2026 Summer",
                        "status": "Passed"
                  }
            ]
      },
      {
            "termId": "term-13",
            "termName": "Acad Year 2026 - 2027 Fall",
            "academicYear": "Year 4",
            "level": 13,
            "termGpa": 3.22,
            "termCreditsEarned": 0,
            "courses": [
                  {
                        "courseCode": "AI 418",
                        "courseTitle": "Human Computer Interaction",
                        "credits": 3,
                        "grade": "IP",
                        "points": 0.0,
                        "term": "Acad Year 2026 - 2027 Fall",
                        "status": "In Progress"
                  },
                  {
                        "courseCode": "ENGL 201",
                        "courseTitle": "Technical Writing",
                        "credits": 3,
                        "grade": "IP",
                        "points": 0.0,
                        "term": "Acad Year 2026 - 2027 Fall",
                        "status": "In Progress"
                  }
            ]
      }
],
  },
  // Abdulrahman Al-Ghamdi (AI Major, Senior / Level 5)
  '441019283': {
    studentId: '441019283',
    studentName: 'Abdulrahman Al-Ghamdi',
    major: 'Artificial Intelligence',
    department: 'AI',
    college: 'College of Computing & Information Technology',
    degree: 'Bachelor of Science (B.S.) in Artificial Intelligence',
    admitTerm: 'Fall 2024-2025',
    academicStanding: 'Good Standing',
    cumulativeGpa: 3.84,
    totalCreditsEarned: 67,
    terms: [
      {
        termId: '2024-1',
        termName: 'Fall 2024-2025',
        academicYear: 'First Year',
        level: 1,
        termGpa: 3.82,
        termCreditsEarned: 17,
        courses: [
          { courseCode: 'MATH 101', courseTitle: 'Calculus I', credits: 4, grade: 'A', points: 3.75, term: 'Fall 2024-2025', status: 'Passed' },
          { courseCode: 'GIAS 101', courseTitle: 'Islamic Culture', credits: 3, grade: 'A+', points: 4.0, term: 'Fall 2024-2025', status: 'Passed' },
          { courseCode: 'CS 111', courseTitle: 'Introduction to Computing and Programming', credits: 4, grade: 'A+', points: 4.0, term: 'Fall 2024-2025', status: 'Passed' },
          { courseCode: 'ENGL 101', courseTitle: 'First Year Composition', credits: 3, grade: 'B+', points: 3.5, term: 'Fall 2024-2025', status: 'Passed' },
          { courseCode: 'PHYS 111', courseTitle: 'Introduction to Physics', credits: 3, grade: 'A', points: 3.75, term: 'Fall 2024-2025', status: 'Passed' },
        ],
      },
      {
        termId: '2024-2',
        termName: 'Spring 2024-2025',
        academicYear: 'First Year',
        level: 2,
        termGpa: 3.79,
        termCreditsEarned: 17,
        courses: [
          { courseCode: 'MATH 102', courseTitle: 'Calculus II', credits: 4, grade: 'B+', points: 3.5, term: 'Spring 2024-2025', status: 'Passed' },
          { courseCode: 'GIAS 102', courseTitle: 'Arabic Language Skills', credits: 3, grade: 'A+', points: 4.0, term: 'Spring 2024-2025', status: 'Passed' },
          { courseCode: 'CS 112', courseTitle: 'Object Oriented Programming', credits: 4, grade: 'A', points: 3.75, term: 'Spring 2024-2025', status: 'Passed' },
          { courseCode: 'ENGL 102', courseTitle: 'Introduction to Report Writing', credits: 3, grade: 'A', points: 3.75, term: 'Spring 2024-2025', status: 'Passed' },
          { courseCode: 'SE 262', courseTitle: 'Software Engineering', credits: 3, grade: 'A+', points: 4.0, term: 'Spring 2024-2025', status: 'Passed' },
        ],
      },
      {
        termId: '2025-1',
        termName: 'Fall 2025-2026',
        academicYear: 'Second Year',
        level: 3,
        termGpa: 3.85,
        termCreditsEarned: 17,
        courses: [
          { courseCode: 'MATH 201', courseTitle: 'Differential Equations', credits: 3, grade: 'A', points: 3.75, term: 'Fall 2025-2026', status: 'Passed' },
          { courseCode: 'CS 221', courseTitle: 'Operating Systems', credits: 4, grade: 'A', points: 3.75, term: 'Fall 2025-2026', status: 'Passed' },
          { courseCode: 'CS 201', courseTitle: 'Introduction to Discrete Systems', credits: 3, grade: 'A+', points: 4.0, term: 'Fall 2025-2026', status: 'Passed' },
          { courseCode: 'CS 211', courseTitle: 'Data Structures and Algorithms', credits: 4, grade: 'A+', points: 4.0, term: 'Fall 2025-2026', status: 'Passed' },
          { courseCode: 'AI 381', courseTitle: 'Artificial Intelligence I', credits: 3, grade: 'A', points: 3.75, term: 'Fall 2025-2026', status: 'Passed' },
        ],
      },
      {
        termId: '2025-2',
        termName: 'Spring 2025-2026',
        academicYear: 'Second Year',
        level: 4,
        termGpa: 3.88,
        termCreditsEarned: 16,
        courses: [
          { courseCode: 'STAT 232', courseTitle: 'Probability and Statistics', credits: 3, grade: 'A+', points: 4.0, term: 'Spring 2025-2026', status: 'Passed' },
          { courseCode: 'MATH 204', courseTitle: 'Linear Algebra', credits: 3, grade: 'A', points: 3.75, term: 'Spring 2025-2026', status: 'Passed' },
          { courseCode: 'ENGL 201', courseTitle: 'Technical Writing', credits: 3, grade: 'A', points: 3.75, term: 'Spring 2025-2026', status: 'Passed' },
          { courseCode: 'CS 232', courseTitle: 'Computer Networks', credits: 4, grade: 'B+', points: 3.5, term: 'Spring 2025-2026', status: 'Passed' },
          { courseCode: 'AI 372', courseTitle: 'Ethics and Professionalism', credits: 3, grade: 'A+', points: 4.0, term: 'Spring 2025-2026', status: 'Passed' },
        ],
      },
    ],
  },

  // Sara Al-Otaibi (SE Major, Level 4)
  '442005511': {
    studentId: '442005511',
    studentName: 'Sara Al-Otaibi',
    major: 'Software Engineering',
    department: 'SE',
    college: 'College of Computing & Information Technology',
    degree: 'Bachelor of Science (B.S.) in Software Engineering',
    admitTerm: 'Fall 2024-2025',
    academicStanding: 'Good Standing',
    cumulativeGpa: 3.91,
    totalCreditsEarned: 52,
    terms: [
      {
        termId: '2024-1',
        termName: 'Fall 2024-2025',
        academicYear: 'First Year',
        level: 1,
        termGpa: 3.95,
        termCreditsEarned: 18,
        courses: [
          { courseCode: 'MATH 101', courseTitle: 'Calculus I', credits: 4, grade: 'A+', points: 4.0, term: 'Fall 2024-2025', status: 'Passed' },
          { courseCode: 'PHYS 101', courseTitle: 'General Physics I', credits: 4, grade: 'A', points: 3.75, term: 'Fall 2024-2025', status: 'Passed' },
          { courseCode: 'CS 111', courseTitle: 'Introduction to Computing and Programming', credits: 4, grade: 'A+', points: 4.0, term: 'Fall 2024-2025', status: 'Passed' },
          { courseCode: 'ENGL 101', courseTitle: 'First Year Composition', credits: 3, grade: 'A', points: 3.75, term: 'Fall 2024-2025', status: 'Passed' },
          { courseCode: 'GIAS 101', courseTitle: 'Islamic Culture', credits: 3, grade: 'A+', points: 4.0, term: 'Fall 2024-2025', status: 'Passed' },
        ],
      },
      {
        termId: '2024-2',
        termName: 'Spring 2024-2025',
        academicYear: 'First Year',
        level: 2,
        termGpa: 3.92,
        termCreditsEarned: 18,
        courses: [
          { courseCode: 'MATH 102', courseTitle: 'Calculus II', credits: 4, grade: 'A', points: 3.75, term: 'Spring 2024-2025', status: 'Passed' },
          { courseCode: 'PHYS 102', courseTitle: 'General Physics II', credits: 4, grade: 'A', points: 3.75, term: 'Spring 2024-2025', status: 'Passed' },
          { courseCode: 'CS 112', courseTitle: 'Object Oriented Programming', credits: 4, grade: 'A+', points: 4.0, term: 'Spring 2024-2025', status: 'Passed' },
          { courseCode: 'ENGL 102', courseTitle: 'Introduction to Report Writing', credits: 3, grade: 'A', points: 3.75, term: 'Spring 2024-2025', status: 'Passed' },
          { courseCode: 'GIAS 102', courseTitle: 'Arabic Language Skills', credits: 3, grade: 'A+', points: 4.0, term: 'Spring 2024-2025', status: 'Passed' },
        ],
      },
      {
        termId: '2025-1',
        termName: 'Fall 2025-2026',
        academicYear: 'Second Year',
        level: 3,
        termGpa: 3.86,
        termCreditsEarned: 16,
        courses: [
          { courseCode: 'ENGL 201', courseTitle: 'Technical Writing', credits: 3, grade: 'A', points: 3.75, term: 'Fall 2025-2026', status: 'Passed' },
          { courseCode: 'CS 211', courseTitle: 'Data Structures and Algorithms', credits: 4, grade: 'A+', points: 4.0, term: 'Fall 2025-2026', status: 'Passed' },
          { courseCode: 'MATH 201', courseTitle: 'Differential Equations', credits: 3, grade: 'B+', points: 3.5, term: 'Fall 2025-2026', status: 'Passed' },
          { courseCode: 'CS 201', courseTitle: 'Introduction to Discrete Systems', credits: 3, grade: 'A', points: 3.75, term: 'Fall 2025-2026', status: 'Passed' },
          { courseCode: 'SE 201', courseTitle: 'Introduction to Software Engineering', credits: 3, grade: 'A+', points: 4.0, term: 'Fall 2025-2026', status: 'Passed' },
        ],
      },
    ],
  },

  // Faisal Al-Harbi (CS Major, Level 3)
  '443007890': {
    studentId: '443007890',
    studentName: 'Faisal Al-Harbi',
    major: 'Computer Science',
    department: 'CS',
    college: 'College of Computing & Information Technology',
    degree: 'Bachelor of Science (B.S.) in Computer Science',
    admitTerm: 'Fall 2025-2026',
    academicStanding: 'Good Standing',
    cumulativeGpa: 3.68,
    totalCreditsEarned: 35,
    terms: [
      {
        termId: '2025-1',
        termName: 'Fall 2025-2026',
        academicYear: 'First Year',
        level: 1,
        termGpa: 3.70,
        termCreditsEarned: 18,
        courses: [
          { courseCode: 'MATH 101', courseTitle: 'Calculus I', credits: 4, grade: 'A', points: 3.75, term: 'Fall 2025-2026', status: 'Passed' },
          { courseCode: 'PHYS 101', courseTitle: 'General Physics I', credits: 4, grade: 'B+', points: 3.5, term: 'Fall 2025-2026', status: 'Passed' },
          { courseCode: 'CS 111', courseTitle: 'Introduction to Computing and Programming', credits: 4, grade: 'A', points: 3.75, term: 'Fall 2025-2026', status: 'Passed' },
          { courseCode: 'ENGL 101', courseTitle: 'First Year Composition', credits: 3, grade: 'B+', points: 3.5, term: 'Fall 2025-2026', status: 'Passed' },
          { courseCode: 'GIAS 101', courseTitle: 'Islamic Culture', credits: 3, grade: 'A+', points: 4.0, term: 'Fall 2025-2026', status: 'Passed' },
        ],
      },
      {
        termId: '2025-2',
        termName: 'Spring 2025-2026',
        academicYear: 'First Year',
        level: 2,
        termGpa: 3.66,
        termCreditsEarned: 17,
        courses: [
          { courseCode: 'MATH 102', courseTitle: 'Calculus II', credits: 4, grade: 'B+', points: 3.5, term: 'Spring 2025-2026', status: 'Passed' },
          { courseCode: 'CS 112', courseTitle: 'Object Oriented Programming', credits: 4, grade: 'A', points: 3.75, term: 'Spring 2025-2026', status: 'Passed' },
          { courseCode: 'ENGL 102', courseTitle: 'Introduction to Report Writing', credits: 3, grade: 'B+', points: 3.5, term: 'Spring 2025-2026', status: 'Passed' },
          { courseCode: 'GIAS 102', courseTitle: 'Arabic Language Skills', credits: 3, grade: 'A', points: 3.75, term: 'Spring 2025-2026', status: 'Passed' },
          { courseCode: 'CHEM 101', courseTitle: 'General Chemistry', credits: 3, grade: 'B', points: 3.0, term: 'Spring 2025-2026', status: 'Passed' },
        ],
      },
    ],
  },
};

/**
 * Creates a synthetic realistic transcript for any student ID based on department
 */
function createSyntheticTranscript(studentId: string, department: string = 'AI', name?: string): StudentTranscript {
  const deptCode = department.toUpperCase();
  return {
    studentId,
    source: 'synthetic',
    studentName: name || `Student ${studentId}`,
    major: deptCode === 'SE' ? 'Software Engineering' : deptCode === 'CS' ? 'Computer Science' : deptCode === 'EE' ? 'Electrical Engineering' : 'Artificial Intelligence',
    department: deptCode,
    college: 'College of Computing & Information Technology',
    degree: `Bachelor of Science (B.S.) in ${deptCode}`,
    admitTerm: 'Fall 2024-2025',
    academicStanding: 'Good Standing',
    cumulativeGpa: 3.75,
    totalCreditsEarned: 35,
    terms: [
      {
        termId: '2024-1',
        termName: 'Fall 2024-2025',
        academicYear: 'First Year',
        level: 1,
        termGpa: 3.80,
        termCreditsEarned: 18,
        courses: [
          { courseCode: 'MATH 101', courseTitle: 'Calculus I', credits: 4, grade: 'A', points: 3.75, term: 'Fall 2024-2025', status: 'Passed' },
          { courseCode: 'CS 111', courseTitle: 'Introduction to Computing and Programming', credits: 4, grade: 'A+', points: 4.0, term: 'Fall 2024-2025', status: 'Passed' },
          { courseCode: 'ENGL 101', courseTitle: 'First Year Composition', credits: 3, grade: 'A', points: 3.75, term: 'Fall 2024-2025', status: 'Passed' },
          { courseCode: 'PHYS 101', courseTitle: 'General Physics I', credits: 4, grade: 'B+', points: 3.5, term: 'Fall 2024-2025', status: 'Passed' },
          { courseCode: 'GIAS 101', courseTitle: 'Islamic Culture', credits: 3, grade: 'A+', points: 4.0, term: 'Fall 2024-2025', status: 'Passed' },
        ],
      },
      {
        termId: '2024-2',
        termName: 'Spring 2024-2025',
        academicYear: 'First Year',
        level: 2,
        termGpa: 3.70,
        termCreditsEarned: 17,
        courses: [
          { courseCode: 'MATH 102', courseTitle: 'Calculus II', credits: 4, grade: 'B+', points: 3.5, term: 'Spring 2024-2025', status: 'Passed' },
          { courseCode: 'CS 112', courseTitle: 'Object Oriented Programming', credits: 4, grade: 'A', points: 3.75, term: 'Spring 2024-2025', status: 'Passed' },
          { courseCode: 'ENGL 102', courseTitle: 'Introduction to Report Writing', credits: 3, grade: 'A', points: 3.75, term: 'Spring 2024-2025', status: 'Passed' },
          { courseCode: 'GIAS 102', courseTitle: 'Arabic Language Skills', credits: 3, grade: 'A+', points: 4.0, term: 'Spring 2024-2025', status: 'Passed' },
          { courseCode: 'MATH 201', courseTitle: 'Differential Equations', credits: 3, grade: 'B+', points: 3.5, term: 'Spring 2024-2025', status: 'Passed' },
        ],
      },
    ],
  };
}

export const transcriptService = {
  /**
   * Saves or updates a transcript in localStorage.
   */
  saveTranscript(transcript: StudentTranscript): void {
    const key = `${TRANSCRIPT_STORAGE_PREFIX}${transcript.studentId}`;
    try {
      localStorage.setItem(key, JSON.stringify(transcript));
    } catch (e) {
      console.warn('Failed saving transcript to storage', e);
    }
  },

  /**
   * Converts an uploaded official Transcript (PDF/CSV) into a full StudentTranscript record.
   */
  applyUploadedTranscript(
    uploaded: Transcript,
    studentId?: string,
    department?: string,
    studentName?: string
  ): StudentTranscript {
    const finalId = uploaded.studentId || studentId || 'student-user';
    const finalDept = (uploaded.majorCode || department || 'AI').toUpperCase();
    const finalName = uploaded.studentName || studentName || `Student ${finalId}`;

    // Exclude preparatory non-undergraduate courses from undergraduate earned credits sum
    const isUndergradNonPrep = (code: string) => !/^(ENGL|MATH|PCS)\s*00\d/i.test(code);
    const passedEntries = uploaded.entries.filter(e => e.outcome === 'passed' && isUndergradNonPrep(e.courseCode));
    const calculatedCredits = passedEntries.reduce((sum, e) => sum + (e.credits || 3), 0);
    const totalCredits = uploaded.totalEarnedCredits ?? calculatedCredits;

    const UPM_GRADE_POINTS: Record<string, number> = {
      'A+': 4.0,
      'A': 3.75,
      'B+': 3.5,
      'B': 3.0,
      'C+': 2.5,
      'C': 2.0,
      'D+': 1.5,
      'D': 1.0,
      'F': 0.0,
      'W': 0.0,
      'IP': 0.0,
    };

    const termMap = new Map<string, TranscriptCourse[]>();
    for (const e of uploaded.entries) {
      const termLabel = e.term || 'Official Academic Records (UPM SIS)';
      if (!termMap.has(termLabel)) termMap.set(termLabel, []);
      const gradeKey = (e.grade || '').toUpperCase();
      const status: TranscriptCourse['status'] =
        e.outcome === 'passed'
          ? 'Passed'
          : e.outcome === 'in-progress'
          ? 'In Progress'
          : e.outcome === 'withdrawn' || gradeKey === 'W'
          ? 'Withdrawn'
          : 'Failed';
      const displayGrade = (gradeKey || (e.outcome === 'passed' ? 'A' : e.outcome === 'in-progress' ? 'IP' : 'F')) as any;
      const pts = UPM_GRADE_POINTS[gradeKey] ?? (e.outcome === 'passed' ? 4.0 : 0.0);

      termMap.get(termLabel)!.push({
        courseCode: e.courseCode,
        courseTitle: e.title || e.courseCode,
        credits: e.credits ?? 3,
        grade: displayGrade,
        points: pts,
        term: termLabel,
        status,
      });
    }

    const gpa = uploaded.cumulativeGpa ?? (totalCredits > 0 ? 3.5 : 0.0);
    const terms: TranscriptTerm[] = Array.from(termMap.entries()).map(([termName, courses], idx) => {
      const graded = courses.filter(c => c.status === 'Passed' || c.status === 'Failed');
      const crSum = graded.reduce((s, c) => s + c.credits, 0);
      const ptsSum = graded.reduce((s, c) => s + c.points * c.credits, 0);
      const termGpa = crSum > 0 ? Number((ptsSum / crSum).toFixed(2)) : gpa;
      const earnedCr = courses.filter(c => c.status === 'Passed').reduce((s, c) => s + c.credits, 0);
      return {
        termId: `official-term-${idx + 1}`,
        termName,
        academicYear: /^(?:ENGL|MATH|PCS)\s*00\d/i.test(courses[0]?.courseCode || '') ? 'Preparatory Year' : 'Undergraduate',
        level: idx + 1,
        termGpa,
        termCreditsEarned: earnedCr,
        courses,
      };
    });

    const studentTrans: StudentTranscript = {
      studentId: finalId,
      studentName: finalName,
      major: uploaded.programName || (finalDept === 'EE' ? 'Electrical Engineering' : `B.S. in ${finalDept}`),
      department: finalDept,
      college: finalDept === 'EE' ? 'College of Engineering' : 'College of Computer and Cyber Sciences',
      degree: uploaded.programName || (finalDept === 'EE' ? 'Bachelor of Science in Electrical Engineering' : `B.S. in ${finalDept}`),
      admitTerm: 'Fall 2022-2023',
      academicStanding: gpa < 2.0 ? 'Academic Probation' : 'Good Standing',
      cumulativeGpa: gpa,
      totalCreditsEarned: totalCredits,
      terms,
      source: 'upload',
    };

    this.saveTranscript(studentTrans);
    return studentTrans;
  },

  /**
   * Returns the transcript the student uploaded in this browser for this ID, or null.
   * Never creates a record (unlike getStudentTranscript), so it is safe to use before sign-in.
   */
  findUploadedTranscript(studentId: string): StudentTranscript | null {
    try {
      const stored = localStorage.getItem(`${TRANSCRIPT_STORAGE_PREFIX}${studentId}`);
      if (!stored) return null;
      const parsed = JSON.parse(stored) as StudentTranscript;
      return parsed && parsed.source === 'upload' ? parsed : null;
    } catch {
      return null;
    }
  },

  /**
   * Directly sets the student's completed courses list, calculating earned credits.
   */
  setCompletedCourses(
    studentId: string,
    department: string,
    studentName: string,
    completedCourses: { code: string; title: string; credits: number; periodLabel?: string }[]
  ): StudentTranscript {
    const base = this.getStudentTranscript(studentId, department, studentName);
    const termMap = new Map<string, TranscriptCourse[]>();
    let totalCredits = 0;

    for (const c of completedCourses) {
      const termName = c.periodLabel || 'Completed Prior Terms';
      if (!termMap.has(termName)) {
        termMap.set(termName, []);
      }
      termMap.get(termName)!.push({
        courseCode: c.code,
        courseTitle: c.title,
        credits: c.credits,
        grade: 'A',
        points: 4.0,
        term: termName,
        status: 'Passed',
      });
      totalCredits += c.credits;
    }

    const newTerms = Array.from(termMap.entries()).map(([termName, courses], idx) => ({
      termId: `term-${idx + 1}`,
      termName,
      academicYear: `Year ${Math.floor(idx / 2) + 1}`,
      level: idx + 1,
      termGpa: 3.85,
      termCreditsEarned: courses.reduce((sum, item) => sum + item.credits, 0),
      courses,
    }));

    const updated: StudentTranscript = {
      ...base,
      department: department.toUpperCase(),
      totalCreditsEarned: totalCredits,
      terms: newTerms,
    };

    this.saveTranscript(updated);
    return updated;
  },

  /**
   * Retrieves the academic transcript for a given student ID.
   * Checks localStorage first, then DEMO_TRANSCRIPTS, or creates a realistic synthetic transcript.
   */
  getStudentTranscript(studentId: string, department: string = 'AI', studentName?: string): StudentTranscript {
    const key = `${TRANSCRIPT_STORAGE_PREFIX}${studentId}`;
    try {
      const stored = localStorage.getItem(key);
      if (stored) {
        const parsed = JSON.parse(stored) as StudentTranscript;
        // Refresh stale or un-hydrated cache for Tariq Al-Mansoor
        if (studentId === '4310001' && (parsed.cumulativeGpa !== 3.01 || parsed.totalCreditsEarned !== 86 || parsed.studentName.startsWith('Student ') || parsed.department !== 'EE')) {
          const fresh = DEMO_TRANSCRIPTS['4310001'];
          this.saveTranscript(fresh);
          return fresh;
        }
        return parsed;
      }
    } catch (e) {
      console.warn('Failed reading transcript from storage', e);
    }

    if (DEMO_TRANSCRIPTS[studentId]) {
      const fresh = DEMO_TRANSCRIPTS[studentId];
      this.saveTranscript(fresh);
      return fresh;
    }

    const synthetic = createSyntheticTranscript(studentId, department, studentName);
    try {
      localStorage.setItem(key, JSON.stringify(synthetic));
    } catch (e) {
      console.warn('Failed caching synthetic transcript', e);
    }
    return synthetic;
  },

  /**
   * Returns a map of normalized course code -> TranscriptCourse for rapid lookup.
   */
  getCompletedCoursesMap(transcript: StudentTranscript | null): Map<string, TranscriptCourse> {
    const map = new Map<string, TranscriptCourse>();
    if (!transcript) return map;

    for (const term of transcript.terms) {
      for (const course of term.courses) {
        if (course.status === 'Passed') {
          map.set(normalizeCourseCode(course.courseCode), course);
        }
      }
    }
    return map;
  },

  /**
   * Determines the 4-color status for a study plan requirement:
   * - 'completed': (GREEN) Passed in student transcript
   * - 'enrolled': (BLUE) Currently in active schedule
   * - 'available': (WHITE) Has open/available offering sections this semester
   * - 'not-offered': (RED) No sections scheduled in current semester catalog
   */
  getRequirementStatus(
    codes: string[],
    transcript: StudentTranscript | null,
    courseMap: Map<string, Course>,
    enrolledSections: EnrolledSection[]
  ): {
    status: CoursePlanStatus;
    completedDetails?: TranscriptCourse;
    enrolledSection?: EnrolledSection;
    offeredCourse?: Course;
    matchingCode: string;
  } {
    const completedMap = this.getCompletedCoursesMap(transcript);
    const enrolledCodes = new Map<string, EnrolledSection>(
      enrolledSections.map(s => [normalizeCourseCode(s.courseCode), s])
    );

    // 1. Check if ANY alternative is completed (GREEN)
    for (const code of codes) {
      const norm = normalizeCourseCode(code);
      if (completedMap.has(norm)) {
        return {
          status: 'completed',
          completedDetails: completedMap.get(norm),
          matchingCode: code,
        };
      }
    }

    // 2. Check if ANY alternative is currently enrolled (BLUE)
    for (const code of codes) {
      const norm = normalizeCourseCode(code);
      if (enrolledCodes.has(norm)) {
        return {
          status: 'enrolled',
          enrolledSection: enrolledCodes.get(norm),
          matchingCode: code,
        };
      }
    }

    // 3. Check if offered in current semester catalog (WHITE vs RED)
    for (const code of codes) {
      const norm = normalizeCourseCode(code);
      const course = courseMap.get(norm);
      if (course && course.sections && course.sections.length > 0) {
        return {
          status: 'available',
          offeredCourse: course,
          matchingCode: code,
        };
      }
    }

    // 4. Default: NOT OFFERED this semester (RED)
    return {
      status: 'not-offered',
      matchingCode: codes[0] || '',
    };
  },
};
