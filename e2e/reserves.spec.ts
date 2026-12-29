import { expect, type Page, test } from '@playwright/test';
import {
  moveTo,
  showList,
  showPlanning,
  showRaid,
  showRaidOf,
  showRosters,
  signIn,
} from './setup.ts';

const START = new Date('2027-01-05T18:00:00-05:00');

async function planNight(page: Page) {
  await signIn(page);
  await showPlanning(page);
  await page.getByLabel('Paste links I already have').check();
  await page.getByLabel('Raid-Helper event link').fill('900000000000000000');
  await page.getByLabel('softres.it link').first().fill('Ab12Cd34');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');
}

const table = (page: Page) => page.getByRole('region', { name: 'Soft reserves' });
const items = (page: Page) => table(page).locator('tbody strong');
const totals = async (page: Page) =>
  (await table(page).locator('td.total').allTextContents()).map(Number);

test('anyone can search and sort the reserves', async ({ page }) => {
  await planNight(page);
  await expect(items(page)).toHaveCount(7);
  // People, not items.
  await expect(page.getByRole('tab', { name: /^Reserves/ })).toHaveText('Reserves 26');
  const most = await totals(page);
  expect(most).toEqual([...most].sort((a, b) => b - a));
  await table(page).getByRole('button', { name: 'Number of reserves' }).click();
  expect(await totals(page)).toEqual([...most].reverse());

  await table(page).getByRole('button', { name: 'Item name' }).click();
  await expect(items(page).first()).toHaveText('Cloak of Examples');
  await table(page).getByRole('button', { name: 'Item name' }).click();
  await expect(items(page).first()).toHaveText('Sample Band');
  await expect(table(page).getByRole('button', { name: 'Item name' })).toContainText('▼');

  const find = page.getByLabel('Find a person or an item');
  await find.fill('test tier');
  await expect(items(page)).toHaveCount(2);
  await find.fill('nothing like this');
  await expect(table(page).getByRole('status')).toContainText('No reserve fits the search.');
  // Nothing may be wider than a phone.
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(wide).toBeLessThanOrEqual(0);
});

test('items the split spreads first are marked', async ({ page }) => {
  // The setting belongs to the whole guild, so only this page sees it changed.
  await page.route(/\/api\/nights\/[^/]+(\/refresh)?$/, async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      json: { ...(await response.json()), importantItems: ['of the Test Tier'] },
    });
  });
  await planNight(page);
  const marked = table(page).locator('tbody tr', { hasText: 'Spread first' });
  await expect(marked).toHaveCount(2);
  await expect(marked.first()).toContainText('of the Test Tier');
});

test('the reserves follow a move before it is saved', async ({ page }) => {
  await planNight(page);
  await expect(table(page)).not.toContainText('Not in a raid');
  await page.getByRole('button', { name: 'Split into raids' }).click();
  const raid = (n: number) => page.getByRole('region', { name: `Raid ${n}` });
  const aldo = (n: number) => raid(n).getByRole('button', { name: /^Aldo/ });
  const from = await showRaidOf(page, 'Aldo');
  // Aldo reserved the helm. The first two cells of a row are the item and the total.
  const row = table(page).locator('tr', { hasText: 'Helm of the Test Tier' });
  const cell = (n: number) => row.locator('td').nth(n + 1);
  await showList(page, 'Reserves');
  await expect(cell(from)).toContainText('Aldo');
  await showRosters(page);
  await aldo(from).click();
  await showRaid(page, 3 - from);
  await moveTo(raid(3 - from));
  await showList(page, 'Reserves');
  await expect(cell(3 - from)).toContainText('Aldo');
  await expect(cell(from)).not.toContainText('Aldo');
});

test('an open page reads the sites every minute and on coming back', async ({ page }) => {
  await planNight(page);
  const url = page.url();
  await page.clock.install({ time: START });
  let reads = 0;
  page.on('request', (r) => {
    if (r.url().endsWith('/refresh')) reads++;
  });
  await page.goto(url);
  await expect(items(page)).toHaveCount(7);
  const before = reads;
  await page.clock.runFor(61_000);
  await expect.poll(() => reads).toBe(before + 1);
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect.poll(() => reads).toBe(before + 2);
});

test('someone who is no longer coming does not compete for loot', async ({ page }) => {
  await signIn(page);
  await showPlanning(page);
  await page.getByLabel('Paste links I already have').check();
  await page.getByLabel('softres.it link').first().fill('Ab12Cd34');
  await page.getByText('More options').click();
  await page.getByLabel('Starts (your time)').first().fill('2027-01-05T20:00');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');
  await showList(page, 'Signups');
  await page.getByRole('button', { name: 'Add everyone who reserved' }).click();
  await showList(page, 'Reserves');
  await page.getByRole('button', { name: 'Split into raids' }).click();
  await page.getByRole('button', { name: 'Save rosters' }).click();
  await expect(page.getByRole('button', { name: 'Save rosters' })).toHaveCount(0);
  await showList(page, 'Reserves');
  await expect(table(page)).toContainText('Aldo');

  // The page has no button for this while someone holds a spot. Raid-Helper cancellations do it.
  const night = `/api/nights/${page.url().split('/').at(-1)}`;
  const { signups } = await (await page.request.get(night)).json();
  const aldo = signups.find((s: { name: string }) => s.name === 'Aldo');
  const removed = await page.request.patch(`${night}/signups/${aldo.id}`, {
    headers: { 'x-officer-key': 'browser-test' },
    data: { remove: true },
  });
  expect(removed.status()).toBe(200);
  await page.reload();
  const spot = page.locator('.raid .slot', { hasText: 'Aldo' });
  await expect(spot).toContainText('Not coming');
  await showList(page, 'Reserves');
  await expect(table(page)).not.toContainText('Aldo');
});
