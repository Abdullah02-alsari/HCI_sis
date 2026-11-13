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
const {parseTranscriptText,parseTranscriptMetadata,resolveTranscriptMajor,isUsableTranscript,outcomeForGrade,passedCourseCodes,completedCredits}=(await moduleFrom('utils/transcript')).exports;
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

test('explicit transcript headers work when grade and credits precede the course code',()=>{
  for (const text of [
    'Grade,Credits,Course Code,Title\nA,3,EE 201,Electric Circuits',
    'Credits,Title,Grade,Subject,Number\n3,Electric Circuits,A,EE,201',
  ]) {
    const entries=parseTranscriptText(text);
    assert.equal(entries.length,1);
    assert.equal(entries[0].courseCode,'EE 201');
    assert.equal(entries[0].outcome,'passed');
    assert.equal(entries[0].credits,3);
  }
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

const {creditPolicy,creditLimitIssue}=(await moduleFrom('utils/creditPolicy')).exports;
const {validateSchedule,selectCanonicalSection}=(await moduleFrom('services/registrationService')).exports;
const {validateOfferingCatalog}=(await moduleFrom('utils/catalogIntegrity')).exports;
const {authService}=(await moduleFrom('services/authService')).exports;

test('GPA is extracted only from explicit unambiguous cumulative metadata, never inferred from grades',()=>{
  assert.equal(parseTranscriptMetadata('Term GPA: 3.75').cumulativeGpa,undefined);
  assert.equal(parseTranscriptMetadata('Cumulative GPA: 1.99 / 4').cumulativeGpa,1.99);
  assert.equal(parseTranscriptMetadata('CGPA,2.00').cumulativeGpa,2);
  assert.equal(parseTranscriptMetadata('Cumulative GPA: 4.5 / 4').cumulativeGpa,undefined);
  assert.equal(parseTranscriptMetadata('Cumulative GPA: 1.5\nCumulative GPA: 2.5').cumulativeGpa,undefined);
  assert.equal(parseTranscriptMetadata('Student ID: 999888777').studentId,'999888777');
  assert.equal(parseTranscriptMetadata('Student ID: 999888777\nStudent ID: 999888778').studentIdConflict,true);
  assert.equal(isUsableTranscript(null),false);assert.equal(isUsableTranscript({confirmed:true,sourceName:'invalid.csv',entries:{}}),false);
  assert.equal(isUsableTranscript(transcript),true);
  assert.equal(parseTranscriptText('CS111 Introduction to C')[0].outcome,'unknown');
});

test('GPA below 2 has an inclusive 11-credit limit; exactly 2 has 18; missing/invalid GPA never defaults to good standing',()=>{
  for(const gpa of [0,1,1.99]) {
    const data={...transcript,cumulativeGpa:gpa};
    assert.equal(creditPolicy(data).maxCredits,11);assert.equal(creditLimitIssue(11,data),null);
    assert.ok(creditLimitIssue(12,data));
  }
  assert.equal(creditPolicy({...transcript,cumulativeGpa:2}).maxCredits,18);
  assert.equal(creditLimitIssue(18,{...transcript,cumulativeGpa:2}),null);
  assert.ok(creditLimitIssue(19,{...transcript,cumulativeGpa:2}));
  for(const gpa of [undefined,null,NaN,Infinity,-1,6]) assert.equal(creditPolicy({...transcript,cumulativeGpa:gpa}).maxCredits,null);
});

test('canonical registration validates the whole schedule and counts paired components once at the 11-credit boundary',()=>{
  const offerings=[4,4,3,1].map((credits,index)=>({...course,courseCode:`CS ${300+index}`,credits,prerequisites:'',sections:[{...section,crn:String(100+index),days:['Sunday'],startTime:`${String(8+index).padStart(2,'0')}:00`,endTime:`${String(9+index).padStart(2,'0')}:00`}]}));
  const context={courses:offerings,transcript:{...transcript,cumulativeGpa:1.5},route:'standard'};
  const valid=validateSchedule(['100','101','102'],context);
  assert.deepEqual(valid.issues,[]);assert.equal(valid.credits,11);
  const rejected=selectCanonicalSection(['100','101','102'],'CS 303','103',context);
  assert.ok(rejected.issues.length);assert.equal(validateSchedule(['100','101','102','103'],context).credits,12);
  assert.ok(validateSchedule(['nonexistent'],context).issues.some(issue=>issue.includes('does not exist')));
  assert.ok(selectCanonicalSection([],'CS 999','100',context).issues.length);
  assert.ok(validateSchedule(['100','100'],context).issues.some(issue=>issue.includes('Duplicate')));
  assert.equal(validateSchedule(['100'],context).sections[0].credits,4);
  assert.ok(validateSchedule(['100'],{...context,studentId:'999888777',transcript:{...context.transcript,studentId:'999888776'}}).issues.some(issue=>issue.includes('different student')));
  const paired={...offerings[0],department:'MATH',courseCode:'MATH 101',sections:[{...offerings[0].sections[0],section:'L01'},{...offerings[0].sections[0],crn:'200',section:'T01',type:'Tutorial',days:['Monday']}]};
  const pairResult=selectCanonicalSection([],'MATH 101','100',{...context,courses:[paired]});
  assert.deepEqual(pairResult.issues,[]);assert.equal(pairResult.credits,4);assert.equal(pairResult.sections.length,2);
});

test('catalog integrity rejects extra/duplicate classes, course-credit errors and incomplete subject counts',()=>{
  const catalog=[{...course,department:'AI'}];const subjects=[{code:'AI',courses:1,sections:1}];
  assert.deepEqual(validateOfferingCatalog(catalog,subjects,true),[]);
  assert.ok(validateOfferingCatalog(catalog,subjects,false).length);
  assert.ok(validateOfferingCatalog([...catalog,...catalog],subjects,true).length);
  assert.ok(validateOfferingCatalog([{...course,credits:NaN}],subjects,true).length);
  assert.ok(validateOfferingCatalog(catalog,[{code:'AI',courses:1,sections:2}],true).length);
});

test('profile switching preserves actual major and rejects unknown IDs instead of inventing AI/standing/email',async()=>{
  const previous=globalThis.localStorage;const storage=new Map();
  globalThis.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)};
  try {
    await assert.rejects(authService.login({emailOrId:'999777666'}),/No saved profile/);
    const user={id:'999777666',name:'Test',email:'',department:'CE',program:'Civil Engineering',standing:'Local planning profile'};
    authService.createPlanningProfile(user);
    assert.equal((await authService.login({emailOrId:user.id})).department,'CE');
    assert.equal((await authService.login({emailOrId:user.id})).email,'');
    assert.equal((await authService.loginDemo('441019283')).profileMode,'demo');
    await authService.logout();assert.equal(authService.getCurrentUser(),null);
    storage.set('upm_auth_user',JSON.stringify({id:'fake'}));assert.equal(authService.getCurrentUser(),null);
  } finally {globalThis.localStorage=previous;}
});

