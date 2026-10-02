// Repair and verify component-first zero-credit courses using actual SIS class details.
const {chromium}=require('../../main_project/node_modules/playwright');
const fs=require('node:fs');const path=require('node:path');
const root=path.resolve(__dirname,'../../data_Schedule/live/2621');
const byId=(page,id)=>page.locator(`[id="${id}"]`);
const entry='https://sis.upm.edu.sa/psc/ps/EMPLOYEE/HRMS/c/SA_LEARNER_SERVICES.CLASS_SEARCH.GBL?Page=SSR_CLSRCH_ENTRY&Action=U';
(async()=>{
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
  manifest.complete=false;fs.writeFileSync(path.join(root,'manifest.json'),JSON.stringify(manifest,null,2));
  const browser=await chromium.connectOverCDP('http://127.0.0.1:9223');
  try{
    const page=browser.contexts()[0].pages().find(page=>page.url().includes('sis.upm.edu.sa'));
    for(const subject of manifest.subjects){
      const file=path.join(root,subject.code+'.json');const courses=JSON.parse(fs.readFileSync(file,'utf8'));
      for(const course of courses){
        // The original collector recorded exactly the first class's units.
        course.sections[0].units ??= course.credits;
        if(course.credits!==0)continue;
        await page.goto(entry);
        await byId(page,'CLASS_SRCH_WRK2_STRM$35$').selectOption('2621');
        await byId(page,'SSR_CLSRCH_WRK_SUBJECT_SRCH$0').selectOption(subject.code);
        await byId(page,'SSR_CLSRCH_WRK_SSR_EXACT_MATCH1$1').selectOption('');
        await byId(page,'SSR_CLSRCH_WRK_CATALOG_NBR$1').fill('');
        await byId(page,'SSR_CLSRCH_WRK_SSR_OPEN_ONLY$3').uncheck();
        await byId(page,'CLASS_SRCH_WRK2_SSR_PB_CLASS_SRCH').click();
        for(let attempt=0;attempt<150;attempt++){
          if(await page.locator('a[id^="MTG_CLASS_NBR$"]').count()||page.frames().some(frame=>/^(modWin|ptModFrame)_/.test(frame.name())))break;
          await page.waitForTimeout(200);
        }
        const dialog=page.frames().find(frame=>/^(modWin|ptModFrame)_/.test(frame.name()));
        if(dialog)await byId(dialog,'#ICSave').click();
        await page.locator('a[id^="MTG_CLASS_NBR$"]').first().waitFor();
        const allLinks=await page.locator('a[id^="MTG_CLASS_NBR$"]').evaluateAll(links=>links.map(link=>({id:link.id,crn:link.innerText.trim()})));
        const links=allLinks.filter(link=>course.sections.some(section=>section.crn===link.crn));
        if(links.length!==course.sections.length)throw Error(`Changed class count for ${course.courseCode}`);
        for(const link of links){
          await byId(page,link.id).click();await byId(page,'SSR_CLS_DTL_WRK_CLASS_NBR').waitFor();
          const crn=await byId(page,'SSR_CLS_DTL_WRK_CLASS_NBR').innerText();
          if(crn.trim()!==link.crn)throw Error('Class identity mismatch');
          const raw=await byId(page,'SSR_CLS_DTL_WRK_UNITS_RANGE').innerText();const units=/^(\d+(?:\.\d+)?) units?$/i.exec(raw.trim());
          if(!units)throw Error(`Unrecognized units for ${link.crn}: ${raw}`);
          course.sections.find(section=>section.crn===link.crn).units=Number(units[1]);
          await byId(page,'CLASS_SRCH_WRK2_SSR_PB_BACK').click();await byId(page,link.id).waitFor();
        }
        const positive=[...new Set(course.sections.map(section=>section.units).filter(units=>units>0))];
        if(positive.length>1)throw Error(`Mixed positive component credit values for ${course.courseCode}: ${positive}`);
        course.credits=Math.max(...course.sections.map(section=>section.units));
        console.log(`${course.courseCode}: verified ${course.credits} academic credits across ${links.length} components`);
      }
      fs.writeFileSync(file,JSON.stringify(courses,null,2));
    }
    manifest.complete=true;manifest.componentCreditsVerifiedAt=new Date().toISOString();fs.writeFileSync(path.join(root,'manifest.json'),JSON.stringify(manifest,null,2));
  }finally{await browser.close();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
