import { expect, test } from '@playwright/test';
import { openTool, showPlanning, signIn } from './setup.ts';

const PAGES = ['Weekly raids', 'Loot', 'Attendance', 'Job lists', 'Activity', 'Settings'];

test('every officer page has the same menu in the same place', async ({ page, browser }) => {
  await signIn(page);
  const tools = page.getByRole('navigation', { name: 'Raid tools' });
  await expect(tools).toBeVisible();
  const place = await tools.boundingBox();
  for (const name of PAGES) {
    await openTool(page, name);
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
    expect(await tools.boundingBox()).toEqual(place);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(wide).toBeLessThanOrEqual(0);
  }
  const raider = await (await browser.newContext()).newPage();
  await raider.goto('/loot');
  await expect(raider.getByRole('heading', { name: 'Loot', level: 1 })).toBeVisible();
  await expect(raider.getByRole('navigation', { name: 'Raid tools' })).toHaveCount(0);
});

test('going to the nights and back keeps a half-planned night', async ({ page, isMobile }) => {
  await signIn(page);
  await showPlanning(page);
  await page.getByLabel('Paste links I already have').check();
  await page.getByLabel('softres.it link').first().fill('Ab12Cd34');
  const nights = page.getByRole('heading', { name: 'Coming up' });
  if (isMobile) {
    await expect(nights).toBeHidden();
    await page.getByRole('tab', { name: 'Nights', exact: true }).click();
  }
  await expect(nights).toBeVisible();
  await showPlanning(page);
  await expect(page.getByLabel('softres.it link').first()).toHaveValue('Ab12Cd34');
});

test('saving one part of the settings keeps what is typed in the others', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Settings belong to the whole guild, so two runs at once would clash');
  await signIn(page);
  await page.goto('/settings');
  const tab = (name: string) => page.getByRole('tab', { name }).click();
  const loot = page.getByLabel('Loot to spread first');
  await loot.fill('Made-up Helm');
  await tab('Discord & Sheet');
  await expect(loot).toBeHidden();
  await expect(page).toHaveURL('/settings#discord');
  await page.getByLabel('Google Sheet link').fill('half a link');

  await tab('Home page');
  const links = page.getByRole('region', { name: 'Home page links' });
  await links.getByRole('button', { name: 'Add a link' }).click();
  await links.getByLabel('Name').fill('Made-up link');
  await links.getByLabel('Address').fill('https://example.com');
  await links.getByRole('button', { name: 'Add link' }).click();
  await expect(links.getByText('Made-up link')).toBeVisible();

  await tab('Discord & Sheet');
  await expect(page.getByLabel('Google Sheet link')).toHaveValue('half a link');
  await tab('Raids');
  await expect(loot).toHaveValue('Made-up Helm');
  await page.getByRole('button', { name: 'Save raid settings' }).click();
  await expect(page.getByText('New raid nights will use these numbers.')).toBeVisible();
  await expect(loot).toHaveValue('Made-up Helm');

  // Leaves nothing behind for the other tests.
  await loot.fill('');
  await page.getByRole('button', { name: 'Save raid settings' }).click();
  await expect(loot).toBeEnabled();
  await tab('Home page');
  await links.getByRole('button', { name: 'Remove Made-up link' }).click();
  await expect(links.getByText('Made-up link')).toHaveCount(0);
});
