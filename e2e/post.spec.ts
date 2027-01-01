import { expect, test } from '@playwright/test';
import { connectDiscord, showPlanning, signIn } from './setup.ts';

test('an officer connects Discord, then creates a signup and sheet', async ({ page }) => {
  await signIn(page);
  await connectDiscord(page);

  await page.goto('/raids');
  await showPlanning(page);
  await expect(page.getByLabel('Create the signup and sheet')).toBeChecked();
  // Each run needs its own title, because the same raid is never posted twice.
  const title = `Hyjal ${Date.now()}`;
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Raid starts (your time)').fill('2032-01-06T20:00');
  await page.getByLabel('softres.it sheet').selectOption('Make a new sheet');
  await page.getByRole('button', { name: 'Preview' }).click();
  await expect(page.getByText('New, 2 per character')).toBeVisible();
  await expect(page).toHaveURL('/raids');
  await page.getByRole('button', { name: 'Post to Discord' }).click();
  await page.waitForURL('**/night/*');
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  // Other sites open beside the raid page, so nobody loses their place.
  await expect(page.getByRole('link', { name: /^Sign up/ })).toHaveAttribute('target', '_blank');
  const reserve = page.getByRole('link', { name: /^Reserve loot/ });
  await expect(reserve).toHaveAttribute('href', 'https://softres.it/raid/Ab12Cd34');
  await expect(reserve).toHaveAttribute('target', '_blank');

  // Thursday shares Tuesday's sheet. Any other day starts with a new one.
  await page.goto('/raids');
  await showPlanning(page);
  const chosen = page.getByLabel('softres.it sheet').locator('option:checked');
  await page.getByLabel('Raid starts (your time)').fill('2032-01-08T20:00');
  await expect(chosen).toContainText('Same as Hyjal');
  await page.getByLabel('Raid starts (your time)').fill('2032-01-09T20:00');
  await expect(chosen).toHaveText('Make a new sheet');
  // 8 PM in the test browser's time is still the same day in Eastern time.
  await expect(page.getByLabel('Title')).toHaveValue('Hyjal Summit, Fri Jan 9');

  // Every raid starts with the signup, until an officer gives it its own time.
  await page.getByText('More options').click();
  await page.getByRole('button', { name: 'Add a raid' }).click();
  const starts = page.getByLabel('Starts (your time)', { exact: true });
  await expect(starts).toHaveCount(3);
  for (const start of await starts.all()) await expect(start).toHaveValue('2032-01-09T20:00');
  await starts.nth(1).fill('2032-01-09T22:00');
  await page.getByLabel('Raid starts (your time)').fill('2032-01-10T19:30');
  await expect(starts.nth(0)).toHaveValue('2032-01-10T19:30');
  await expect(starts.nth(1)).toHaveValue('2032-01-09T22:00');
  await expect(starts.nth(2)).toHaveValue('2032-01-10T19:30');
});
