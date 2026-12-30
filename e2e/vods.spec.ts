import { expect, type Page, test } from '@playwright/test';
import { fromMore, showPlanning, signIn } from './setup.ts';

/** Days after January 5 that no other test uses, since all share one planner. */
const DAYS: Record<string, string> = { computer: '56', phone: '63' };

const fits = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(0);

test('an officer keeps VODs with a raid, and raiders see none', async ({ page, browser }, info) => {
  await signIn(page);
  await showPlanning(page);
  await page.getByLabel('Paste links I already have').check();
  await page
    .getByLabel('Raid-Helper event link')
    .fill(`9000000000000000${DAYS[info.project.name]}`);
  await page.getByLabel('softres.it link').first().fill('Ab12Cd34');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');

  await fromMore(page, 'VODs');
  const vods = page.getByRole('region', { name: 'VODs' });
  await vods.getByLabel('Whose VOD').selectOption('Mona');
  await vods.getByLabel('YouTube link').fill('https://www.twitch.tv/videos/1');
  await vods.getByRole('button', { name: 'Add VOD' }).click();
  await expect(page.getByText('Paste the link of one YouTube video')).toBeVisible();
  await vods.getByLabel('YouTube link').fill('https://youtu.be/aB3dE5gH7jK?t=5');
  await vods.getByRole('button', { name: 'Add VOD' }).click();
  const mona = vods.getByRole('link', { name: 'Mona' });
  await expect(mona).toHaveAttribute('href', 'https://www.youtube.com/watch?v=aB3dE5gH7jK');
  await expect(mona).toHaveAttribute('target', '_blank');

  await vods.getByLabel('Whose VOD').selectOption('Someone else');
  await vods.getByLabel('Their name').fill('Odd Barrel');
  await vods.getByLabel('YouTube link').fill('https://www.youtube.com/live/bB3dE5gH7jK');
  await vods.getByRole('button', { name: 'Add VOD' }).click();
  await expect(vods.getByRole('link')).toHaveCount(2);
  await fits(page);
  if (process.env.SHOTS) {
    await page.screenshot({ path: `${process.env.SHOTS}/${info.project.name}.png` });
  }

  const raider = await (await browser.newContext({ ...info.project.use })).newPage();
  await raider.goto(page.url());
  await expect(raider.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(raider.getByRole('button', { name: 'More' })).toHaveCount(0);
  await expect(raider.getByText('VOD')).toHaveCount(0);

  await vods.getByRole('button', { name: 'Remove Odd Barrel' }).click();
  await expect(vods.getByRole('link')).toHaveCount(1);
  await page.reload();
  await fromMore(page, 'VODs (1)');
  await expect(mona).toBeVisible();
});
