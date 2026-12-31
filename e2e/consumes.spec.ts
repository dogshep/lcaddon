import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { sampleFile } from '../shared/tests/sample-log.ts';
import { openTool, showPlanning, signIn } from './setup.ts';

/** Days after January 5 that no other test uses, since all share one planner. */
const DAYS: Record<string, string> = { computer: '77', phone: '84' };
const LINK = 'https://forever.warcraftlogs.com/reports/aB3dE5gH7jK9mN1p';

/** No test asks a real site. Screenshots for people get the real icons. */
const noPictures = async (context: BrowserContext) => {
  if (process.env.SHOTS) return;
  await context.route('https://wow.zamimg.com/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg"/>',
    }),
  );
};
test.beforeEach(({ context }) => noPictures(context));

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
  await noPictures(raider.context());
  await raider.goto('/');
  await raider.getByRole('link', { name: 'Consumes' }).click();
  const flasks = raider.locator('.gaps li', { hasText: 'Flask' });
  await expect(flasks).toContainText('Iris (2 bosses)');
  await expect(flasks).toContainText('Mona (3 bosses)');
  const flask = flasks.getByRole('link', { name: 'Flask of Distilled Wisdom' });
  await expect(flask).toHaveAttribute('href', 'https://www.wowhead.com/forever/item=13511');
  await expect(flask.locator('img')).toHaveAttribute('src', /inv_potion_97/);
  await expect(raider.getByText('Warcraft Logs reports')).toHaveCount(0);
  await expect(raider.getByRole('navigation', { name: 'Raid tools' })).toHaveCount(0);

  await raider.getByText(/Mana potions and runes: \d+ on bosses/).click();
  const priest = raider.locator('.mana tr', { hasText: 'Iris' });
  await expect(priest).toContainText('1 (1)');
  await expect(priest).toContainText('2 (1)');
  await expect(raider.locator('.mana tr', { hasText: 'Mona' })).toHaveCount(0);
  await fits(raider);

  await raider.getByRole('button', { name: 'Iris' }).click();
  const details = raider.locator('.reasons');
  await expect(details.getByText('Second Test Boss')).toBeVisible();
  await expect(details.getByText('Missing').first()).toBeVisible();
  await expect(
    details.getByRole('link', { name: 'Flask of Distilled Wisdom' }).first(),
  ).toBeVisible();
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
  await noPictures(raider.context());
  await raider.goto('/consumes');
  await expect(
    raider.locator('option', { hasText: 'Hyjal Summit (made-up report)' }).first(),
  ).toBeAttached();
  await expect(raider.getByText('Check another report')).toHaveCount(0);

  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Remove these results' }).click();
  await expect(page.locator(`a[href="${link}"]`)).toHaveCount(0);
});

test('an officer uses a combat log file instead of a report', async ({ page }, info) => {
  // Both sizes share one planner, so each has its own raid.
  const at = Date.UTC(2026, 11, info.project.name === 'phone' ? 19 : 20, 1);
  await signIn(page);
  await page.goto('/consumes');
  await page.getByText('Use a combat log file').click();
  const pick = (text: string) =>
    page.getByLabel('Combat log file').setInputFiles({
      name: 'WoWCombatLog.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(text),
    });
  await pick('something else');
  await expect(page.getByText('There are no bosses in this file')).toBeVisible();
  await pick(sampleFile(at));
  await expect(page.getByRole('combobox', { name: 'Raid in the file' })).toContainText(
    'Hyjal Summit',
  );
  await fits(page);
  const box = await page.getByRole('combobox', { name: 'Raid in the file' }).boundingBox();
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
  if (process.env.SHOTS) {
    await page.screenshot({ path: `${process.env.SHOTS}/${info.project.name}-file.png` });
  }
  await page.getByRole('button', { name: 'Save it on its own' }).click();
  await expect(page.getByText('From a combat log file', { exact: true })).toBeVisible();
  await expect(page.getByText('1 boss killed.')).toBeVisible();
  await expect(page.locator('.gaps li', { hasText: 'Flask' })).toContainText('Bree Holy');
  await page.getByRole('button', { name: 'Bree Holy' }).click();
  await expect(
    page
      .locator('.reasons')
      .getByText(/Greater Cleric's Elixir/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
  await expect(page.locator('option', { hasText: '(log file)' }).first()).toBeAttached();
  await expect(page.getByRole('button', { name: 'Move these results there' })).toBeVisible();
  await fits(page);
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await page.getByRole('button', { name: 'Remove these results' }).click();
  const day = info.project.name === 'phone' ? 'December 18' : 'December 19';
  await expect(page.locator('option', { hasText: day })).toHaveCount(0);
});

test('an officer moves results saved on their own onto a raid night', async ({ page }, info) => {
  const link = LINK.replace('aB3d', info.project.name === 'phone' ? 'mvPh' : 'mvCo');
  await signIn(page);
  await showPlanning(page);
  await page.getByLabel('Paste links I already have').check();
  await page
    .getByLabel('Raid-Helper event link')
    .fill(`9000000000000000${Number(DAYS[info.project.name]) + 1}`);
  await page.getByLabel('softres.it link').first().fill('Ab12Cd34');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');
  const id = page.url().split('/').at(-1) ?? '';

  await page.goto('/consumes');
  await page.getByText('Check another report').click();
  await page.getByLabel('Report link', { exact: true }).fill(link);
  await page.getByRole('button', { name: 'Check and save' }).click();
  await page.getByLabel('Move to').selectOption(id);
  await fits(page);
  await page.getByRole('button', { name: 'Move these results there' }).click();
  await expect(page.getByRole('combobox', { name: 'Raid' })).toHaveValue(id);
  await expect(page.getByLabel('Report links, one per line')).toHaveValue(link);
  await expect(page.getByText('3 bosses killed.')).toBeVisible();
});
