import { test, expect } from '@playwright/test';

for (const passed of [false,true]) test(`a course whose SIS sections are all unavailable is ${passed ? 'green when passed' : 'red with an explanation'}`,async({page})=>{
  await page.goto('/');
  await page.evaluate(passed=>{
    localStorage.clear();
    const id='999333220';
    localStorage.setItem('upm_auth_user',JSON.stringify({id,name:'Synthetic availability test',department:'AI',program:'Artificial Intelligence',profileMode:'local'}));
    localStorage.setItem('upm_transcripts',JSON.stringify({[id]:{confirmed:true,parserVersion:2,sourceName:'synthetic.csv',cumulativeGpa:3,gpaSource:'student',entries:[{courseCode:passed?'AE 474':'MATH 101',title:'Synthetic passed course',credits:3,grade:'A',outcome:'passed'}]}}));
  },passed);
  await page.reload();
  await page.getByRole('button',{name:'Course catalog',exact:true}).click();
  await page.locator('#department-select').selectOption('AE');
  await page.getByPlaceholder(/^Search in/).fill('AE 474');
  await expect(page.locator(`[data-course-state="${passed?'completed':'blocked'}"]`)).toHaveCount(1);
  await expect(page.getByText(passed?'Successfully completed and passed':'No available timed sections',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Expand All',exact:true}).click();
  await expect(page.getByRole('button',{name:'Select Section',exact:true})).toHaveCount(0);
});
