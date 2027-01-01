import { expect, type Page, test } from '@playwright/test';
import { openDetails, showList, showRosters, signIn } from './setup.ts';

/** Sundays that no other test uses, as days after January 5. The next day is that week's Monday. */
const SUNDAY: Record<string, number> = { computer: 40, phone: 47 };

/** Makes a 10-player night in the page, which already has the officer link. */
const plan = (page: Page, day: number) =>
  page.evaluate(async (event) => {
    const key = localStorage.getItem('officer-key') ?? '';
    const reply = await fetch('/api/nights', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-officer-key': key },
      body: JSON.stringify({
        eventLink: `https://raid-helper.xyz/event/${event}`,
        raids: [{ typeId: 'barrow-deeps', name: 'Group 1' }],
      }),
    });
    return (await reply.json()).id as string;
  }, `9000000000000000${day}`);

/** Splits and saves the open night, and returns who is in the raid. */
async function splitAndSave(page: Page, id: string) {
  await page.goto(`/night/${id}`);
  await page.getByRole('button', { name: 'Split into raids' }).click();
  await page.getByRole('button', { name: 'Save rosters' }).click();
  await expect(page.getByRole('button', { name: 'Lock rosters' })).toBeVisible();
  await showRosters(page);
  return page.locator('.raid .name').allTextContents();
}

test('two 10-player nights in a week share the people who can come on both', async ({ page }, {
  project,
}) => {
  await signIn(page);
  const day = SUNDAY[project.name] ?? 0;
  const [sunday, monday] = [await plan(page, day), await plan(page, day + 1)];
  const first = await splitAndSave(page, sunday);
  const out = page.getByRole('region', { name: 'Not in a raid' });
  await expect(out.getByText('Also Mon').first()).toBeVisible();

  const second = await splitAndSave(page, monday);
  expect(first).toHaveLength(10);
  expect(second).toHaveLength(10);
  expect(second.filter((name) => first.includes(name))).toEqual([]);
  await expect(out.getByText('In Sun’s raid')).toHaveCount(10);
  await expect(page.locator('.raid').getByText(/^2 healers/)).toBeVisible();

  // Once one of them can also play damage, there is room for another who can only heal.
  const healer =
    second.find((name) =>
      ['Esme', 'Finn', 'Gwen', 'Hugo', 'Iris', 'Jude', 'Kira', 'Liam'].includes(name),
    ) ?? '';
  expect(healer).not.toBe('');
  await showList(page, 'Signups');
  await expect(
    page.locator('.signups').getByRole('button', { name: new RegExp(`^${healer}`) }),
  ).toBeVisible();
  await page
    .locator('.signups')
    .getByRole('button', { name: new RegExp(`^${healer}`) })
    .click();
  const details = await openDetails(page, healer);
  await details
    .getByLabel(/\((melee|ranged)\)/)
    .first()
    .check();
  await expect(details.getByLabel(/\((melee|ranged)\)/).first()).toBeEnabled();
  await page.getByRole('button', { name: 'Split again' }).click();
  await showRosters(page);
  await expect(page.locator('.raid').getByText(/^3 healers/)).toBeVisible();
  await page.getByRole('button', { name: 'Who could play damage?' }).click();
  await expect(page.getByText('who could play damage (1 spare healer)')).toBeVisible();
  if (process.env.SHOT) {
    await page.screenshot({ path: `${process.env.SHOT}/${project.name}-healer.png` });
  }
  await page.getByRole('button', { name: new RegExp(`^Switch ${healer} to`) }).click();
  await showRosters(page);
  await expect(page.locator('.raid').getByText(/^2 healers/)).toBeVisible();
  if (process.env.SHOT) {
    await page.screenshot({ path: `${process.env.SHOT}/${project.name}.png` });
  }
});

test('an officer sees who has no 10-player spot this week', async ({ page }, { project }) => {
  await signIn(page);
  // Weeks of their own with one between, so no rosters from another test count here.
  const day = project.name === 'computer' ? 54 : 68;
  const id = await plan(page, day);
  await page.goto(`/night/${id}`);
  await showList(page, 'Signups');
  await page.getByText(/^No 10-player spot this week: \d+$/).click();
  await expect(page.getByText(/Rosters saved for 0 of 1 10-player night this week/)).toBeVisible();
  await expect(page.getByText(/signed up Sun/).first()).toBeVisible();
  await expect(page.getByText(/^Save rosters for every 10-player night/)).toBeVisible();
  await showRosters(page);
  await page.getByRole('button', { name: 'Split into raids' }).click();
  await page.getByRole('button', { name: 'Save rosters' }).click();
  // The split put every tank who signed up into the raid.
  await showList(page, 'Signups');
  await expect(page.getByText('Another 10-man: not yet')).toBeVisible();
  await expect(page.getByText(/^Sun: no, 2 tanks short/)).toBeVisible();
  if (process.env.SHOT) {
    await page.screenshot({ path: `${process.env.SHOT}/${project.name}-waiting.png` });
  }
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(wide).toBeLessThanOrEqual(0);

  // When another raid fits, the closed line says which evening.
  await page.route(`**/api/nights/${id}**`, async (route) => {
    const response = await route.fetch();
    const view = await response.json();
    for (const evening of view.officer.tenMan.another) {
      evening.short = { tank: 0, healer: 0, damage: 0 };
    }
    await route.fulfill({ response, json: view });
  });
  await page.reload();
  await showList(page, 'Signups');
  await expect(page.getByText(/spot this week: \d+ · another raid fits Sun$/)).toBeVisible();
});
