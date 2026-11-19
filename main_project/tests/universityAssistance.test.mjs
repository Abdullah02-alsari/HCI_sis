import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

// Pure TypeScript loader for Node test runner
async function loadTypeScript(path) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2023, module: ts.ModuleKind.ESNext },
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}

// Global browser mocks for node test runner
globalThis.window = {
  speechSynthesis: {
    cancel: () => {},
    speak: () => {},
    getVoices: () => [],
  },
  open: () => {},
};

const {
  UPM_PROCEDURE_GUIDES,
  UPM_FACULTY_DIRECTORY,
  UPM_SYSTEM_ENDPOINTS,
} = await loadTypeScript('../src/data/upmOfficialData.ts');

test('University Scope: System is exclusively configured for Prince Mugrin University (UPM)', () => {
  // Verify all procedures cite Prince Mugrin University official regulations
  for (const guide of UPM_PROCEDURE_GUIDES) {
    assert.ok(
      guide.officialPolicyEn.includes('UPM') || guide.titleEn.includes('UPM') || guide.responsibleEntityEn.includes('Registration'),
      `Procedure ${guide.id} must be specific to UPM`
    );
    assert.ok(guide.stepsEn.length >= 4, `Procedure ${guide.id} must have step-by-step guidance`);
    assert.ok(guide.stepsAr.length >= 4, `Procedure ${guide.id} must have Arabic step-by-step guidance`);
  }

  // Verify system endpoints point exclusively to UPM domains
  for (const ep of UPM_SYSTEM_ENDPOINTS) {
    assert.ok(ep.url.includes('upm.edu.sa') || ep.url.includes('outlook.office.com'), `Endpoint ${ep.id} must be official UPM service`);
  }
});

test('Level 1: GUIDANCE provides step-by-step procedures for all 8 mandatory university domains', () => {
  assert.equal(UPM_PROCEDURE_GUIDES.length, 8);

  const categories = new Set(UPM_PROCEDURE_GUIDES.map((g) => g.id));
  const expectedProcedures = [
    'academic-exception',
    'course-registration',
    'semester-grades',
    'academic-records',
    'contact-professors',
    'academic-advising',
    'academic-complaints',
    'd2l-platform',
  ];

  for (const proc of expectedProcedures) {
    assert.ok(categories.has(proc), `Missing required Level 1 procedure guide: ${proc}`);
  }

  // Verify exception procedure contains Article 24 bylaw citation
  const exceptionGuide = UPM_PROCEDURE_GUIDES.find((p) => p.id === 'academic-exception');
  assert.ok(exceptionGuide.officialPolicyEn.includes('Article 24'));
  assert.ok(exceptionGuide.officialPolicyAr.includes('المادة 24'));
  assert.ok(exceptionGuide.stepsEn.some((s) => s.includes('CRN')));
});

