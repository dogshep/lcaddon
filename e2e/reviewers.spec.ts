import { expect, test } from '@playwright/test';
import { fromMore, showPlanning, signIn } from './setup.ts';

/** Days after January 5 that no other test uses, since all share one planner. */
const DAYS: Record<string, string> = { computer: '77', phone: '84' };

test('a reviewer looks at a raid and its VODs, and can change nothing', async ({
  page,
  browser,
}, info) => {
  const rhea = `Rhea ${info.project.name}`;
  await signIn(page);
  await showPlanning(page);
  await page.getByLabel('Paste links I already have').check();
  await page
    .getByLabel('Raid-Helper event link')
    .fill(`9000000000000000${DAYS[info.project.name]}`);
  await page.getByLabel('softres.it link').first().fill('Ab12Cd34');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');
  const night = page.url();
  await fromMore(page, 'VODs');
  const vods = page.getByRole('region', { name: 'VODs' });
  await vods.getByLabel('Whose VOD').selectOption('Mona');
  await vods.getByLabel('YouTube link').fill('https://youtu.be/aB3dE5gH7jK');
  await vods.getByRole('button', { name: 'Add VOD' }).click();
  await expect(vods.getByRole('link', { name: 'Mona' })).toBeVisible();

  await page.goto('/settings#officers');
  await page.getByLabel('Role').selectOption('reviewer');
  await page.getByLabel('Name of the reviewer').fill(rhea);
  await page.getByRole('button', { name: 'Add reviewer' }).click();
  const link = await page.getByLabel(`Reviewer link for ${rhea}`).inputValue();

  const theirs = await (await browser.newContext({ ...info.project.use })).newPage();
  await theirs.goto(link);
  await expect(theirs).toHaveURL('/raids');
  await expect(theirs.getByRole('heading', { name: 'Raid nights' })).toBeVisible();
  await expect(theirs.getByRole('heading', { name: 'Coming up' })).toBeVisible();
  await expect(theirs.getByText('Plan a raid night')).toHaveCount(0);
  await expect(theirs.getByText('Settings')).toHaveCount(0);

  await theirs.goto(night);
  await fromMore(theirs, 'VODs (1)');
  const watched = theirs.getByRole('region', { name: 'VODs' });
  await expect(watched.getByRole('link', { name: 'Mona' })).toBeVisible();
  await expect(watched.getByRole('button', { name: /Remove|Add VOD/ })).toHaveCount(0);
  for (const name of [/Split/, 'Save rosters', 'Lock rosters']) {
    await expect(theirs.getByRole('button', { name })).toHaveCount(0);
  }
  if (process.env.SHOTS) {
    await theirs.screenshot({ path: `${process.env.SHOTS}/reviewer-${info.project.name}.png` });
  }

  await theirs.goto('/settings');
  await expect(theirs.getByText('You need an officer link')).toBeVisible();

  await page.getByRole('button', { name: `Remove ${rhea}` }).click();
  await page.getByRole('button', { name: 'Remove now' }).click();
  await theirs.goto('/raids');
  await expect(theirs.getByRole('alert')).toContainText('This reviewer link no longer works');
});
