import { expect, type Page, test } from '@playwright/test';
import {
  fromMore,
  openDetails,
  openTool,
  showList,
  showPlanning,
  showRaidOf,
  signIn,
} from './setup.ts';

/** Days after January 5 that no other test uses, since all share one planner. */
const DAYS: Record<string, string> = { computer: '91', phone: '98' };

const mark = async (page: Page, name: string) => {
  await page.getByRole('button', { name, exact: true }).click();
  return page.locator('.reasons');
};

test('an officer records who was there and sees it under Attendance', async ({ page }, info) => {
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
  await page.getByRole('button', { name: 'Split into raids' }).click();
  await page.getByRole('button', { name: 'Save and lock' }).click();

  // Someone who tells an officer ahead of time is excused from their details.
  await showList(page, 'Signups');
  await page.locator('.signups').getByRole('button', { name: /^Dune/ }).click();
  const details = await openDetails(page, 'Dune');
  await details.getByLabel('Excused').click();
  await expect(details.getByLabel('Excused')).toBeChecked();
  await details.getByLabel('Reason for the excuse').fill('Working late');
  await details.getByRole('button', { name: 'Save reason' }).click();
  await expect(details.getByRole('button', { name: 'Save reason' })).toBeDisabled();
  await details.getByLabel('Excused').click();
  await expect(details.getByLabel('Reason for the excuse')).toHaveCount(0);
  await page.reload();

  const other = (await showRaidOf(page, 'Aldo')) === 1 ? 'Raid 2' : 'Raid 1';
  await page.getByRole('button', { name: 'Finish night' }).click();
  await page.getByRole('checkbox', { name: 'Bree' }).uncheck();
  // Aldo went to the other raid instead.
  await page.getByRole('checkbox', { name: 'Aldo' }).uncheck();
  const joined = page.getByRole('group', { name: other });
  await joined.getByLabel('Someone filled in').selectOption({ label: 'Aldo, Warrior' });
  await joined.getByRole('button', { name: 'Add' }).click();
  await expect(joined.getByRole('checkbox', { name: 'Aldo Filled in' })).toBeChecked();
  await page
    .getByRole('button', { name: /^Finish (night|before it starts)$/ })
    .last()
    .click();
  await expect(page.getByText('This night is finished.')).toBeVisible();

  const answer = page.waitForResponse((r) => r.url().includes('/api/nights/') && r.ok());
  await page.reload();
  const { startTime } = (await (await answer).json()).night;
  await fromMore(page, 'Correct who raided');
  await page.getByText('Fill in from the addon').click();
  const pasteKills = async (id: string, ...names: string[]) => {
    const kill = ['kill', Date.parse(startTime) / 1000 + 600, 'Example Boss', ...names].join(';');
    const lines = ['LASTCALL-LOOT;1', `for;${id};${other.slice(-1)}`, kill];
    await page.getByLabel('Text from the addon').fill([...lines, `end;${lines.length}`].join('\n'));
    await page.getByRole('button', { name: 'Tick who was there' }).click();
  };
  await pasteKills('another-night', 'Aldo');
  await expect(page.getByRole('alert')).toContainText('another raid night');
  // Bree went along with the other raid after all, and Zed is a stranger.
  await pasteKills(new URL(night).pathname.split('/').pop() ?? '', 'Aldo', 'Bree', 'Zed Stone');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByText('3 people seen at Example Boss.')).toBeVisible();
  await expect(page.getByText('Not known here: Zed Stone')).toBeVisible();
  await expect(joined.getByRole('checkbox', { name: 'Bree' })).toBeChecked();
  // Nothing was saved yet.
  await page.getByRole('button', { name: 'Cancel' }).click();

  await fromMore(page, 'Correct who raided');
  await expect(page.getByRole('checkbox', { name: 'Bree' })).not.toBeChecked();
  await expect(joined.getByRole('checkbox', { name: 'Aldo Filled in' })).toBeChecked();
  await page.getByRole('checkbox', { name: 'Cato' }).uncheck();
  await page.getByRole('button', { name: 'Save who raided' }).click();
  await expect(page.getByRole('button', { name: 'Save who raided' })).toHaveCount(0);

  await page.goto('/raids');
  await openTool(page, 'Attendance');
  const link = `a[href="${new URL(night).pathname}"]`;
  const reason = async (name: string) =>
    (await mark(page, name)).locator('li', { has: page.locator(link) });
  await expect(await reason('Aldo')).toContainText(`Raided in ${other}, filled in`);
  await expect(await reason('Bree')).toContainText("On the roster, didn't raid");
  const row = page.locator('.reasons li', { has: page.locator(link) });
  await row.getByRole('button', { name: /^Excuse / }).click();
  await row.getByLabel('Reason (optional)').fill('At a wedding');
  await row.getByRole('button', { name: 'Save' }).click();
  await expect(row).toContainText('Excused: At a wedding');
  await row.getByRole('button', { name: /^Remove excuse/ }).click();
  await expect(row).toContainText("On the roster, didn't raid");
  await expect(await reason('Cato')).toContainText("On the roster, didn't raid");
  await expect(await reason('Dune')).toContainText('Raided in');
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(wide).toBeLessThanOrEqual(0);

  await expect(page.getByRole('row', { name: /Cato/ })).toContainText('Absent');
  await page.getByRole('button', { name: 'Att. %' }).click();
  await expect(page.getByRole('columnheader', { name: 'Att. %' })).toHaveAttribute(
    'aria-sort',
    'descending',
  );
});
