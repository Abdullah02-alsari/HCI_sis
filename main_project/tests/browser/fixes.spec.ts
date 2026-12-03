import { test, expect, type Page } from '@playwright/test';

/**
 * Browser checks for the December 2026 fixes: sign-in rules, the /api dev endpoint,
 * lecture/lab completeness, and the honest override petition.
 */
const DEMO_PASSWORD = 'Demo@2026';

async function english(page: Page) {
  const toggle = page.getByRole('button', { name: 'Change language' });
  if (await toggle.count() && (await toggle.innerText()).includes('English')) await toggle.click();
}

async function signIn(page: Page, id: string, password: string) {
  await page.locator('#upm-user').fill(id);
  await page.locator('#upm-password').fill(password);
  await page.locator('.upm-login-submit').click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('offline sign-in rejects a wrong demo password and an unverifiable ID', async ({ page }) => {
  await page.route('**/api/sis-login', route => route.fulfill({ status: 503, body: 'offline' }));
  await signIn(page, '441019283', 'wrong-password');
  await expect(page.locator('.upm-login-error')).toContainText(/441019283/);
  await signIn(page, '123456789', 'anything');
  await expect(page.locator('.upm-login-error')).toBeVisible();
  await expect(page.locator('#upm-user')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('upm_auth_user'))).toBeNull();
});

test('the dev server /api/sis-login verifies demo accounts (no mock)', async ({ page }) => {
  await signIn(page, '442005511', 'wrong-password');
  await expect(page.locator('.upm-login-error')).toContainText(/Invalid student ID or password/);
  await signIn(page, '442005511', DEMO_PASSWORD);
  await expect(page.locator('#upm-user')).toHaveCount(0);
  const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('upm_auth_user')!));
  expect(saved).toMatchObject({ id: '442005511', name: 'Sara Al-Otaibi', profileMode: 'demo' });
});

test('a course whose labs are not paired by number cannot be confirmed without a lab', async ({ page }) => {
  await signIn(page, '441019283', DEMO_PASSWORD);
  await english(page);
  // AI 361 has one lecture and two labs (LB01, LB02); mark its prerequisite MATH 204 as passed.
  await page.evaluate(() => {
    const key = 'upm_transcript_441019283';
    const record = JSON.parse(localStorage.getItem(key)!);
    record.terms[0].courses.push({ ...record.terms[0].courses[0], courseCode: 'MATH 204', status: 'Passed', grade: 'A' });
    localStorage.setItem(key, JSON.stringify(record));
  });
  await page.reload();
  await english(page);
  await page.locator('.portal-side-link').filter({ hasText: /^Registration$/ }).click();
  const pill = page.getByRole('button', { name: 'AI', exact: true });
  if (await pill.count()) await pill.click();
  else await page.locator('select').filter({ has: page.locator('option[value="AI"]') }).selectOption('AI');
  for (const name of ['Hide completed', 'Eligible only']) {
    const filter = page.getByRole('button', { name: new RegExp(name) });
    if (await filter.getAttribute('aria-pressed') === 'true') await filter.click();
  }
  await page.getByPlaceholder(/^Search .* courses/).fill('AI 361');
  await page.getByTitle('Expand all courses').click();
  const lecture = page.locator('div.border-2').filter({ hasText: 'L01-LEC' }).last();
  await lecture.getByRole('button').first().click();
  await expect(page.getByText(/Also choose a lab section/).first()).toBeVisible();
  await page.getByRole('button', { name: /Confirm registration/i }).click();
  await expect(page.getByText(/AI 361 is incomplete: add a lab section/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Confirm Schedule', exact: true })).toBeDisabled();
});

test('override petition is saved locally with a real reference and an email draft', async ({ page }) => {
  await signIn(page, '441019283', DEMO_PASSWORD);
  await english(page);
  await page.locator('.portal-side-link').filter({ hasText: 'Voice Assistant Ziyad' }).click();
  await page.getByTitle('Mute voice').click();
  const command = page.getByPlaceholder('Ask Ziyad anything…');
  await command.fill('open override petition for AI 418');
  await command.press('Enter');
  const dialog = page.locator('.upm-override-modal');
  await expect(dialog).toBeVisible();
  await expect(dialog).not.toContainText('30 من أصل 30');
  await expect(dialog).not.toContainText('10842');
  await dialog.locator('#override-certify').check();
  await dialog.getByRole('button', { name: /Save & prepare email/ }).click();
  await expect(dialog.getByRole('status')).toContainText('PET-441019283-001');
  await expect(dialog.getByRole('link', { name: /Open email draft/ })).toHaveAttribute('href', /^mailto:\?subject=Override%20request/);
  await expect(page.getByText(/OVR-2026/)).toHaveCount(0);
  const saved = JSON.parse(await page.evaluate(() => localStorage.getItem('upm_petitions_441019283')!));
  expect(saved).toHaveLength(1);
});
