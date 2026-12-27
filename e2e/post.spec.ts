import { expect, test } from '@playwright/test';

test('an officer connects Discord, then creates a signup and sheet', async ({ page }) => {
  await page.goto('/officer#key=browser-test');
  await expect(page).toHaveURL('/');
  await page.goto('/settings');
  await page
    .getByLabel('Discord channel or forum link')
    .fill('https://discord.com/channels/700000000000000001/710000000000000001');
  await page.getByLabel('A Raid-Helper signup to copy').fill('900000000000000000');
  await page.getByRole('button', { name: 'Save Discord setup' }).click();
  await expect(page.getByText('New signups will be posted in this channel.')).toBeVisible();

  await page.goto('/');
  await expect(page.getByLabel('Create the signup and sheet')).toBeChecked();
  // Each run needs its own title, because the same raid is never posted twice.
  const title = `Hyjal ${Date.now()}`;
  await page.getByLabel('Title').fill(title);
  await page.getByLabel('Raid starts (your time)').fill('2032-01-07T20:00');
  await page.getByLabel('softres.it sheet').selectOption('Make a new sheet');
  await page.getByRole('button', { name: 'Preview' }).click();
  await expect(page.getByText('New, 2 per character')).toBeVisible();
  await expect(page).toHaveURL('/');
  await page.getByRole('button', { name: 'Post to Discord' }).click();
  await page.waitForURL('**/night/*');
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Signup on Raid-Helper' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Reserve loot on softres.it' })).toHaveAttribute(
    'href',
    'https://softres.it/raid/Ab12Cd34',
  );

  await page.goto('/');
  await page.getByLabel('Raid starts (your time)').fill('2032-01-09T20:00');
  await expect(page.getByLabel('softres.it sheet').locator('option:checked')).toContainText(
    'Same as Hyjal',
  );
  // 8 PM in the test browser's time is still the same day in Eastern time.
  await expect(page.getByLabel('Title')).toHaveValue('Hyjal Summit, Fri Jan 9');
});
