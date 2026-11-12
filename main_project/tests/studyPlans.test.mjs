import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

// Test the production pure TypeScript functions using the project's existing compiler.
async function loadTypeScript(path) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2023, module: ts.ModuleKind.ESNext } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}
const { getPlanPeriods, getRequiredCredits, getRequirementCodes, mergeStudyPlanCourses, normalizeCourseCode } = await loadTypeScript('../src/utils/studyPlan.ts');
const { calculateTotalCredits, checkCoupledSectionConflict, checkSectionConflict, timeToMinutes } = await loadTypeScript('../src/utils/conflictDetector.ts');
const { scheduleService } = await loadTypeScript('../src/services/scheduleService.ts');
const plansDir = new URL('../src/data/studyPlans/', import.meta.url);
const plans = await Promise.all((await readdir(plansDir)).filter(name => name.endsWith('.json')).map(async name => JSON.parse(await readFile(new URL(name, plansDir), 'utf8'))));
const findPlan = major => plans.find(plan => plan.majorCode === major);

test('all nine supplied majors have eight levels, unique requirement identities, and valid credit rows', () => {
  assert.deepEqual([...new Set(plans.map(plan => plan.majorCode))].sort(), ['AE','AI','BSA','CE','EE','FC','IHM','INTD','SE']);
  const ids = new Set();
  for (const plan of plans) {
    assert.deepEqual(plan.periods.filter(period => period.id.startsWith('level-')).map(period => period.level), [1,2,3,4,5,6,7,8]);
    for (const period of plan.periods) for (const row of period.requirements) {
      assert.ok(!ids.has(row.id), `Duplicate requirement ID: ${row.id}`);
      ids.add(row.id);
      assert.ok(Number.isInteger(row.credits) && row.credits >= 0);
      assert.ok(row.title && typeof row.prerequisites === 'string' && typeof row.corequisites === 'string');
    }
  }
});

test('required totals reconcile to source, excluding optional training, amendments, and elective options', () => {
  for (const plan of plans.filter(plan => plan.statedCredits !== null)) {
    assert.equal(getRequiredCredits(getPlanPeriods(plan)), plan.statedCredits, plan.id);
  }
  assert.equal(getRequiredCredits(findPlan('EE').periods), 136);
  assert.equal(getRequiredCredits(findPlan('IHM').periods), 115);
  assert.equal(findPlan('IHM').statedCredits, null);
  assert.equal(findPlan('AE').periods.find(period => period.id === 'amendments').requirements.length, 2);
  assert.equal(findPlan('IHM').periods.flatMap(period => period.requirements).filter(row => row.kind === 'elective-option').length, 8);
});

test('both AI co-op routes replace three electives with nine credits without mutating the standard route', () => {
  for (const plan of plans.filter(plan => plan.majorCode === 'AI')) {
    const before = JSON.stringify(plan);
    const standard = getPlanPeriods(plan);
    const coop = getPlanPeriods(plan, 'coop');
    assert.equal(getRequiredCredits(coop), 132);
    assert.equal(coop.flatMap(period => period.requirements).length, standard.flatMap(period => period.requirements).length - 2);
    assert.equal(coop.flatMap(period => period.requirements).filter(row => row.code === 'AI 493').length, 1);
    const replacement = plan.coop.replaces[0];
    assert.ok(replacement.indexes.every(index => standard.find(period => period.id === replacement.periodId).requirements[index].kind === 'elective'));
    assert.equal(JSON.stringify(plan), before);
  }
});

test('source choices and repeated elective requirements do not become duplicate registrations', () => {
  const normal = plans.find(plan => plan.id === 'ai-normal');
  const naturalScience = normal.periods[0].requirements.find(row => row.kind === 'choice');
  assert.deepEqual(getRequirementCodes(naturalScience), ['AI 316', 'PHYS 111']);
  const deepLearning = normal.periods.flatMap(period => period.requirements).find(row => row.title.startsWith('Introduction Deep Learning'));
  assert.deepEqual(deepLearning.alternatives, ['AI 417', 'AI 418']);
  assert.deepEqual(getRequirementCodes(deepLearning), ['AI 417']);
  const electives = findPlan('SE').periods.flatMap(period => period.requirements).filter(row => row.code === 'SE XXX');
  assert.equal(electives.length, 4);
  assert.equal(new Set(electives.map(row => row.id)).size, 4);
  assert.ok(electives.every(row => getRequirementCodes(row).length === 0));
});

