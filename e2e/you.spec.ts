import { type Browser, expect, type Page, test } from '@playwright/test';
import { showList, showPlanning, showRosters, signIn } from './setup.ts';

async function planNight(page: Page) {
  await signIn(page);
  await showPlanning(page);
  await page.getByLabel('Paste links I already have').check();
  await page.getByLabel('Raid-Helper event link').fill('900000000000000000');
  await page.getByLabel('softres.it link').first().fill('Ab12Cd34');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');
  await page.getByRole('button', { name: 'Split into raids' }).click();
  await page.getByRole('button', { name: 'Save rosters' }).click();
  await expect(page.getByRole('button', { name: 'Save rosters' })).toHaveCount(0);
  return page.url();
}

async function raiderAt(browser: Browser, url: string, isMobile: boolean) {
  const size = isMobile ? { width: 360, height: 640 } : { width: 1280, height: 720 };
  const page = await (await browser.newContext({ viewport: size })).newPage();
  await page.goto(url);
  return page;
}

const find = (page: Page) => page.getByLabel('Find a person or an item');
const line = (page: Page) => page.locator('.status-line');

test('a raider says who they are once, and each night starts with their raid', async ({
  page,
  browser,
  isMobile,
}) => {
  const first = await planNight(page);
  const second = await planNight(page);
  const raider = await raiderAt(browser, first, isMobile);
  await find(raider).fill('aldo');
  await raider.getByRole('button', { name: 'See more' }).click();
  await raider.getByRole('button', { name: 'This is me' }).click();
  await expect(find(raider)).toHaveValue('');

  await raider.goto(second);
  await expect(line(raider)).toContainText(/^Aldo: Raid \d, group \d, at 8:00 PM Eastern/);
  await expect(raider.locator('.raid .found')).toContainText('Aldo');
  // Knowing who they are hides nobody else.
  await showList(raider, 'Signups');
  await expect(raider.locator('.signups li')).toHaveCount(28);
  await raider.getByRole('button', { name: 'Your raid' }).click();
  const mine = raider.getByRole('region', { name: 'Your raid' });
  await expect(mine).toContainText(/Helm of the Test Tier \(.* in Raid \d/);

  await mine.getByRole('button', { name: 'Not you?' }).click();
  await expect(line(raider)).toContainText('Signups updated');
  await raider.reload();
  await expect(line(raider)).toContainText('Signups updated');
});

test('a raider who has not signed up is told so, with the signup', async ({
  page,
  browser,
  isMobile,
}) => {
  const url = await planNight(page);
  const raider = await raiderAt(browser, url, isMobile);
  await raider.evaluate(() => localStorage.setItem('you', '{"id":"x","name":"Zelda"}'));
  await raider.reload();
  await expect(line(raider)).toContainText('Zelda has not signed up for this night.');
  const signup = line(raider).getByRole('link', { name: 'Sign up' });
  await expect(signup).toHaveAttribute('href', /900000000000000000$/);
  await expect(signup).toHaveAttribute('target', '_blank');
  await raider.getByRole('button', { name: 'Not you?' }).click();
  await expect(line(raider)).toContainText('Signups updated');
});

test('one search finds people and items', async ({ page }) => {
  await planNight(page);
  const signups = page.locator('.signups li');
  await find(page).fill('test tier');
  await expect(line(page)).toContainText('2 reserved items fit');
  await line(page).getByRole('button', { name: 'Show' }).click();
  await expect(page.locator('.reserves tbody tr')).toHaveCount(2);
  expect(await signups.count()).toBeLessThan(28);

  // An "a" fits many people, so the others are there to pick.
  await find(page).fill('a');
  await expect(line(page)).toContainText('others fit');
  await page.getByRole('button', { name: 'See more' }).click();
  await page.getByRole('button', { name: 'Zara', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Raid of Zara' })).toBeVisible();
  // Officers are not asked who they are.
  await expect(page.getByRole('button', { name: 'This is me' })).toHaveCount(0);

  await find(page).fill('zzzz');
  await expect(line(page)).toContainText('Nobody and nothing here fits “zzzz”.');
  await find(page).fill('');
  await expect(signups).toHaveCount(28);
  await showRosters(page);
  await expect(page.locator('.raid .found')).toHaveCount(0);
});