const {parseTranscriptRows,extractPdfRows}=(await moduleFrom('utils/transcriptRows')).exports;

test('column headers determine grade and credit positions, including grade-first and repeated attempts',()=>{
 const rows=parseTranscriptRows('Course Code,Course Title,Grade,Credit Hours,Quality Points\nCS112,Programming,B+,4,14\nCS112,Programming,F,4,0\nMATH204,Linear Algebra,W,3,0');
 assert.deepEqual(rows.entries.map(entry=>[entry.courseCode,entry.credits,entry.outcome]),[['CS 112',4,'passed'],['CS 112',4,'failed'],['MATH 204',3,'withdrawn']]);
 assert.deepEqual(passedCourseCodes({confirmed:true,entries:rows.entries}),new Set(['CS 112']));
 assert.equal(completedCredits({confirmed:true,entries:rows.entries}),4);
});

test('quoted CSV titles and separate subject/number columns remain intact',()=>{
 const rows=parseTranscriptRows('Subject,Course Number,Course Title,Grade,Units\nCS,112,"Programming, Objects and Data",B+,4');
 assert.equal(rows.entries.length,1);assert.equal(rows.entries[0].title,'Programming, Objects and Data');
 assert.equal(rows.entries[0].courseCode,'CS 112');assert.equal(rows.entries[0].credits,4);assert.equal(rows.entries[0].outcome,'passed');
});

test('PDF items written column by column are reconstructed into actual spatial rows',()=>{
 const item=(str,x,y,width=30)=>({str,transform:[1,0,0,1,x,y],width});
 const text=extractPdfRows([item('F',320,650,6),item('Grade',320,700),item('A',320,675,6),item('CS 112',40,675),item('CS 201',40,650),item('Course Code',40,700,60),item('Credits',400,700),item('4',400,675,6),item('3',400,650,6),item('Course Title',140,700,60),item('Programming',140,675,70),item('Discrete Systems',140,650,80)]);
 const rows=parseTranscriptRows(text).entries;
 assert.deepEqual(rows.map(row=>[row.courseCode,row.grade,row.credits,row.outcome]),[['CS 112','A',4,'passed'],['CS 201','F',3,'failed']]);
});

