// Read-only PeopleSoft class collector. Sign in in Edge; never stores credentials/cookies.
const { chromium } = require('../../main_project/node_modules/playwright');
const fs = require('node:fs');
const path = require('node:path');
const term = process.argv[2] || '2621';
const output = path.resolve(__dirname, '../../data_Schedule/live', term);
const entryUrl = 'https://sis.upm.edu.sa/psc/ps/EMPLOYEE/HRMS/c/SA_LEARNER_SERVICES.CLASS_SEARCH.GBL?Page=SSR_CLSRCH_ENTRY&Action=U';
const byId = (page,id) => page.locator(`[id="${id}"]`);
const dayMap = {Su:'Sunday',Mo:'Monday',Tu:'Tuesday',We:'Wednesday',Th:'Thursday',Fr:'Friday',Sa:'Saturday'};
function meeting(raw, room, instructor, dates) {
  const match = /^([A-Za-z]+)\s+(\d{1,2}:\d{2}\s*[AP]M)\s*-\s*(\d{1,2}:\d{2}\s*[AP]M)$/i.exec(raw.trim());
  function time(value) { const [,h,m,period] = /^(\d{1,2}):(\d{2})\s*([AP]M)$/i.exec(value); return `${String(Number(h)%12+(/PM/i.test(period)?12:0)).padStart(2,'0')}:${m}`; }
  return { days: match ? (match[1].match(/Su|Mo|Tu|We|Th|Fr|Sa/g) ?? []).map(day=>dayMap[day]) : [], startTime: match ? time(match[2]) : 'TBA', endTime: match ? time(match[3]) : 'TBA', room: room || 'TBA', instructor: instructor || 'TBA', dates, rawSchedule: raw };
}
function simpleRule(raw) {
  if (!raw.trim()) return '';
  // Keep plain course references searchable, but the source enrollment text does not classify pre/co requisites.
  const matches = [...raw.matchAll(/\b([A-Z]{2,6})\s*(\d{3})\s*:/g)];
  if (matches.length === 1 && !/\b(?:or|and|grade|minimum|concurrent|permission|standing|credits)\b/i.test(raw.replace(matches[0][0],''))) return `${matches[0][1]} ${matches[0][2]}`;
  return raw;
}
(async () => {
  fs.mkdirSync(output,{recursive:true});
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9223');
  const manifest = { term, termLabel:'', collectedAt:new Date().toISOString(), source:'https://sis.upm.edu.sa', scope:'Classes visible to the authenticated account; SIS applies campus restrictions', subjects:[], complete:false };
  const previousPath = path.join(output,'manifest.json');
  if (fs.existsSync(previousPath)) { const previous=JSON.parse(fs.readFileSync(previousPath,'utf8')); manifest.subjects=previous.subjects??[]; manifest.collectedAt=previous.collectedAt??manifest.collectedAt; }
  const saveManifest = () => fs.writeFileSync(path.join(output,'manifest.json'),JSON.stringify(manifest,null,2));
  try {
    const page = browser.contexts()[0].pages().find(page=>page.url().includes('sis.upm.edu.sa'));
    if (!page) throw new Error('Sign in to SIS in the connected Edge browser first');
    await page.goto(entryUrl);
    await byId(page,'SSR_CLSRCH_WRK_SUBJECT_SRCH$0').waitFor();
    const subjects = await byId(page,'SSR_CLSRCH_WRK_SUBJECT_SRCH$0').evaluate(select=>[...select.options].filter(option=>option.value).map(option=>({code:option.value,name:option.text})));
    manifest.termLabel = await byId(page,'CLASS_SRCH_WRK2_STRM$35$').locator(`option[value="${term}"]`).innerText();
    saveManifest();
    for (const subject of subjects) {
      if (manifest.subjects.some(item=>item.code===subject.code) && fs.existsSync(path.join(output,`${subject.code}.json`))) {console.log(`${subject.code}: already verified, resuming`);continue;}
      const existing = path.join(output,`${subject.code}.json`);
      let courses = [];
      await page.goto(entryUrl);
      await byId(page,'CLASS_SRCH_WRK2_SSR_PB_CLEAR').click();
      await page.waitForLoadState('networkidle');
      await byId(page,'CLASS_SRCH_WRK2_INSTITUTION$31$').selectOption('MNUNV');
      await page.waitForLoadState('networkidle');
      await byId(page,'CLASS_SRCH_WRK2_STRM$35$').selectOption(term);
      await page.waitForLoadState('networkidle');
      await byId(page,'SSR_CLSRCH_WRK_SUBJECT_SRCH$0').selectOption(subject.code);
      await page.waitForLoadState('networkidle');
      await byId(page,'SSR_CLSRCH_WRK_SSR_OPEN_ONLY$3').uncheck();
      await byId(page,'SSR_CLSRCH_WRK_OEE_IND$4').uncheck();
      await byId(page,'CLASS_SRCH_WRK2_SSR_PB_CLASS_SRCH').click();
      console.log(`${subject.code}: submitted search`);
      for (let attempt=0; attempt<150; attempt++) {
        const text=await page.locator('body').innerText();
        if (/class section\(s\) found|no classes|returns no results/i.test(text) || page.frames().some(frame=>/^(modWin|ptModFrame)_/.test(frame.name()))) break;
        if(attempt===149) throw new Error(`${subject.code}: search response timeout`);
        await page.waitForTimeout(200);
      }
      // Large-search confirmation is only an acknowledgement; no enrollment actions are used.
      const dialog = page.frames().find(frame=>/^(modWin|ptModFrame)_/.test(frame.name()));
      if (dialog) {console.log(`${subject.code}: accepting large-search warning`);await byId(dialog,'#ICSave').click();}
      await page.waitForFunction(()=>/class section\(s\) found|no classes|returns no results/i.test(document.body.innerText), null, {polling:100});
      await page.waitForTimeout(250);
      const summary = await page.locator('body').innerText();
      const total = /([\d,]+) class section\(s\) found/.exec(summary);
      if (!total && !/no classes found|no classes were found|returns no results/i.test(summary)) throw new Error(`Search did not return a verified result count for ${subject.code}`);
      const expected = total ? Number(total[1].replace(/,/g,'')) : 0;
      const rows = await page.locator('a[id^="MTG_CLASS_NBR$"]').evaluateAll(links=>links.map(link=>{
        const row=link.closest('tr'); const group=link.closest('div[id^="win0divSSR_CLSRSLT_WRK_GROUPBOX2$"]');
        const title=group?.querySelector('[id^="win0divSSR_CLSRSLT_WRK_GROUPBOX2GP$"]')?.innerText.trim() ?? '';
        const cells=[...row.cells]; return { linkId:link.id,crn:link.innerText.trim(),title,section:cells[1].innerText.split('\n')[0].trim(),status:cells[6].querySelector('img')?.alt?.toLowerCase() ?? 'unknown' };
      }));
      if (rows.length !== expected) throw new Error(`${subject.code}: ${rows.length} rows versus SIS count ${expected}; pagination/truncation needs inspection`);
      const criteria = /The following classes match[^\n]*(?:\n[^\n]*)?/.exec(summary)?.[0] ?? '';
      const map = new Map();
      for (const [index,row] of rows.entries()) {
        await byId(page,row.linkId).click();
        await byId(page,'SSR_CLS_DTL_WRK_CLASS_NBR').waitFor();
        const fields = await page.locator('span[id]').evaluateAll(spans=>Object.fromEntries(spans.filter(span=>!/PERSON_NAME/.test(span.id)).map(span=>[span.id,span.innerText.trim()])));
        if(fields.SSR_CLS_DTL_WRK_CLASS_NBR !== row.crn) throw new Error('Class identity changed during extraction');
        const number = key => /^-?\d+$/.test(fields[key]??'') ? Number(fields[key]) : null;
        const titleMatch = /^([A-Z]+\s*\d+[A-Z]?)\s*-\s*(.*)$/.exec(row.title);
        if (!titleMatch) throw new Error(`Missing course title for ${row.crn}`);
        const code = titleMatch[1].replace(/([A-Z])(\d)/,'$1 $2');
        const meetings = Object.keys(fields).filter(key=>/^MTG_SCHED\$\d+$/.test(key)).map(key=>{const suffix=key.split('$')[1]; return meeting(fields[key],fields[`MTG_LOC$${suffix}`],fields[`MTG_INSTR$${suffix}`],fields[`MTG_DATE$${suffix}`]);});
        const rawRule = fields.SSR_CLS_DTL_WRK_SSR_REQUISITE_LONG ?? '';
        const section = {crn:row.crn,section:row.section,type:({LEC:'Lecture',LAB:'Lab',TUT:'Tutorial',FLD:'Field',PRJ:'Project'})[row.section.split('-')[1]]??row.section.split('-')[1]??'Unknown',status:(fields.SSR_CLS_DTL_WRK_SSR_DESCRSHORT??row.status).toLowerCase(),...(meetings[0]??meeting('TBA','','','')),meetings,
          maxSeats:number('SSR_CLS_DTL_WRK_ENRL_CAP'),availableSeats:number('SSR_CLS_DTL_WRK_AVAILABLE_SEATS'),enrollmentTotal:number('SSR_CLS_DTL_WRK_ENRL_TOT'),waitlistCapacity:number('SSR_CLS_DTL_WRK_WAIT_CAP'),waitlistTotal:number('SSR_CLS_DTL_WRK_WAIT_TOT'),
          campus:fields.CAMPUS_TBL_DESCR??'',campusCode:fields.SSR_CLS_DTL_WRK_CAMPUS??'',location:fields.CAMPUS_LOC_VW_DESCR??'',academicCareer:fields.PSXLATITEM_XLATLONGNAME??'',classComponents:(fields['SSR_CLS_DTL_WRK_SSR_COMPONENT_LONG$273$']??'').replace(/<[^>]*>/g,''),enrollmentRequirements:rawRule,prerequisiteKind:'unclassified-enrollment',prerequisites:simpleRule(rawRule),description:fields.DERIVED_CLSRCH_DESCRLONG??'',notes:fields.SSR_CLS_DTL_WRK_SSR_CLS_TXB_MSG??''};
        const units=/^(\d+(?:\.\d+)?) units?$/i.exec(fields.SSR_CLS_DTL_WRK_UNITS_RANGE??'');
        if(!units) throw new Error(`Variable or missing units for ${code}: ${fields.SSR_CLS_DTL_WRK_UNITS_RANGE}`);
        section.units=Number(units[1]);
        if(!map.has(code)) map.set(code,{department:subject.code,courseCode:code,courseName:titleMatch[2].trim(),credits:Number(units[1]),sections:[]});
        map.get(code).credits=Math.max(map.get(code).credits,Number(units[1]));
        map.get(code).sections.push(section);
        await byId(page,'CLASS_SRCH_WRK2_SSR_PB_BACK').click();
        await byId(page,row.linkId).waitFor();
        if ((index+1)%25===0) console.log(`${subject.code}: ${index+1}/${rows.length} details`);
      }
      courses=[...map.values()];
      for(const course of courses){
        const positiveUnits=[...new Set(course.sections.map(section=>section.units).filter(units=>units>0))];
        if(positiveUnits.length>1)throw new Error(`Mixed positive component units need verification for ${course.courseCode}: ${positiveUnits}`);
      }
      fs.writeFileSync(existing,JSON.stringify(courses,null,2));
      manifest.subjects.push({...subject,sections:expected,courses:courses.length,criteria,checkedAt:new Date().toISOString()}); saveManifest();
      console.log(`${subject.code}: ${courses.length} courses, ${expected} sections verified`);
    }
    manifest.complete=true; manifest.completedAt=new Date().toISOString(); saveManifest(); console.log('COMPLETE',manifest.subjects.reduce((sum,item)=>sum+item.sections,0),'sections');
  } catch(error) { manifest.error=error.message;saveManifest();throw error; }
  finally {await browser.close();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
