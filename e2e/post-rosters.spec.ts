import { expect, test } from '@playwright/test';
import { fromMore, showPlanning, signIn } from './setup.ts';

test('an officer previews the rosters, posts them and sees when they change', async ({ page }) => {
  await signIn(page);
  await showPlanning(page);
  await page.getByLabel('Paste links I already have').check();
  await page.getByLabel('Raid-Helper event link').fill('900000000000000000');
  await page.getByLabel('softres.it link').first().fill('Ab12Cd34');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');
  await expect(page.getByRole('button', { name: 'Split into raids' })).toBeEnabled();
  await page.getByRole('button', { name: 'More' }).click();
  await expect(page.getByRole('button', { name: 'Post rosters to Discord' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Split into raids' }).click();
  await page.getByRole('button', { name: 'Save rosters' }).click();
  await fromMore(page, 'Post rosters to Discord');

  const panel = page.getByRole('region', { name: 'Post rosters to Discord' });
  await expect(panel).toContainText('Nobody is pinged.');
  await expect(panel.getByRole('img', { name: /Raid 1, 8:00 PM Eastern, 14 of 20/ })).toBeVisible();
  await expect(
    panel.getByRole('link', { name: 'Pick or change your soft reserves' }).first(),
  ).toHaveAttribute('href', 'https://softres.it/raid/Ab12Cd34');
  await expect(panel).toContainText('not matched to a signup: Finnabar.');
  const notices = page.getByRole('region', { name: 'Notices' });
  await panel.getByRole('button', { name: 'Post rosters' }).click();
  await expect(panel).toHaveCount(0);
  await expect(notices).toContainText('Rosters posted in Discord just now.');
  await expect(notices.getByRole('heading', { name: 'Rosters posted' })).toBeVisible();
  await expect(notices.getByRole('link', { name: 'Open the post' })).toBeVisible();

  await page.getByRole('button', { name: 'Lock rosters' }).click();
  await expect(
    notices.getByText('The rosters, boss jobs or missing reserves changed since they were posted'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Update rosters in Discord' }).click();
  await expect(panel).toContainText('Rosters are final.');
  await panel.getByRole('button', { name: 'Update post' }).click();
  await expect(panel).toHaveCount(0);
  await expect(notices).toContainText('Rosters posted in Discord just now.');
  await expect(notices.getByRole('heading', { name: 'Rosters posted' })).toBeVisible();
  await expect(notices.getByRole('link', { name: 'Open the post' })).toBeVisible();
});
