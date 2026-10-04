import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const cache = new Map();
async function moduleFrom(name) {
  if (cache.has(name)) return cache.get(name);
  let source = readFileSync(new URL(`../src/${name}.ts`,import.meta.url),'utf8');
  const imports=[...source.matchAll(/from '(\.\.?\/[^']+)'/g)];
  for(const [,relative] of imports) {
    const url=new URL(relative+'.ts',new URL(`../src/${name}.ts`,import.meta.url));
    const path=url.pathname.split('/src/')[1].replace(/\.ts$/,'');
    const imported=await moduleFrom(path);
    source=source.replace(`from '${relative}'`,`from '${imported.url}'`);
  }
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ESNext}}).outputText;
  const url='data:text/javascript;base64,'+Buffer.from(js).toString('base64');
  const exports=await import(url);const result={url,exports};cache.set(name,result);return result;
}
const {parseTranscriptText,outcomeForGrade,passedCourseCodes,completedCredits}=(await moduleFrom('utils/transcript')).exports;
const {evaluateRule,getCourseEligibility,sectionAvailability,missingComponents}=(await moduleFrom('utils/eligibility')).exports;
const {checkSectionConflict}=(await moduleFrom('utils/conflictDetector')).exports;
const {generateIcsCalendar}=(await moduleFrom('utils/calendarExporter')).exports;
const {resolveStudyPlanIdentities,mergeStudyPlanCourses}=(await moduleFrom('utils/studyPlan')).exports;
const transcript={confirmed:true,sourceName:'test.csv',entries:parseTranscriptText('MATH204,Linear Algebra,3,A\nCS 112,Programming,4,F\nCS112,Programming,4,B+\nAI305,Machine Learning,4,IP\nENGL101,Composition,3,W\nPHYS101,Physics,4,UNKNOWN')};
const section={crn:'1',section:'L01',type:'Lecture',status:'open',days:['Sunday'],startTime:'08:00',endTime:'09:00',room:'A',instructor:'Tutor',availableSeats:1};
const course={courseCode:'AI 305',courseName:'Machine Learning',department:'AI',credits:4,prerequisites:'MATH 204',sections:[section]};
test('transcript parser normalizes codes and excludes failed, withdrawn, unfinished and unknown attempts',()=>{
  assert.equal(transcript.entries.length,6);assert.deepEqual([...passedCourseCodes(transcript)],['MATH 204','CS 112']);assert.equal(completedCredits(transcript),7);
  assert.equal(outcomeForGrade('85'),'unknown');assert.equal(outcomeForGrade('D'),'passed');assert.equal(outcomeForGrade('IC'),'in-progress');
  assert.equal(passedCourseCodes({...transcript,confirmed:false}).size,0);
});
test('repeated passes count credits once and no course name is mistaken for a grade',()=>{
  const entries=parseTranscriptText('MATH 101,Calculus I,4,A\nMATH101,Calculus I,4,B');assert.equal(completedCredits({confirmed:true,entries}),4);
  assert.equal(parseTranscriptText('CS 111 Introduction to Computing')[0].outcome,'unknown');
});
test('explicit prerequisite AND/OR and parentheses honor alternatives, missing courses and credit thresholds',()=>{
  const passed=new Set(['CS 112','MATH 204']);
  assert.equal(evaluateRule('CS112 AND (MATH 204 OR MATH 101)',passed).state,'eligible');
  assert.equal(evaluateRule('CS112, MATH101',passed).state,'blocked');
  assert.equal(evaluateRule('CS 112 OR MATH 101',passed).state,'eligible');
  assert.equal(evaluateRule('Credit Hours >= 98',passed,97).state,'blocked');
  assert.equal(evaluateRule('Credit Hours >= 98',passed,98).state,'eligible');
  for(const rule of ['**','Senior Status','College Approval','EE 231, EE ... (unreadable)','(CS 112','CS 112,']) assert.notEqual(evaluateRule(rule,passed).state,'eligible');
});
test('eligibility fails closed without processed transcript, respects prerequisites, completion, absent offerings and unknown rules',()=>{
  assert.equal(getCourseEligibility(course,null).state,'review');assert.equal(getCourseEligibility(course,transcript).state,'eligible');
  assert.equal(getCourseEligibility({...course,prerequisites:'AI 361'},transcript).state,'blocked');
  assert.equal(getCourseEligibility({...course,courseCode:'CS 112',sections:[]},transcript).state,'completed');
  assert.equal(getCourseEligibility({...course,sections:[]},transcript).state,'blocked');
  assert.equal(getCourseEligibility({...course,prerequisites:undefined},transcript).state,'review');
  assert.equal(getCourseEligibility({...course,corequisites:'PHYS 102'},transcript).state,'blocked');
  assert.equal(getCourseEligibility({...course,corequisites:'PHYS 102'},transcript,undefined,'standard',[{...section,courseCode:'PHYS 102'}]).state,'eligible');
});
test('published corequisites cannot erase an unmet official study-plan corequisite',()=>{
  const requirement={id:'test',code:'AI 305',title:'Machine learning',credits:4,kind:'course',prerequisites:'MATH 204',corequisites:'PHYS 102'};
  const plan={periods:[{requirements:[requirement]}]};
  const offered={...course,corequisites:''};
  assert.equal(getCourseEligibility(offered,transcript,plan).state,'blocked');
  assert.equal(getCourseEligibility(offered,transcript,plan,'standard',[{...section,courseCode:'PHYS 102'}]).state,'eligible');
});
test('full, closed, waitlisted and missing-time classes stay unselectable; zero seats never defaults to availability',()=>{
  assert.equal(sectionAvailability(section).state,'eligible');
  for(const patch of [{availableSeats:0},{status:'closed'},{status:'waitlist'},{status:'unknown'}]) assert.equal(sectionAvailability({...section,...patch}).state,'blocked');
  assert.equal(sectionAvailability({...section,startTime:'TBA'}).state,'review');
});
test('every meeting pattern participates in conflict checks and calendar export uses source dates in Riyadh time',()=>{
  const multi={...section,meetings:[{...section,dates:'2026/08/30 - 2026/12/17'},{...section,days:['Tuesday'],startTime:'13:00',endTime:'14:00',dates:'2026/08/30 - 2026/12/17'}]};
  assert.equal(checkSectionConflict({...section,days:['Tuesday'],startTime:'13:30',endTime:'14:30'},[{...multi,courseCode:'AI 305'}]).hasConflict,true);
  const ics=generateIcsCalendar([{...multi,courseCode:'AI 305',courseName:'Title, semicolon; injection\nEND:VEVENT',credits:4}]);
  assert.equal(ics.match(/BEGIN:VEVENT/g).length,2);assert.match(ics,/DTSTART:20260830T050000Z/);assert.match(ics,/DTSTART:20260901T100000Z/);assert.match(ics,/UNTIL=20261217T205900Z/);
  assert.ok(ics.split('\r\n').every(line=>Buffer.byteLength(line)<=75));
});
test('required component checks catch missing labs and resolve only exact proven SIS course identities',()=>{
  const primary={...section,courseCode:'AI 305',classComponents:'Lab Required, Lecture Required'};
  assert.deepEqual(missingComponents([primary]),['AI 305: add a required lab section']);assert.deepEqual(missingComponents([primary,{...primary,crn:'2',type:'Lab'}]),[]);
  const plans=[{id:'ce',periods:[{requirements:[{code:'CE 201',title:'Statics',blockedCodes:['CE 201']}]}]}];
  const offerings=[{courseCode:'CE 201',courseName:'Statics',credits:3,sections:[{...section,enrollmentRequirements:''}]}];
  assert.deepEqual(resolveStudyPlanIdentities(plans,offerings)[0].periods[0].requirements[0].blockedCodes,[]);
  assert.deepEqual(resolveStudyPlanIdentities(plans,[{...offerings[0],courseName:'Strength of Materials'}])[0].periods[0].requirements[0].blockedCodes,['CE 201']);
  assert.deepEqual(plans[0].periods[0].requirements[0].blockedCodes,['CE 201']);
  assert.equal(mergeStudyPlanCourses([{...course,credits:3}],[{periods:[{requirements:[{code:'AI 305',credits:4,kind:'course'}]}]}],true)[0].credits,3);
});