test('catalog preserves real sections, corrects agreed plan credits, and creates no fictional offerings', () => {
  const section = { crn: 'real-crn', section: 'L01', type: 'Lecture', status: 'open', days: ['Monday'], startTime: '09:00', endTime: '10:00', room: 'R1', instructor: 'Instructor' };
  const offered = [{ department: 'AI', courseCode: 'AI 305', courseName: 'Introduction to Machine Learning', credits: 3, sections: [section] }];
  const snapshot = JSON.stringify(offered);
  const merged = mergeStudyPlanCourses(offered, plans);
  const ml = merged.find(course => course.courseCode === 'AI 305');
  assert.equal(ml.credits, 4);
  assert.deepEqual(ml.sections, [section]);
  assert.equal(JSON.stringify(offered), snapshot);
  assert.ok(merged.filter(course => course !== ml).every(course => course.sections.length === 0));
  assert.ok(merged.every(course => !course.courseCode.includes('X')));
  assert.equal(merged.find(course => course.courseCode === 'HOSP 110').credits, 0);
  assert.equal(new Set(merged.map(course => course.courseCode)).size, merged.length);
  assert.equal(normalizeCourseCode(' math101  '), 'MATH 101');
  assert.ok(merged.some(course => course.courseCode === 'EE 111'));
  assert.ok(!merged.some(course => course.courseCode === 'MATH 002'), 'Prerequisite-only records are not invented');
});

test('plan credit corrections preserve coupled-section conflicts and unique-course credit counting', () => {
  const lecture = { crn: 'L', section: 'L01', type: 'Lecture', status: 'open', days: ['Monday'], startTime: '09:00', endTime: '10:00', room: 'R1', instructor: 'Instructor' };
  const tutorial = { ...lecture, crn: 'T', section: 'T01', type: 'Tutorial', days: ['Tuesday'] };
  const course = { department: 'MATH', courseCode: 'MATH 101', courseName: 'Calculus I', credits: 4, sections: [lecture,tutorial] };
  const enrolled = [{ ...tutorial, crn: 'OTHER', courseCode: 'CS 111', courseName: 'Programming', credits: 4, department: 'CS' }];
  assert.equal(checkCoupledSectionConflict(lecture, course, enrolled).hasConflict, true);
  assert.equal(calculateTotalCredits([lecture,tutorial].map(section => ({ ...section, ...course, sections: undefined }))), 4);
});

test('PDF prerequisite and co-requisite columns remain distinct', () => {
  const ce = findPlan('CE').periods.flatMap(period => period.requirements);
  assert.equal(ce.find(row => row.code === 'CE 303').corequisites, 'CE 202');
  assert.equal(ce.find(row => row.code === 'CE 303').prerequisites, '');
  assert.equal(ce.find(row => row.code === 'CE 491').corequisites, 'CE 411');
  const se = findPlan('SE').periods.flatMap(period => period.requirements);
  assert.equal(se.find(row => row.code === 'SE 262').corequisites, 'CS 112');
});

test('mismatched course identities cannot be counted or linked as plan requirements', () => {
  for (const [major,code] of [['CE','CE 201'],['CE','CE 203'],['EE','EE 203'],['BSA','MATH 111']]) {
    const row=findPlan(major).periods.flatMap(period => period.requirements).find(row => row.code===code);
    assert.deepEqual(getRequirementCodes(row), [], `${major} ${code} must not link a different subject`);
    assert.ok(row.matchingNote);
  }
  const ee203={ department:'EE',courseCode:'EE 203',courseName:'Digital Logic Design',credits:3,sections:[] };
  assert.equal(mergeStudyPlanCourses([ee203],plans).find(course => course.courseCode==='EE 203').credits,3);
  const ee326=findPlan('EE').periods.flatMap(period => period.requirements).find(row => row.code==='EE 326');
  assert.match(ee326.prerequisites,/unreadable/);
  assert.ok(!ee326.prerequisites.includes('EE 202'));
});

test('registration rejects closed/waitlisted sections, closed paired tutorials, and a second lecture for one course', () => {
  const lecture={ crn:'A', section:'L01',type:'Lecture',status:'open',days:['Monday'],startTime:'08:00',endTime:'09:00',room:'R1',instructor:'Instructor' };
  const tutorial={ ...lecture, crn:'B',section:'T01',type:'Tutorial',days:['Tuesday'] };
  const course={ department:'MATH',courseCode:'MATH 101',courseName:'Calculus I',credits:4,sections:[lecture,tutorial] };
  for (const status of ['closed','waitlist']) assert.equal(checkCoupledSectionConflict({...lecture,status},course,[]).conflictType,'unavailable_section');
  assert.equal(checkCoupledSectionConflict(lecture,{...course,sections:[lecture,{...tutorial,status:'closed'}]},[]).conflictType,'unavailable_section');
  const registered={...lecture,courseCode:'MATH 101',courseName:'Calculus I',department:'MATH',credits:4};
  assert.equal(checkCoupledSectionConflict({...lecture,crn:'SECOND',section:'L02',days:['Wednesday']},course,[registered]).conflictType,'duplicate_section');
  const secondLecture={...lecture,crn:'SECOND',section:'L02',days:['Wednesday']};
  const secondTutorial={...tutorial,crn:'SECOND-T',section:'T02',days:['Thursday']};
  assert.equal(checkCoupledSectionConflict(secondTutorial,{...course,sections:[secondLecture,secondTutorial]},[registered]).conflictType,'duplicate_section');
  assert.equal(checkCoupledSectionConflict({...lecture,crn:'LAB',section:'LB01',type:'Lab',days:['Wednesday']},{...course,department:'CS'},[registered]).hasConflict,false);
});

