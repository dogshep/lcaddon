import { expect, type Page, test } from '@playwright/test';
import { showList, showPlanning, showRaidOf, signIn } from './setup.ts';

const HEADERS = { 'x-officer-key': 'browser-test' };
const ARMORY = 'https://worldofwarcraft.blizzard.com/en-us/forever/us/armory';

const section = (page: Page, name: string) =>
  page.locator('section', { has: page.getByRole('heading', { name }) });

test('names open the armory, and officers can still select people', async ({ page, browser }) => {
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

  // All tests share one planner, which remembers names. The addon test needs Aldo's and Cato's.
  const id = page.url().split('/').pop();
  const night = await (await page.request.get(`/api/nights/${id}`, { headers: HEADERS })).json();
  const dune = night.signups.find((p: { name: string }) => p.name === 'Dune').id;
  const saved = await page.request.put('/api/characters', {
    headers: HEADERS,
    data: { person: dune, name: 'Dune Tankard' },
  });
  expect(saved.ok()).toBe(true);
  await page.reload();

  const raids = page.getByRole('region', { name: /^Raid \d/ });
  await showRaidOf(page, 'Dune');
  const icon = raids.getByRole('link', { name: 'Armory of Dune' });
  await expect(icon).toHaveAttribute('href', `${ARMORY}/character/dune-tankard`);
  await expect(icon).toHaveAttribute('target', '_blank');
  // Tests never call a real site, so the new tab is kept from opening.
  await page.evaluate(() => document.addEventListener('click', (e) => e.preventDefault()));
  await icon.click();
  await expect(page.getByRole('toolbar', { name: 'Change Dune' })).toHaveCount(0);
  await raids.getByRole('button', { name: /^Dune/ }).click();
  await expect(page.getByRole('toolbar', { name: 'Change Dune' })).toBeVisible();

  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(page.url());
  await showRaidOf(visitor, 'Dune');
  const link = visitor
    .getByRole('region', { name: /^Raid \d/ })
    .getByRole('link', { name: 'Dune', exact: true });
  await expect(link).toHaveAttribute('href', `${ARMORY}/character/dune-tankard`);
  await expect(link).toHaveAttribute('target', '_blank');
  await showList(visitor, 'Signups');
  const signups = section(visitor, 'Signups');
  await expect(signups.getByRole('link', { name: 'Hugo', exact: true })).toHaveAttribute(
    'href',
    `${ARMORY}?q=Hugo`,
  );
  await showList(visitor, 'Reserves');
  await expect(
    visitor
      .getByRole('region', { name: 'Soft reserves' })
      .getByRole('link', { name: 'Dune', exact: true })
      .first(),
  ).toHaveAttribute('href', `${ARMORY}/character/dune-tankard`);
  await expect(visitor.getByRole('link', { name: /^Armory of/ })).toHaveCount(0);
});
