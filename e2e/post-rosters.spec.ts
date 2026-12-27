import { expect, test } from '@playwright/test';

test('an officer previews the rosters, posts them and sees when they change', async ({ page }) => {
  await page.goto('/officer#key=browser-test');
  await expect(page).toHaveURL('/');
  await page.getByLabel('Paste links I already have').check();
  await page.getByLabel('Raid-Helper event link').fill('900000000000000000');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');
  const open = page.getByRole('button', { name: 'Post rosters to Discord' });
  await expect(page.getByRole('button', { name: 'Split into raids' })).toBeEnabled();
  await expect(open).toHaveCount(0);
  await page.getByRole('button', { name: 'Split into raids' }).click();
  await page.getByRole('button', { name: 'Save rosters' }).click();
  await open.click();

  const panel = page.getByRole('region', { name: 'Post rosters to Discord' });
  await expect(panel).toContainText('Nobody is pinged.');
  await expect(panel.getByRole('region', { name: 'Raid 1 in Discord' })).toContainText('14 of 20');
  await panel.getByRole('button', { name: 'Post rosters' }).click();
  await expect(page.getByText('Rosters posted in Discord just now.')).toBeVisible();
  await expect(panel).toHaveCount(0);

  await page.getByRole('button', { name: 'Lock rosters' }).click();
  await expect(page.getByText('The rosters changed since they were posted')).toBeVisible();
  await page.getByRole('button', { name: 'Update rosters in Discord' }).click();
  await expect(panel).toContainText('These are final.');
  await panel.getByRole('button', { name: 'Update post' }).click();
  await expect(page.getByText('Rosters posted in Discord just now.')).toBeVisible();
});
