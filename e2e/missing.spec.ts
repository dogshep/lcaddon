import { expect, type Page, test } from '@playwright/test';
import { openTool, showList, showPlanning, signIn } from './setup.ts';

/** Days after January 5 that no other test uses, since all share one planner. */
const DAYS: Record<string, [string, string]> = { computer: ['84', '85'], phone: ['28', '29'] };

async function plan(page: Page, day: string) {
  await page.goto('/raids');
  await showPlanning(page);
  await page.getByLabel('Paste links I already have').check();
  await page.getByLabel('Raid-Helper event link').fill(`9000000000000000${day}`);
  await page.getByLabel('softres.it link').first().fill('Ab12Cd34');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');
  return page.url().split('/').at(-1) ?? '';
}

test('an officer sees who is missing and copies messages that tag them', async ({ page }, {
  project,
}) => {
  // Tests run side by side and would share the computer's real clipboard.
  await page.addInitScript(() => {
    navigator.clipboard.write = async ([item]) => {
      const blob = await item?.getType('text/plain');
      document.documentElement.dataset.copied = await blob?.text();
    };
  });
  const copied = () => page.evaluate(() => document.documentElement.dataset.copied);
  await signIn(page);
  const [first, second] = DAYS[project.name] ?? ['', ''];
  await plan(page, first);
  await page.getByRole('button', { name: 'Split into raids' }).click();
  await page.getByRole('button', { name: 'Save and lock' }).click();
  await page.getByRole('button', { name: 'Finish night' }).click();
  await page
    .getByRole('button', { name: /^Finish (night|before it starts)$/ })
    .last()
    .click();
  await expect(page.getByText('This night is finished.')).toBeVisible();

  const id = await plan(page, second);
  // In the sample everyone always signs up, so say that two of them didn't.
  let unlisted: string[] = [];
  await page.route(`**/api/nights/${id}**`, async (route) => {
    const request = route.request();
    if (request.url().includes('/tags')) return route.continue();
    const isUnlist = request.url().endsWith('/unlisted');
    if (isUnlist) {
      const { person, listed } = request.postDataJSON();
      unlisted = listed ? [] : [person];
    }
    const response = await route.fetch();
    const view = await response.json();
    const people = view.signups.filter((p: { name: string }) => ['Aldo', 'Bree'].includes(p.name));
    view.signups = view.signups.filter((p: object) => !people.includes(p));
    if (view.officer) {
      const on = (listed: boolean) =>
        people.filter((p: { id: string }) => unlisted.includes(p.id) !== listed);
      view.officer.missing = {
        weeks: 4,
        regulars: on(true).map((p: object) => ({ ...p, weeks: 3, reserved: false })),
        unlisted: on(false),
      };
    }
    await route.fulfill({ response, json: view });
  });
  await page.reload();
  await showList(page, 'Signups');
  await page.getByText(/^Missing: 2 regulars, 3 without reserves$/).click();
  await expect(page.getByText('raided 3 of the last 4 weeks')).toHaveCount(2);

  await page.getByRole('button', { name: 'Copy message about signups' }).click();
  await expect(page.getByText('Copied. Paste it in Discord to ping them.')).toBeVisible();
  expect(await copied()).toMatch(
    /^<@800000000000000000> <@800000000000000001> We don't have your signup for Hyjal Summit .* https:\/\/raid-helper\.xyz\/event\/\d+$/,
  );
  await page.getByRole('button', { name: 'Copy message about reserves' }).click();
  await expect.poll(copied).toContain('no soft reserves yet: https://softres.it/raid/Ab12Cd34');
  expect(await copied()).toMatch(/^(<@\d{18}> ){3}You're/);

  await page.getByRole('button', { name: 'Stop listing Aldo' }).click();
  await expect(page.getByText(/^Missing: 1 regular, /)).toBeVisible();
  await page.getByRole('button', { name: 'List Aldo again' }).click();
  await expect(page.getByText(/^Missing: 2 regulars, /)).toBeVisible();

  await page.goto('/raids');
  await openTool(page, 'Attendance');
  await page.getByLabel('Find').fill('hunter');
  await expect(page.getByRole('row', { name: /Yuri/ })).toContainText('%');
  await expect(page.getByRole('button', { name: 'Aldo', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Att. %' }).click();
  await expect(page.getByRole('columnheader', { name: 'Att. %' })).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(wide).toBeLessThanOrEqual(0);
});