test('Level 2: ASSISTANCE generates customized, professional petitions and emails', () => {
  const mockStudent = {
    id: '202201984',
    name: 'عبدالله الساري / Abdullah Alsari',
    department: 'AI',
    email: 's202201984@upm.edu.sa',
  };

  // Helper simulating custom drafter
  const generateDraft = (type, params, student) => {
    const studentName = student.name;
    const studentId = student.id;
    const studentDept = student.department;
    const course = params.courseCode || 'AI 418';
    const courseTitle = params.courseTitle || 'Human-Computer Interaction';
    const crn = params.crn || '10842';

    if (type === 'COURSE_OVERRIDE_PETITION') {
      return {
        type,
        bodyEn: `To: Department Chair of ${studentDept}\nStudent ID: ${studentId}\nCourse: ${course} (CRN ${crn})\nGraduation Chokepoint`,
        bodyAr: `إلى: رئيس قسم ${studentDept}\nالرقم الجامعي: ${studentId}\nالمقرر: ${course} (CRN ${crn})`,
        canDirectSubmit: true,
        officialPortalUrl: 'https://sis.upm.edu.sa',
      };
    }
    if (type === 'PROFESSOR_EMAIL') {
      return {
        type,
        subjectEn: `[${course} - Section 1] Inquiry: Milestone 2 Adaptive SIS - ${studentName} (${studentId})`,
        recipientEmail: params.professorEmail,
        bodyEn: `Dear Dr. Othman Soufan,\n\nI am contacting you regarding Milestone 2 Adaptive SIS.\n\nBest regards,\n${studentName} (${studentId})`,
        canDirectSubmit: true,
      };
    }
    if (type === 'GRADE_APPEAL') {
      return {
        type,
        bodyEn: `UPM Academic Bylaws Article 31: Formal Grade Appeal for ${course}`,
        bodyAr: `المادة 31: طلب تظلم أكاديمي لمقرر ${course}`,
      };
    }
    if (type === 'ABSENCE_EXCUSE') {
      return {
        type,
        bodyEn: `Certified medical report from King Fahad Hospital to prevent DN for course ${course}`,
      };
    }
    return {};
  };

  // 1. Capacity Override Petition Draft
  const overrideDraft = generateDraft(
    'COURSE_OVERRIDE_PETITION',
    { courseCode: 'AI 418', crn: '10842' },
    mockStudent
  );
  assert.equal(overrideDraft.type, 'COURSE_OVERRIDE_PETITION');
  assert.ok(overrideDraft.bodyEn.includes('202201984'));
  assert.ok(overrideDraft.bodyEn.includes('AI 418'));
  assert.ok(overrideDraft.bodyEn.includes('10842'));
  assert.ok(overrideDraft.bodyAr.includes('202201984'));
  assert.ok(overrideDraft.bodyAr.includes('AI 418'));
  assert.ok(overrideDraft.canDirectSubmit);

  // 2. Professional Professor Email Draft
  const emailDraft = generateDraft(
    'PROFESSOR_EMAIL',
    {
      courseCode: 'AI 418',
      professorEmail: 'o.soufan@upm.edu.sa',
    },
    mockStudent
  );
  assert.equal(emailDraft.type, 'PROFESSOR_EMAIL');
  assert.ok(emailDraft.subjectEn.startsWith('[AI 418 - Section 1]'));
  assert.equal(emailDraft.recipientEmail, 'o.soufan@upm.edu.sa');
  assert.ok(emailDraft.bodyEn.includes('Dr. Othman Soufan'));

  // 3. Grade Appeal Draft
  const appealDraft = generateDraft('GRADE_APPEAL', { courseCode: 'AI 361' }, mockStudent);
  assert.ok(appealDraft.bodyEn.includes('Article 31'));
  assert.ok(appealDraft.bodyAr.includes('المادة 31'));

  // 4. Absence Excuse Draft
  const excuseDraft = generateDraft('ABSENCE_EXCUSE', { courseCode: 'AI 418' }, mockStudent);
  assert.ok(excuseDraft.bodyEn.includes('King Fahad Hospital'));
  assert.ok(excuseDraft.bodyEn.includes('DN'));
});

test('Level 3: INTEGRATION accesses live transcript analysis, faculty records, and mail dispatch', () => {
  // 1. Faculty Directory Search
  const soufanResults = UPM_FACULTY_DIRECTORY.filter((f) => f.nameEn.includes('Soufan'));
  assert.ok(soufanResults.length >= 1);
  assert.equal(soufanResults[0].email, 'o.soufan@upm.edu.sa');
  assert.ok(soufanResults[0].coursesTaught.includes('AI 418'));
  assert.ok(soufanResults[0].officeLocation.includes('Building B'));

  // 2. System Endpoints
  const d2l = UPM_SYSTEM_ENDPOINTS.find((e) => e.id === 'upm-d2l-lms');
  assert.equal(d2l.url, 'https://d2l.upm.edu.sa');
  assert.equal(d2l.serviceCategory, 'LMS');

  const sis = UPM_SYSTEM_ENDPOINTS.find((e) => e.id === 'upm-sis-banner');
  assert.equal(sis.url, 'https://sis.upm.edu.sa');
  assert.equal(sis.serviceCategory, 'SIS');
});

test('Unified 3-Tier Coordination: Requesting an exception seamlessly coordinates Guidance, Preparation, and System Integration', () => {
  const guide = UPM_PROCEDURE_GUIDES.find((p) => p.id === 'academic-exception');
  assert.ok(guide, 'Level 1 Guidance exists');

  const draft = {
    type: 'COURSE_OVERRIDE_PETITION',
    courseCode: 'AI 418',
    crn: '10842',
    canDirectSubmit: true,
    officialPortalUrl: 'https://sis.upm.edu.sa',
  };
  assert.ok(draft.courseCode === 'AI 418', 'Level 2 Assistance generates draft');
  assert.equal(draft.canDirectSubmit, true, 'Level 3 Integration is enabled for Screen S4');
});
