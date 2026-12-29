import { expect, test } from '@playwright/test';
import { fromMore, showPlanning, signIn } from './setup.ts';

test('an officer adds an in-game name and copies the night for the addon', async ({ page }, {
  project,
}) => {
  // The planner remembers names between nights, and both projects use the same one.
  const [person, fields] =
    project.name === 'phone' ? ['Cato', 'Druid;Guardian'] : ['Aldo', 'Warrior;Protection'];
  // Tests run side by side and would share the computer's real clipboard.
  await page.addInitScript(() => {
    navigator.clipboard.writeText = async (text) => {
      document.documentElement.dataset.copied = text;
    };
  });
  await signIn(page);
  await showPlanning(page);
  await page.getByLabel('Paste links I already have').check();
  await page.getByLabel('Raid-Helper event link').fill('900000000000000000');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');
  await page.getByRole('button', { name: 'Split into raids' }).click();
  await page.getByRole('button', { name: 'More' }).click();
  await expect(page.getByRole('button', { name: 'Copy for addon' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Save rosters' }).click();
  await fromMore(page, 'Copy for addon');

  const panel = page.getByRole('region', { name: 'Copy for addon' });
  const name = panel.getByLabel(`In-game name of ${person}`);
  await name.fill(`${person} Tankard`);
  await name.press('Enter');
  // The other project may have saved a name already, so wait until this one leaves the open list.
  await expect(name).toBeHidden();
  await expect(panel.getByText(/Names already known/)).toBeVisible();
  await panel.getByRole('button', { name: 'Copy night' }).click();
  await expect(panel.getByRole('button', { name: 'Copied' })).toBeVisible();

  const text = await page.evaluate(() => document.documentElement.dataset.copied);
  expect(text).toMatch(/^LASTCALL;1\n/);
  expect(text).toMatch(new RegExp(`\nin;\\d;\\d;${person} Tankard;${fields};tank\n`));
  expect(text).toMatch(/\nin;\d;\d;\?Bree;/);
  expect(text).toMatch(/\nend;\d+\n$/);
});
