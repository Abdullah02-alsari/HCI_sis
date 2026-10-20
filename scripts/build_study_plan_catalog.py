import json
import os

computing_curricula = {
    "University": "University of Prince Mugrin (جامعة الأمير مقرن بن عبد العزيز)",
    "College": "College of Computer and Cyber Sciences (كلية الحاسب والعلوم السيبرانية)",
    "Preparatory_Year": {
        "Description": "السنة التحضيرية تركز بشكل أساسي ومكثف على مهارات اللغة الإنجليزية والرياضيات التحضيرية لتأهيل الطالب للدراسة التخصصية.",
        "Courses": [
            {"Code": "ENGL 001/002/003/004/005", "Title": "Intensive English Language Program (مستويات اللغة الإنجليزية المكثفة)"},
            {"Code": "MATH 001", "Title": "Foundation Mathematics I (رياضيات تحضيرية 1)"},
            {"Code": "MATH 002", "Title": "Foundation Mathematics II (رياضيات تحضيرية 2)"},
            {"Code": "PCS 001", "Title": "Preparatory Computer Skills (مهارات الحاسب التحضيرية)"}
        ]
    },
    "Majors": {
        "Artificial Intelligence (ذكاء اصطناعي - AI)": {
            "Total_Credits": 132,
            "Degree": "Bachelor of Science in Artificial Intelligence",
            "Semesters": {
                "Year 1 - Semester 1 (Level 1)": [
                    {"code": "MATH 101", "title": "Calculus I", "credits": 4, "prereq": "MATH 002"},
                    {"code": "GIAS 101", "title": "Islamic Culture", "credits": 3, "prereq": "None"},
                    {"code": "CS 111", "title": "Introduction to Computing and Programming", "credits": 4, "prereq": "PCS 001"},
                    {"code": "ENGL 101", "title": "First Year Composition", "credits": 3, "prereq": "ENGL 005"},
                    {"code": "PHYS 111", "title": "Introduction to Physics", "credits": 3, "prereq": "MATH 002"}
                ],
                "Year 1 - Semester 2 (Level 2)": [
                    {"code": "MATH 102", "title": "Calculus II", "credits": 4, "prereq": "MATH 101"},
                    {"code": "GIAS 102", "title": "Arabic Language Skills", "credits": 3, "prereq": "None"},
                    {"code": "CS 112", "title": "Object Oriented Programming", "credits": 4, "prereq": "CS 111"},
                    {"code": "ENGL 102", "title": "Introduction to Report Writing", "credits": 3, "prereq": "ENGL 101"},
                    {"code": "SE 262", "title": "Software Engineering", "credits": 3, "prereq": "CS 112 (Co)"}
                ],
                "Year 2 - Semester 1 (Level 3)": [
                    {"code": "MATH 201", "title": "Differential Equations", "credits": 3, "prereq": "MATH 102"},
                    {"code": "CS 221", "title": "Operating Systems", "credits": 4, "prereq": "CS 112"},
                    {"code": "CS 201", "title": "Introduction to Discrete Systems", "credits": 3, "prereq": "CS 112"},
                    {"code": "CS 211", "title": "Data Structures and Algorithms", "credits": 4, "prereq": "CS 112"},
                    {"code": "AI 381", "title": "Artificial Intelligence I", "credits": 3, "prereq": "CS 112"}
                ],
                "Year 2 - Semester 2 (Level 4)": [
                    {"code": "STAT 232", "title": "Probability and Statistics", "credits": 3, "prereq": "MATH 102"},
                    {"code": "MATH 204", "title": "Linear Algebra", "credits": 3, "prereq": "MATH 102"},
                    {"code": "AI 372", "title": "Ethics and Professionalism", "credits": 2, "prereq": "None"},
                    {"code": "ENGL 201", "title": "Technical Writing", "credits": 3, "prereq": "ENGL 102"},
                    {"code": "CS 232", "title": "Computer Networks", "credits": 4, "prereq": "CS 112"},
                    {"code": "AI 382", "title": "Artificial Intelligence II", "credits": 3, "prereq": "AI 381"}
                ],
                "Year 3 - Semester 1 (Level 5)": [
                    {"code": "MATH 303", "title": "Numerical Methods", "credits": 3, "prereq": "MATH 201"},
                    {"code": "AI 418", "title": "Human Computer Interaction", "credits": 3, "prereq": "None"},
                    {"code": "AI 305", "title": "Introduction to Machine Learning", "credits": 4, "prereq": "MATH 204"},
                    {"code": "CS 351", "title": "Fundamentals of Database Systems", "credits": 4, "prereq": "CS 112"},
                    {"code": "AI 361", "title": "Image Processing", "credits": 4, "prereq": "MATH 204"}
                ],
                "Year 3 - Semester 2 (Level 6)": [
                    {"code": "AI 385", "title": "Introduction to Computer Vision", "credits": 4, "prereq": "AI 361"},
                    {"code": "AI 407", "title": "Introduction to Robotics", "credits": 4, "prereq": "AI 305"},
                    {"code": "AI 417", "title": "Introduction to Deep Learning", "credits": 4, "prereq": "AI 305"},
                    {"code": "AI 312", "title": "Natural Language Processing", "credits": 3, "prereq": "AI 382"},
                    {"code": "AI 306", "title": "Data Mining", "credits": 3, "prereq": "AI 305"},
                    {"code": "AI 394", "title": "Summer Practical Training", "credits": 1, "prereq": "Year 3 Core Courses"}
                ],
                "Year 4 - Semester 1 (Level 7)": [
                    {"code": "AI 491", "title": "Capstone Project I", "credits": 3, "prereq": "Senior Standing"},
                    {"code": "FC 313", "title": "Cyber Security", "credits": 3, "prereq": "CS 232"},
                    {"code": "GSOS xxx", "title": "Social Sciences Elective", "credits": 3, "prereq": "None"},
                    {"code": "GHAL xxx", "title": "Humanities, Arts, and Languages Elective", "credits": 3, "prereq": "None"},
                    {"code": "AI 438", "title": "Selected Topics in Data Science", "credits": 2, "prereq": "AI 306"}
                ],
                "Year 4 - Semester 2 (Level 8)": [
                    {"code": "AI 492", "title": "Capstone Project II", "credits": 3, "prereq": "AI 491"},
                    {"code": "AI xxx", "title": "Professional Elective I", "credits": 3, "prereq": "College Approval"},
                    {"code": "C3S xxx", "title": "College Elective III", "credits": 3, "prereq": "College Approval"},
                    {"code": "AI xxx", "title": "Professional Elective II", "credits": 3, "prereq": "College Approval"}
                ]
            }
        },
        "Software Engineering (هندسة البرمجيات - SE)": {
            "Total_Credits": 132,
            "Degree": "Bachelor of Science in Software Engineering",
            "Semesters": {
                "Year 1 - Semester 1 (Level 1)": [
                    {"code": "PHYS 101", "title": "General Physics I", "credits": 4, "prereq": "MATH 002"},
                    {"code": "MATH 101", "title": "Calculus I", "credits": 4, "prereq": "MATH 002"},
                    {"code": "ENGL 101", "title": "First Year Composition", "credits": 3, "prereq": "ENGL 005"},
                    {"code": "CS 111", "title": "Introduction to Computing and Programming", "credits": 4, "prereq": "PCS 001"},
                    {"code": "GIAS 101", "title": "Islamic Culture", "credits": 3, "prereq": "None"}
                ],
                "Year 1 - Semester 2 (Level 2)": [
                    {"code": "PHYS 102", "title": "General Physics II", "credits": 4, "prereq": "PHYS 101"},
                    {"code": "MATH 102", "title": "Calculus II", "credits": 4, "prereq": "MATH 101"},
                    {"code": "ENGL 102", "title": "Introduction to Report Writing", "credits": 3, "prereq": "ENGL 101"},
                    {"code": "CS 112", "title": "Object Oriented Programming", "credits": 4, "prereq": "CS 111"},
                    {"code": "GIAS 102", "title": "Arabic Language Skills", "credits": 3, "prereq": "None"}
                ],
                "Year 2 - Semester 1 (Level 3)": [
                    {"code": "CS 351", "title": "Fundamentals of Database Systems", "credits": 4, "prereq": "CS 112"},
                    {"code": "CS 201", "title": "Introduction to Discrete Systems", "credits": 3, "prereq": "CS 112"},
                    {"code": "CS 211", "title": "Data Structures and Algorithms", "credits": 4, "prereq": "CS 112"},
                    {"code": "MATH 202", "title": "Calculus III", "credits": 3, "prereq": "MATH 102"},
                    {"code": "SE 262", "title": "Software Engineering", "credits": 3, "prereq": "CS 112 (Co)"}
                ],
                "Year 2 - Semester 2 (Level 4)": [
                    {"code": "CS 232", "title": "Computer Networks", "credits": 4, "prereq": "CS 112"},
                    {"code": "CS 224", "title": "Computer Architecture & Organization", "credits": 3, "prereq": "CS 111"},
                    {"code": "STAT 232", "title": "Probability and Statistics", "credits": 3, "prereq": "MATH 102"},
                    {"code": "SE 323", "title": "Software Process and Modeling", "credits": 4, "prereq": "SE 262"},
                    {"code": "ENGL 201", "title": "Technical Writing", "credits": 3, "prereq": "ENGL 102"}
                ],
                "Year 3 - Semester 1 (Level 5)": [
                    {"code": "MATH 204", "title": "Linear Algebra", "credits": 3, "prereq": "MATH 102"},
                    {"code": "CS 221", "title": "Fundamentals of Operating Systems", "credits": 4, "prereq": "CS 112"},
                    {"code": "SE 464", "title": "Software Project Management", "credits": 3, "prereq": "SE 262"},
                    {"code": "SE 311", "title": "Software Requirements Engineering", "credits": 3, "prereq": "SE 262"},
                    {"code": "SE 372", "title": "Ethics and Professionalism", "credits": 3, "prereq": "None"}
                ],
                "Year 3 - Semester 2 (Level 6)": [
                    {"code": "SE 324", "title": "Software Construction", "credits": 3, "prereq": "SE 323"},
                    {"code": "SE 342", "title": "Software Architecture and Design", "credits": 3, "prereq": "SE 323"},
                    {"code": "SE 463", "title": "Software Testing and Validation", "credits": 3, "prereq": "SE 311"},
                    {"code": "SE 472", "title": "Software Security", "credits": 3, "prereq": "CS 232"},
                    {"code": "GHAL xxx", "title": "Humanities, Arts, and Languages Elective", "credits": 3, "prereq": "None"},
                    {"code": "SE 394", "title": "Practical Training (Summer)", "credits": 1, "prereq": "Year 3 Core Passed"}
                ],
                "Year 4 - Semester 1 (Level 7)": [
                    {"code": "SE 491", "title": "Capstone Project I", "credits": 3, "prereq": "SE 324, SE 342, SE 372, SE 463, SE 464"},
                    {"code": "SE 431", "title": "Software Maintenance and Evolution", "credits": 3, "prereq": "SE 262"},
                    {"code": "GSOS xxx", "title": "Social Sciences", "credits": 3, "prereq": "None"},
                    {"code": "SE xxx", "title": "Professional Elective I", "credits": 3, "prereq": "College Approval"},
                    {"code": "SE xxx", "title": "Professional Elective II", "credits": 3, "prereq": "College Approval"}
                ],
                "Year 4 - Semester 2 (Level 8)": [
                    {"code": "SE 492", "title": "Capstone Project II", "credits": 3, "prereq": "SE 491"},
                    {"code": "GIAS xxx", "title": "Islamic Studies Elective", "credits": 3, "prereq": "None"},
                    {"code": "SE xxx", "title": "Professional Elective III", "credits": 3, "prereq": "College Approval"},
                    {"code": "SE xxx", "title": "Professional Elective IV", "credits": 3, "prereq": "College Approval"}
                ]
            }
        },
        "Cybersecurity and Forensic Computing (الأمن السيبراني والحوسبة الجنائية - FC / CSFC)": {
            "Total_Credits": 132,
            "Degree": "Bachelor of Science in Cybersecurity and Forensic Computing",
            "Semesters": {
                "Year 1 - Semester 1 (Level 1)": [
                    {"code": "MATH 101", "title": "Calculus I", "credits": 4, "prereq": "MATH 002"},
                    {"code": "ENGL 101", "title": "First Year Composition", "credits": 3, "prereq": "ENGL 005"},
                    {"code": "GIAS 101", "title": "Islamic Culture", "credits": 3, "prereq": "None"},
                    {"code": "GHAL xxx", "title": "Humanities, Arts, and Languages Elective", "credits": 3, "prereq": "None"},
                    {"code": "CS 111", "title": "Introduction to Computing and Programming", "credits": 4, "prereq": "PCS 001"}
                ],
                "Year 1 - Semester 2 (Level 2)": [
                    {"code": "MATH 102", "title": "Calculus II", "credits": 4, "prereq": "MATH 101"},
                    {"code": "ENGL 102", "title": "Introduction to Report Writing", "credits": 3, "prereq": "ENGL 101"},
                    {"code": "CS 232", "title": "Computer Networks", "credits": 4, "prereq": "CS 111"},
                    {"code": "CS 112", "title": "Object Oriented Programming", "credits": 4, "prereq": "CS 111"},
                    {"code": "FC 112", "title": "Introduction to Cyber Security", "credits": 3, "prereq": "CS 232 (Co)"}
                ],
                "Year 2 - Semester 1 (Level 3)": [
                    {"code": "ENGL 201", "title": "Technical Writing", "credits": 3, "prereq": "ENGL 102"},
                    {"code": "CS 201", "title": "Introduction to Discrete Systems", "credits": 3, "prereq": "MATH 102"},
                    {"code": "CS 221", "title": "Fundamentals of Operating Systems", "credits": 4, "prereq": "CS 112, CS 211 (Co)"},
                    {"code": "CS 211", "title": "Data Structures and Algorithms", "credits": 4, "prereq": "CS 112"},
                    {"code": "FC 281", "title": "Offensive Security and Ethical Hacking", "credits": 4, "prereq": "CS 232, FC 112, CS 221 (Co)"}
                ],
                "Year 2 - Semester 2 (Level 4)": [
                    {"code": "STAT 232", "title": "Probability and Statistics", "credits": 3, "prereq": "MATH 102"},
                    {"code": "SE 262", "title": "Software Engineering", "credits": 3, "prereq": "CS 112"},
                    {"code": "CS 224", "title": "Computer Architecture and Organization", "credits": 3, "prereq": "CS 111"},
                    {"code": "FC 254", "title": "Operating System Hardening", "credits": 3, "prereq": "CS 221, FC 112"},
                    {"code": "FC 382", "title": "Defense Mechanisms", "credits": 3, "prereq": "FC 281"}
                ],
                "Year 3 - Semester 1 (Level 5)": [
                    {"code": "CS 317", "title": "Web Application Development", "credits": 3, "prereq": "CS 112, CS 351 (Co)"},
                    {"code": "CS 351", "title": "Fundamentals of Database Systems", "credits": 4, "prereq": "CS 112"},
                    {"code": "FC 331", "title": "Software Security", "credits": 3, "prereq": "FC 112"},
                    {"code": "AI 381", "title": "Artificial Intelligence I", "credits": 3, "prereq": "CS 112"},
                    {"code": "FC 383", "title": "Advanced Secure Network Design", "credits": 3, "prereq": "FC 382"},
                    {"code": "FC 315", "title": "Ethics and Professionalism in Cyber Security", "credits": 2, "prereq": "None"}
                ],
                "Year 3 - Semester 2 (Level 6)": [
                    {"code": "GIAS 102", "title": "Arabic Language Skills", "credits": 3, "prereq": "None"},
                    {"code": "FC 302", "title": "Introduction to Digital Forensics", "credits": 4, "prereq": "FC 112"},
                    {"code": "FC 312", "title": "Web Application Security", "credits": 4, "prereq": "CS 317"},
                    {"code": "FC 362", "title": "Cyber Security Risk Management", "credits": 3, "prereq": "FC 112"},
                    {"code": "FC 322", "title": "Advanced Cryptography", "credits": 3, "prereq": "STAT 232, CS 201"},
                    {"code": "FC 394", "title": "Summer Practical Training", "credits": 1, "prereq": "All FC3xx Passed"}
                ],
                "Year 4 - Semester 1 (Level 7)": [
                    {"code": "FC 491", "title": "Capstone Project I", "credits": 3, "prereq": "FC 254, FC 282, FC 331, FC 383, FC 302, FC 312"},
                    {"code": "FC 403", "title": "Advanced Digital Forensics", "credits": 4, "prereq": "FC 302"},
                    {"code": "FC 407", "title": "Security and Privacy Standards and Policies", "credits": 3, "prereq": "FC 112"},
                    {"code": "FC xxx", "title": "Professional Elective I", "credits": 3, "prereq": "College Approval"},
                    {"code": "FC xxx", "title": "Professional Elective II", "credits": 3, "prereq": "College Approval"}
                ],
                "Year 4 - Semester 2 (Level 8)": [
                    {"code": "GSOS xxx", "title": "Social Sciences Elective", "credits": 3, "prereq": "None"},
                    {"code": "FC 492", "title": "Capstone Project II", "credits": 3, "prereq": "FC 491"},
                    {"code": "C3S xxx", "title": "College Elective I", "credits": 3, "prereq": "College Approval"},
                    {"code": "C3S xxx", "title": "College Elective II", "credits": 3, "prereq": "College Approval"}
                ]
            }
        }
    }
}

json_path = 'docs/upm_official_study_plans/upm_computing_curricula.json'
with open(json_path, 'w', encoding='utf-8') as f:
    json.dump(computing_curricula, f, ensure_ascii=False, indent=2)

print(f"Generated {json_path}")