test('side-by-side PDF tables parse each explicit course column without shifting grades',()=>{
 const rows=parseTranscriptRows('Course Code\tCourse Title\tCredits\tGrade\tCourse Code\tCourse Title\tGrade\tCredits\nCS112\tProgramming\t4\tA\tMATH204\tAlgebra\tF\t3').entries;
 assert.deepEqual(rows.map(row=>[row.courseCode,row.grade,row.credits]),[['CS 112','A',4],['MATH 204','F',3]]);
});

test('prerequisite notes, GPA summaries and unsupported layouts never become passed attempts',()=>{
 assert.equal(parseTranscriptText('Prerequisite: CS112 Programming 4 A').length,0);
 assert.equal(parseTranscriptText('CS112 Programming C 4')[0].outcome,'unknown');
 assert.equal(parseTranscriptText('CS112 Programming 4 A AI305 Machine Learning 4 F')[0].outcome,'unknown');
 assert.ok(parseTranscriptRows('CS112 Programming C 4').warnings.length);
});

test('major comes from explicit metadata and never from the courses a student took',()=>{
 assert.equal(parseTranscriptMetadata('CS112,Programming,4,A\nAI305,Machine Learning,4,A').majorCode,undefined);
 assert.equal(parseTranscriptMetadata('Major: Software Engineering\nCS112,Programming,4,A').majorCode,'SE');
 assert.equal(parseTranscriptMetadata('Program: B.S. in Computer Science').majorCode,'CS');
  assert.equal(parseTranscriptMetadata('Major: SoftwareEngineering').majorCode,'SE');
  assert.equal(parseTranscriptMetadata('التخصص: هندسة البرمجيات').majorCode,'SE');
 assert.equal(parseTranscriptMetadata('Program: Bachelor of Science\nMajor: Civil Engineering').majorCode,'CE');
 assert.equal(parseTranscriptMetadata('Major: Software Engineering\nMajor: Civil Engineering').majorConflict,true);
 for(const unsupported of ['Management Information Systems','Mechanical Engineering','Nursing','Computer Science and Artificial Intelligence']) assert.equal(resolveTranscriptMajor(unsupported),undefined);
});

test('adjacent PDF glyph fragments retain course codes instead of adding spaces inside them',()=>{
  const item=(str,x,width)=>({str,transform:[1,0,0,1,x,700],width});
  const line=extractPdfRows([item('C',40,6),item('S',46,6),item('112',52,18),item('Programming',140,70),item('4',300,6),item('A',350,6)]);
  assert.equal(parseTranscriptRows(line).entries[0].courseCode,'CS 112');
  assert.equal(parseTranscriptRows(line).entries[0].outcome,'passed');
});

test('SIS labeled prerequisite records recognize each required course without discarding extra restrictions',()=>{
 const rule='MATH102 : Calculus II (100030)\nPHYS102 : General Physics II (100037)';
 assert.equal(evaluateRule(rule,new Set(['MATH 102','PHYS 102'])).state,'eligible');
 assert.equal(evaluateRule(rule,new Set(['MATH 102'])).state,'blocked');
 assert.equal(evaluateRule('CS141 :Introduction to Computing for Engineers (667834)',new Set(['CS 141'])).state,'eligible');
 assert.equal(evaluateRule('CS141 :Introduction to Computing for Engineers minimum grade C (667834)',new Set(['CS 141'])).state,'review');
 assert.notEqual(evaluateRule(rule+'\nCollege approval required',new Set(['MATH 102','PHYS 102'])).state,'eligible');
});


