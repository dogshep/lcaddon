import { expect, type Page, test } from '@playwright/test';
import { showRosters, signIn } from './setup.ts';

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
  if (process.env.SHOT) {
    await page.screenshot({ path: `${process.env.SHOT}/${project.name}.png` });
  }
});
