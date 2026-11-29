import { expect, test } from '@playwright/test';
import { resetData, signIn } from './helpers';

const soon = new Date(Date.now() + 40 * 3600 * 1000).toISOString();

test.beforeEach(async () => {
  await resetData([
    { kind: 'hackathon', title: 'E2E urgent hackathon', url: 'https://e2e.local/hack', apply_deadline: soon, prize_usd: 5000 },
    { kind: 'fellowship', title: 'E2E US only', url: 'https://e2e.local/us', apply_deadline: null, requirements: { citizenships_allowed: ['US'] } },
  ]);
});

test('magic link lands on the app subpath and survives a reload', async ({ page }) => {
  await signIn(page);
  await expect(page).toHaveURL(/\/tminus\/(#\/)?$/);
  await page.reload();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
});

test('want on Radar puts the find on the board with a ticking urgent clock', async ({ page }) => {
  await signIn(page);
  await page.goto('./#/radar');
  await expect(page.getByRole('heading', { name: 'E2E urgent hackathon' })).toBeVisible();
  await expect(page.getByText('E2E US only')).toHaveCount(0);
  await page.getByRole('button', { name: /I want this/ }).click();
  await expect(page.getByText('Radar is clear. New finds land here after each scan.')).toBeVisible();

  await page.goto('./#/');
  const row = page.locator('li.launch', { hasText: 'E2E urgent hackathon' });
  await expect(row).toHaveAttribute('data-urgent', 'true');
  const timer = row.getByRole('timer');
  const before = await timer.textContent();
  await page.waitForTimeout(1500);
  expect(await timer.textContent()).not.toBe(before);
});
