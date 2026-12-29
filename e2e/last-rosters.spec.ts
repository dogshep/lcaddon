import { expect, type Page, test } from '@playwright/test';
import { fromMore, showPlanning, signIn } from './setup.ts';

/** Days after January 5, far from other tests and from each other, since all share one planner. */
const WEEKS: Record<string, string[]> = { computer: ['56', '58', '63'], phone: ['49', '51', '54'] };

async function planNight(page: Page, days: string) {
  await signIn(page);
  await showPlanning(page);
  await page.getByLabel('Paste links I already have').check();
  await page.getByLabel('Raid-Helper event link').fill(`9000000000000000${days}`);
  await page.getByLabel('softres.it link').first().fill('Ab12Cd34');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');
  await expect(page.getByRole('button', { name: 'Split into raids' })).toBeEnabled();
}

test('an officer sees the last two rosters while making new ones', async ({
  page,
  isMobile,
}, info) => {
  const [tuesday = '', thursday = '', next = ''] = WEEKS[info.project.name] ?? [];
  for (const days of [tuesday, thursday]) {
    await planNight(page, days);
    await page.getByRole('button', { name: 'Split into raids' }).click();
    await page.getByRole('button', { name: 'Save rosters' }).click();
    await expect(page.getByRole('button', { name: 'Save rosters' })).toHaveCount(0);
  }
  await planNight(page, next);
  await page.getByRole('button', { name: 'Last rosters' }).click();
  const panel = page.getByRole('region', { name: 'Last rosters' });
  const pictures = panel.getByRole('img', { name: /Raid 1, 8:00 PM Eastern, 14 of 20/ });
  await expect(pictures).toHaveCount(2);
  await expect(panel.getByRole('link')).toHaveText([/^Tuesday, /, /^Thursday, /]);
  await expect(panel).not.toContainText('not coming now');
  await expect(panel).not.toContainText('New since then');

  await fromMore(page, 'Add a person or an alt by hand');
  await page.getByRole('textbox', { name: 'Name' }).first().fill('Rolf');
  await page.getByLabel('Class and spec', { exact: true }).selectOption('Mage/Frost');
  await page.getByRole('button', { name: 'Add person' }).click();
  // The form took their place.
  await expect(panel).toHaveCount(0);
  await page.getByRole('button', { name: 'Last rosters' }).click();
  await expect(panel).toContainText('New since then: Rolf');

  await page.getByRole('button', { name: 'Split into raids' }).click();
  await expect(page.getByRole('button', { name: 'Save rosters' })).toBeVisible();
  // Beside the new rosters on a computer. A phone shows one or the other.
  if (isMobile) {
    await expect(panel).toBeHidden();
    await page.getByRole('button', { name: 'Last rosters' }).click();
  }
  await expect(pictures).toHaveCount(2);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(wide).toBeLessThanOrEqual(0);

  await panel.getByRole('button', { name: 'Close' }).click();
  await expect(panel).toHaveCount(0);
});