test('time comparisons catch overlaps while permitting back-to-back classes', () => {
  for (const invalid of ['24:00','08:60','08:00am','8:0','TBA','-1:00']) assert.equal(timeToMinutes(invalid),-1,invalid);
  assert.equal(timeToMinutes('8:00'),480);
  const section={crn:'A',section:'L01',type:'Lecture',status:'open',days:['Monday'],startTime:'08:00',endTime:'09:00',room:'R1',instructor:'Instructor'};
  const registered={...section,crn:'B',startTime:'09:00',endTime:'10:00',courseCode:'CS 111',courseName:'Programming',credits:4,department:'CS'};
  assert.equal(checkSectionConflict(section,[registered]).hasConflict,false);
  assert.equal(checkSectionConflict({...section,endTime:'09:01'},[registered]).conflictType,'time');
  assert.equal(checkSectionConflict({...section,days:['Tuesday']},[registered]).hasConflict,false);
});

test('clearing a demo schedule remains empty across reloads and is isolated by student and term', async () => {
  const storage=new Map();
  const original=globalThis.localStorage;
  globalThis.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
  try {
    assert.deepEqual(await scheduleService.getStudentSchedule('441019283','2026-Fall',true),['1823','2226','2197']);
    await scheduleService.clearStudentSchedule('441019283','2026-Fall',true);
    assert.deepEqual(await scheduleService.getStudentSchedule('441019283','2026-Fall',true),[]);
    assert.deepEqual(await scheduleService.getStudentSchedule('442005511','2026-Fall',true),['2197','2199','2201']);
    await scheduleService.saveStudentSchedule('441019283','2026-Fall',['custom'],true);
    assert.deepEqual(await scheduleService.getStudentSchedule('441019283','2026-Fall',true),['custom']);
    await scheduleService.clearStudentSchedule('441019283','2027-Spring');
    assert.deepEqual(await scheduleService.getStudentSchedule('441019283','2026-Fall',true),['custom']);
  } finally { globalThis.localStorage=original; }
});

test('every demo preset refers to an existing CRN in the canonical offering data', async () => {
  const jsonDir=new URL('../src/data/json/',import.meta.url);
  const files=(await readdir(jsonDir)).filter(file=>file.endsWith('.json')&&!file.includes('_courses'));
  const courses=(await Promise.all(files.map(async file=>JSON.parse(await readFile(new URL(file,jsonDir),'utf8'))))).flat();
  const sectionCrns=new Set(courses.flatMap(course=>course.sections.map(section=>String(section.crn))));
  const original=globalThis.localStorage;
  globalThis.localStorage={getItem:()=>null};
  try {
    for (const userId of ['441019283','442005511','443007890']) {
      const crns=await scheduleService.getStudentSchedule(userId,'2026-Fall',true);
      assert.ok(crns.length>0);
      assert.ok(crns.every(crn=>sectionCrns.has(crn)),userId);
      assert.equal(scheduleService.rehydrateSectionsFromCrns(crns,courses).length,crns.length);
    }
  } finally {globalThis.localStorage=original;}
});

test('storage failures reject saves and malformed saved CRN lists do not crash rehydration', async () => {
  const original=globalThis.localStorage;
  globalThis.localStorage={getItem:()=>JSON.stringify({userId:'999999999',semester:'2026-Fall',crnList:{invalid:'object'}}),setItem:()=>{throw Error('Storage blocked');}};
  try {
    await assert.rejects(scheduleService.saveStudentSchedule('999999999','2026-Fall',[]),/Storage blocked/);
    assert.deepEqual(await scheduleService.getStudentSchedule('999999999'),[]);
    globalThis.localStorage.getItem=()=>JSON.stringify({userId:'999999999',semester:'2026-Fall',crnList:['1823',123,null]});
    assert.deepEqual(await scheduleService.getStudentSchedule('999999999'),['1823']);
  } finally { globalThis.localStorage=original; }
});

test('a real student ID never inherits a demo schedule and demo storage is isolated',async()=>{
 const previous=globalThis.localStorage;const storage=new Map();
 globalThis.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
 try {
   assert.deepEqual(await scheduleService.getStudentSchedule('441019283'),[]);
   await scheduleService.saveStudentSchedule('441019283','2026-Fall',['real']);
   assert.deepEqual(await scheduleService.getStudentSchedule('441019283','2026-Fall',true),['1823','2226','2197']);
   await scheduleService.clearStudentSchedule('441019283','2026-Fall',true);
   assert.deepEqual(await scheduleService.getStudentSchedule('441019283'),['real']);
 } finally {globalThis.localStorage=previous;}
});
