import { expect, test } from '@playwright/test';
import { connectDiscord, fromMore, showList, showPlanning, signIn } from './setup.ts';

test('an officer switches a posted night to MS > OS and back', async ({ page }) => {
  await signIn(page);
  await connectDiscord(page);
  await page.goto('/raids');
  await showPlanning(page);
  await page.getByLabel('Title').fill(`Rules ${Date.now()}`);
  await page.getByLabel('Raid starts (your time)').fill('2033-02-04T20:00');
  await page.getByLabel('softres.it sheet').selectOption('No sheet, MS > OS');
  await page.getByRole('button', { name: 'Preview' }).click();
  await page.getByRole('button', { name: 'Post to Discord' }).click();
  await page.waitForURL('**/night/*');
  const rule = page.locator('.night-links').getByText('Loot: MS > OS');
  await expect(rule).toBeVisible();
  await showList(page, 'Reserves');
  await expect(page.getByText('so there are no reserves')).toBeVisible();

  await fromMore(page, 'Switch to soft reserves');
  await expect(page.getByText('The signup in Discord will say “Reserve your loot”')).toBeVisible();
  await expect(page.getByLabel('softres.it sheet').locator('option:checked')).toHaveText(
    'Make a new sheet',
  );
  await page.getByRole('button', { name: 'Switch to soft reserves' }).click();
  const reserve = page.getByRole('link', { name: /^Reserve loot/ });
  await expect(reserve).toHaveAttribute('href', 'https://softres.it/raid/Ab12Cd34');
  await expect(rule).toHaveCount(0);

  await fromMore(page, 'Switch to MS > OS');
  await expect(page.getByText('are kept, in case you switch back')).toBeVisible();
  await page.getByRole('button', { name: 'Switch to MS > OS' }).click();
  await expect(rule).toBeVisible();
  await expect(reserve).toHaveCount(0);

  await fromMore(page, 'Switch to soft reserves');
  await expect(page.getByText('uses its old softres.it sheet again')).toBeVisible();
});
