import { expect, test } from '@playwright/test';
import { fromMore, showPlanning } from './setup.ts';

test('an officer gets their own link and the log shows what they did', async ({ page, browser }, {
  project,
}) => {
  // Officers belong to the whole guild, and both sizes run at once.
  const dana = `Dana ${project.name}`;
  const eli = `Eli ${project.name}`;
  await page.goto('/officer#key=browser-test');
  await page.getByRole('button', { name: 'Get your own' }).click();
  await page.getByLabel('Your name').fill(dana);
  await page.getByRole('button', { name: 'Get my link' }).click();
  await expect(page.getByText('This browser now uses your own link.')).toBeVisible();

  await showPlanning(page);
  await page.getByLabel('Paste links I already have').check();
  await page.getByLabel('Raid-Helper event link').fill('900000000000000000');
  await page.getByLabel('softres.it link').first().fill('Ab12Cd34');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');
  await page.getByRole('button', { name: 'Split into raids' }).click();
  await page.getByRole('button', { name: 'Save rosters' }).click();
  await expect(page.getByRole('button', { name: 'Save rosters' })).toHaveCount(0);

  await fromMore(page, 'Activity');
  const entries = page.locator('.entry');
  await expect(entries).toHaveText([
    `${dana} saved the first rosters, with 14 in Raid 1, 14 in Raid 2`,
    `${dana} planned this night`,
  ]);
  await page.getByLabel('Raid night').selectOption('');
  await page.getByLabel('Who').selectOption(dana);
  // The two changes, and the first use of their link.
  await expect(entries).toHaveCount(3);
  await expect(entries.last()).toHaveText(`${dana} used their link`);

  await page.goto('/settings#officers');
  await page.getByLabel('Name of a new officer').fill(eli);
  await page.getByRole('button', { name: 'Add officer' }).click();
  const link = await page.getByLabel(`Officer link for ${eli}`).inputValue();
  const second = await (await browser.newContext()).newPage();
  await second.goto(link);
  await expect(second.getByRole('heading', { name: 'Raid nights' })).toBeVisible();
  await expect(second.getByText('link all officers share')).toHaveCount(0);

  await page.getByRole('button', { name: `Remove ${eli}` }).click();
  await page.getByRole('button', { name: 'Remove now' }).click();
  await expect(page.getByText(`${eli}'s link no longer works.`)).toBeVisible();
  await second.reload();
  await expect(second.getByRole('alert')).toContainText('This officer link no longer works');
});
