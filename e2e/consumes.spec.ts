import { expect, type Page, test } from '@playwright/test';
import { openTool, showPlanning, signIn } from './setup.ts';

/** Days after January 5 that no other test uses, since all share one planner. */
const DAYS: Record<string, string> = { computer: '77', phone: '84' };
const LINK = 'https://forever.warcraftlogs.com/reports/aB3dE5gH7jK9mN1p';

const fits = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(0);

test('an officer adds a report, and a raider sees who had no flask', async ({
  page,
  browser,
}, info) => {
  await signIn(page);
  await showPlanning(page);
  await page.getByLabel('Paste links I already have').check();
  await page
    .getByLabel('Raid-Helper event link')
    .fill(`9000000000000000${DAYS[info.project.name]}`);
  await page.getByLabel('softres.it link').first().fill('Ab12Cd34');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');
  const id = page.url().split('/').at(-1) ?? '';

  await page.goto('/raids');
  await openTool(page, 'Consumes');
  await page.getByRole('combobox', { name: 'Raid' }).selectOption(id);
  await page.getByLabel('Report links, one per line').fill(LINK);
  await page.getByRole('button', { name: 'Save reports' }).click();
  // The made-up report is from the first sample night.
  await expect(page.getByText('This isn’t from the evening of this raid')).toBeVisible();
  await page.getByRole('button', { name: 'Save it on its own' }).click();
  await expect(page.getByRole('link', { name: 'Open on Warcraft Logs' })).toBeVisible();

  await page.getByRole('combobox', { name: 'Raid' }).selectOption(id);
  await page.getByLabel('Report links, one per line').fill(LINK);
  await page.getByRole('button', { name: 'Save reports' }).click();
  await page.getByRole('button', { name: 'Save it on this night anyway' }).click();
  await expect(page.getByText('3 bosses killed.')).toBeVisible();

  await page.getByRole('button', { name: 'Mona' }).click();
  await page.getByRole('combobox', { name: 'Spec' }).selectOption('Arms');
  await expect(page.getByText('What Arms should bring')).toBeVisible();
  await fits(page);

  const raider = await (await browser.newContext({ ...info.project.use })).newPage();
  await raider.goto('/');
  await raider.getByRole('link', { name: 'Consumes' }).click();
  const flasks = raider.locator('.gaps li', { hasText: 'Flask' });
  await expect(flasks).toContainText('Iris (2 bosses), Mona (3 bosses)');
  await expect(raider.getByText('Warcraft Logs reports')).toHaveCount(0);
  await expect(raider.getByRole('navigation', { name: 'Raid tools' })).toHaveCount(0);

  await raider.getByRole('button', { name: 'Iris' }).click();
  const details = raider.locator('.reasons');
  await expect(details.getByText('Second Test Boss')).toBeVisible();
  await expect(details.getByText('Missing').first()).toBeVisible();
  await expect(details.getByRole('combobox', { name: 'Spec' })).toHaveCount(0);
  await raider.getByLabel('Include 2 wipes').check();
  await expect(details.getByText('(wipe)')).toHaveCount(2);
  await fits(raider);
  if (process.env.SHOTS) {
    await page.screenshot({
      path: `${process.env.SHOTS}/${info.project.name}-officer.png`,
      fullPage: true,
    });
    await raider.screenshot({
      path: `${process.env.SHOTS}/${info.project.name}-raider.png`,
      fullPage: true,
    });
  }
});

test('an officer checks a report that has no raid night', async ({ page, browser }, info) => {
  // Both sizes share one planner, so each has its own report.
  const link = LINK.replace('aB3d', info.project.name === 'phone' ? 'ph0n' : 'c0mp');
  await signIn(page);
  await page.goto('/consumes');
  await page.getByText('Check another report').click();
  await page.getByLabel('Report link', { exact: true }).fill(link);
  await page.getByRole('button', { name: 'Check and save' }).click();
  await expect(page.getByRole('link', { name: 'Open on Warcraft Logs' })).toHaveAttribute(
    'href',
    link,
  );
  await expect(page.getByText('3 bosses killed.')).toBeVisible();
  await fits(page);

  const raider = await (await browser.newContext({ ...info.project.use })).newPage();
  await raider.goto('/consumes');
  await expect(
    raider.locator('option', { hasText: 'Hyjal Summit (made-up report)' }).first(),
  ).toBeAttached();
  await expect(raider.getByText('Check another report')).toHaveCount(0);

  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Remove these results' }).click();
  await expect(page.locator(`a[href="${link}"]`)).toHaveCount(0);
});
