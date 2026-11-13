import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('confirmation and calendar export show every real meeting pattern of a section',async({page})=>{
  const errors:string[]=[]; page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/');
  await page.evaluate(()=>{
    localStorage.clear();
    const id='999333222';
    localStorage.setItem('upm_auth_user',JSON.stringify({id,name:'Synthetic audit',department:'AI',program:'Artificial Intelligence',profileMode:'local'}));
    localStorage.setItem('upm_transcripts',JSON.stringify({[id]:{confirmed:true,parserVersion:2,sourceName:'audit.csv',cumulativeGpa:3,gpaSource:'student',entries:[{courseCode:'ACCT 202',title:'Synthetic prerequisite',credits:3,grade:'A',outcome:'passed'}]}}));
  });
  await page.reload();
  await page.getByRole('button',{name:'Course catalog',exact:true}).click();
  await page.locator('#department-select').selectOption('ACCT');
  await page.getByPlaceholder(/^Search in/).fill('ACCT 431');
  await page.getByRole('button',{name:'Expand All',exact:true}).click();
  await page.locator('div.rounded-md.border.text-xs').filter({hasText:'CRN: 1763'}).getByRole('button',{name:'Select Section',exact:true}).click();
  await page.getByRole('button',{name:'Save schedule',exact:true}).click();
  const row=page.getByRole('dialog').getByRole('row').filter({hasText:'1763'});
  await expect(row).toContainText('Tuesday');
  await expect(row).toContainText('13:00 - 14:15');
  await expect(row).toContainText('Thursday');
  await expect(row).toContainText('14:20 - 15:35');
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button',{name:'Confirm Schedule',exact:true}).click();
  await expect(page.getByText('Schedule Saved Locally!',{exact:true})).toBeVisible();
  const downloadPromise=page.waitForEvent('download');
  await page.getByRole('button',{name:'Export to Calendar (.ics)',exact:true}).click();
  const download=await downloadPromise;
  const content=await readFile((await download.path())!,'utf8');
  expect(content.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  expect(content).toContain('BYDAY=TU'); expect(content).toContain('BYDAY=TH');
  expect(content).toContain('DTSTART:20260901T100000Z');
  expect(content).toContain('DTSTART:20260903T112000Z');
  expect(errors).toEqual([]);
});

test('blocked browser storage reports a demo login error without an unhandled rejection',async({page})=>{
  const errors:string[]=[]; page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/'); await page.evaluate(()=>localStorage.clear()); await page.reload();
  await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('Storage blocked','QuotaExceededError');};});
  await page.getByText('Explore demo profiles',{exact:true}).click();
  await page.getByRole('button',{name:'Abdulrahman Al-Ghamdi',exact:true}).click();
  await expect(page.getByRole('alert')).toContainText('This browser cannot save your profile');
  await expect(page.getByRole('button',{name:'Abdulrahman Al-Ghamdi',exact:true})).toBeEnabled();
  expect(errors).toEqual([]);
});

test('an invalid PDF reports an error and a subsequent valid upload still works',async({page})=>{
  const errors:string[]=[]; page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/'); await page.evaluate(()=>localStorage.clear()); await page.reload();
  await page.getByLabel('Student ID',{exact:true}).fill('999333221');
  await page.getByLabel('Your major').selectOption('EE');
  await page.getByLabel('Upload transcript',{exact:true}).setInputFiles({name:'corrupt.pdf',mimeType:'application/pdf',buffer:Buffer.from('invalid PDF')});
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('button',{name:'Build my schedule',exact:true}).click();
  await expect(page.getByText('Upload your transcript before opening your schedule.',{exact:true})).toBeVisible();
  await page.getByLabel('Upload transcript',{exact:true}).setInputFiles({name:'valid.csv',mimeType:'text/csv',buffer:Buffer.from('Cumulative GPA,3\nCourse Code,Title,Credits,Grade\nMATH 102,Calculus II,4,A')});
  await page.getByRole('button',{name:'Build my schedule',exact:true}).click();
  await expect(page.locator('#plan-major')).toHaveValue('EE');
  expect(errors).toEqual([]);
});