test('unclassified enrollment relationships use the applicable plan corequisite without weakening explicit prerequisites',()=>{
 const requirement={id:'ee-lab',code:'EE 203',title:'Electric Circuits I Lab',credits:1,kind:'course',prerequisites:'',corequisites:'EE 201'};
 const plan={periods:[{requirements:[requirement]}]};
 const lab={...course,courseCode:'EE 203',courseName:requirement.title,credits:1,prerequisites:undefined,sections:[{...section,type:'Lab',prerequisites:'EE 201',prerequisiteKind:'unclassified-enrollment',enrollmentRequirements:'EE201 :Electric Circuits I (667984)'}]};
 const parent={...section,crn:'parent',courseCode:'EE 201',courseName:'Electric Circuits I',credits:3,days:['Monday']};
 assert.equal(getCourseEligibility(lab,transcript,plan).state,'blocked');
 assert.equal(getCourseEligibility(lab,transcript,plan,'standard',[parent]).state,'eligible');
 const explicit={...lab,sections:[{...lab.sections[0],prerequisiteKind:'explicit-prerequisite'}]};
 assert.equal(getCourseEligibility(explicit,transcript,plan,'standard',[parent]).state,'blocked');
 const unknown={...lab,sections:[{...lab.sections[0],prerequisiteKind:undefined}]};
 assert.equal(getCourseEligibility(unknown,transcript,plan,'standard',[parent]).state,'blocked');
 const extraPlan={periods:[{requirements:[{...requirement,prerequisites:'MATH 101'}]}]};
 assert.equal(getCourseEligibility(lab,transcript,extraPlan,'standard',[parent]).state,'blocked');
 const prose={...lab,sections:[{...lab.sections[0],enrollmentRequirements:'EE201 :Electric Circuits I (667984)\nCollege approval required'}]};
 assert.equal(getCourseEligibility(prose,transcript,plan,'standard',[parent]).state,'review');
 const grade={...lab,sections:[{...lab.sections[0],enrollmentRequirements:'EE201 :Electric Circuits I minimum grade C (667984)'}]};
 assert.equal(getCourseEligibility(grade,transcript,plan,'standard',[parent]).state,'review');
});

test('a saved lab becomes invalid when its required concurrent course is absent',()=>{
 const requirement={id:'lab',code:'EE 203',title:'Electric Circuits I Lab',credits:1,kind:'course',prerequisites:'',corequisites:'EE 201'};
 const main={...course,courseCode:'EE 201',prerequisites:'MATH 204',credits:3,sections:[{...section,crn:'main',type:'Lecture'}]};
 const lab={...course,courseCode:'EE 203',prerequisites:undefined,credits:1,sections:[{...section,crn:'lab',type:'Lab',days:['Monday'],classComponents:'Lab Required',prerequisites:'EE 201',prerequisiteKind:'unclassified-enrollment',enrollmentRequirements:'EE201 :Electric Circuits I (667984)'}]};
 const context={courses:[main,lab],transcript:{...transcript,cumulativeGpa:3},plan:{periods:[{requirements:[requirement]}]},route:'standard'};
 assert.deepEqual(validateSchedule(['main','lab'],context).issues,[]);
 assert.equal(validateSchedule(['main','lab'],context).credits,4);
 assert.ok(validateSchedule(['lab'],context).issues.some(issue=>issue.includes('EE 201')));
});


const {majorTermEligibility,academicTermFromLabel,periodAcademicTerm}=(await moduleFrom('utils/majorTerm')).exports;
const realPlan=id=>JSON.parse(readFileSync(new URL(`../src/data/studyPlans/${id}.json`,import.meta.url),'utf8'));
const {loadPlanSelection,savePlanSelection}=(await moduleFrom('services/planPreference')).exports;

test('plan preferences persist per student, major and demo mode and reject invalid saved plans',()=>{
 const previous=globalThis.localStorage; const storage=new Map();
 globalThis.localStorage={getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)};
 const user={id:'999444333',department:'AI',profileMode:'local'};
 const plans=[realPlan('ai-v2'),realPlan('ai-normal'),realPlan('ee-6')];
 const fallback={id:'ai-v2',route:'standard'};
 try {
  assert.deepEqual(loadPlanSelection(user,plans,'ai-v2'),fallback);
  assert.equal(savePlanSelection(user,{id:'ai-normal',route:'coop'}),true);
  assert.deepEqual(loadPlanSelection(user,plans,'ai-v2'),{id:'ai-normal',route:'coop'});
  assert.deepEqual(loadPlanSelection({...user,id:'999444334'},plans,'ai-v2'),fallback);
  assert.deepEqual(loadPlanSelection({...user,profileMode:'demo'},plans,'ai-v2'),fallback);
  assert.deepEqual(loadPlanSelection({...user,department:'EE'},plans,'ee-6'),{id:'ee-6',route:'standard'});
  savePlanSelection(user,{id:'ee-6',route:'standard'});
  assert.deepEqual(loadPlanSelection(user,plans,'ai-v2'),fallback);
  storage.set('upm_plan_999444333_AI','bad json');
  assert.deepEqual(loadPlanSelection(user,plans,'ai-v2'),fallback);
  globalThis.localStorage={getItem:()=>{throw Error('blocked')},setItem:()=>{throw Error('blocked')}};
  assert.deepEqual(loadPlanSelection(user,plans,'ai-v2'),fallback);
  assert.equal(savePlanSelection(user,{id:'ai-normal',route:'coop'}),false);
 } finally {globalThis.localStorage=previous;}
});

test('major courses follow first/second plan semesters for all nine supplied majors',()=>{
 const cases=[['ee-6','EE 201','EE 202'],['ai-v2','AI 305','AI 306'],['fc-7','FC 281','FC 112'],['se-1','SE 311','SE 262'],['ae-2','AE 211','AE 212'],['ce-3','CE 201','CE 303'],['intd-4','INTD 101','INTD 102'],['bsa-5','BSA 330','BSA 201'],['ihm','HOSP 101','HOSP 192']];
 for(const [id,first,second] of cases){
  const plan=realPlan(id);
  assert.equal(majorTermEligibility(first,plan,'standard','fall').state,'eligible',id+' first/fall');
  assert.equal(majorTermEligibility(first,plan,'standard','spring').state,'blocked',id+' first/spring');
  assert.equal(majorTermEligibility(second,plan,'standard','spring').state,'eligible',id+' second/spring');
  assert.equal(majorTermEligibility(second,plan,'standard','fall').state,'blocked',id+' second/fall');
 }
});

test('shared subjects and foreign-prefix courses are exempt for the actual student major',()=>{
 const plan=realPlan('ai-v2');
 for(const code of ['SE 262','FC 313','MATH 102','ENGL 102','CS 112','PHYS 102']) {
  assert.equal(majorTermEligibility(code,plan,'standard','fall','AI').state,'eligible');
  assert.equal(majorTermEligibility(code,plan,'standard','spring','AI').state,'eligible');
 }
 assert.equal(majorTermEligibility('SE 262',realPlan('se-1'),'standard','fall','SE').state,'blocked');
});

test('selected plan version, summer periods, co-op routes and unknown placements are respected',()=>{
 assert.equal(majorTermEligibility('AI 407',realPlan('ai-v2'),'standard','fall').state,'blocked');
 assert.equal(majorTermEligibility('AI 407',realPlan('ai-normal'),'standard','fall').state,'eligible');
 assert.equal(majorTermEligibility('EE 394',realPlan('ee-6'),'standard','summer').state,'eligible');
 assert.equal(majorTermEligibility('EE 394',realPlan('ee-6'),'standard','spring').state,'blocked');
 assert.equal(majorTermEligibility('AI 493',realPlan('ai-v2'),'coop','spring').state,'eligible');
 assert.equal(majorTermEligibility('AI 493',realPlan('ai-v2'),'coop','fall').state,'blocked');
 assert.equal(majorTermEligibility('EE 404',realPlan('ee-6'),'standard','fall').state,'review');
 assert.equal(majorTermEligibility('CS 112',undefined,'standard','fall','CS').state,'review');
 assert.equal(majorTermEligibility('EE 201',realPlan('ee-6'),'standard',null).state,'review');
 assert.equal(academicTermFromLabel('Acad Year 2026 - 2027 Fall'),'fall');
 assert.equal(academicTermFromLabel('Spring Semester'),'spring');
 assert.equal(academicTermFromLabel('Summer'),'summer');
 assert.equal(academicTermFromLabel('unknown'),null);
 assert.equal(academicTermFromLabel('Fall / Spring'),null);
 assert.equal(periodAcademicTerm({id:'early-exit',label:'High diploma exit',level:6}),null);
 assert.equal(periodAcademicTerm({id:'level-4',label:'Year 2, semester 1',level:4}),null);
});

test('term restrictions block canonical selection and saved schedules while passed courses remain completed',()=>{
 const requirement={id:'season',code:'AI 305',title:'Machine Learning',credits:4,kind:'course',prerequisites:'MATH 204',corequisites:''};
 const plan={majorCode:'AI',periods:[{id:'level-6',label:'Year 3, semester 2',level:6,requirements:[requirement]}]};
 const offered={...course,academicTerm:'fall'};
 const data={...transcript,cumulativeGpa:3};
 const context={courses:[offered],transcript:data,plan,route:'standard',majorCode:'AI'};
 assert.equal(getCourseEligibility(offered,data,plan).state,'blocked');
 assert.ok(selectCanonicalSection([],'AI 305','1',context).issues.length);
 assert.ok(validateSchedule(['1'],context).issues.length);
 assert.equal(getCourseEligibility({...offered,academicTerm:'spring'},data,plan).state,'eligible');
 const passed={...data,entries:[...data.entries,{courseCode:'AI 305',title:'Machine Learning',grade:'A',credits:4,outcome:'passed'}]};
 assert.equal(getCourseEligibility(offered,passed,plan).state,'completed');
 assert.equal(getCourseEligibility(offered,data,plan,'standard',[],undefined,'SE').state,'eligible');
});
