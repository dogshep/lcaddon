import { expect, type Locator, type Page } from '@playwright/test';

export async function signIn(page: Page) {
  await page.goto('/officer#key=browser-test');
  await expect(page).toHaveURL('/raids');
}

export async function connectDiscord(page: Page) {
  await page.goto('/settings#discord');
  await page
    .getByLabel('Discord channel or forum link')
    .fill('https://discord.com/channels/700000000000000001/710000000000000001');
  await page.getByLabel('A Raid-Helper signup to copy').fill('900000000000000000');
  await page.getByRole('button', { name: 'Save Discord setup' }).click();
  await expect(page.getByText('New signups will be posted in this channel.')).toBeVisible();
}

/** Shows the form for a new night, which is a tab on a phone. */
export async function showPlanning(page: Page) {
  const tab = page.getByRole('tab', { name: 'Plan a night' });
  await expect(page.getByRole('navigation', { name: 'Raid tools' })).toBeVisible();
  if (await tab.isVisible()) await tab.click();
}

/** Goes to another officer page. On a phone they are in a menu. */
export async function openTool(page: Page, name: string) {
  const tools = page.getByRole('navigation', { name: 'Raid tools' });
  await expect(tools).toBeVisible();
  const menu = tools.getByRole('button', { name: 'Menu' });
  if (await menu.isVisible()) await menu.click();
  await tools.getByRole('link', { name }).click();
}

/** Goes back to the rosters on a phone. Wider screens always show them. */
export async function showRosters(page: Page) {
  // Right after a reload there is nothing yet, which looks the same as a wider screen.
  await expect(page.getByRole('tab').first()).toBeVisible();
  const tab = page.getByRole('tab', { name: 'Rosters' });
  if (await tab.isVisible()) await tab.click();
}

/** Shows one of a night's lists. */
export async function showList(page: Page, name: 'Reserves' | 'Signups' | 'Boss jobs' | 'Loot') {
  await page.getByRole('tab', { name: new RegExp(`^${name}`) }).click();
}

/** Picks something from the menu with the less used officer tools. */
export async function fromMore(page: Page, name: string) {
  await page.getByRole('button', { name: 'More' }).click();
  await page.locator('.more-list').getByText(name, { exact: true }).click();
}

/** Opens everything an officer can change about someone, and leaves them selected. */
export async function openDetails(page: Page, name: string) {
  await page
    .getByRole('toolbar', { name: `Change ${name}` })
    .getByText('Details')
    .click();
  return page.getByRole('region', { name: `Details of ${name}` });
}

/** A phone shows one raid at a time. Wider screens have no such button. */
export async function showRaid(page: Page, n: number) {
  await showRosters(page);
  await expect(page.getByRole('region', { name: /^Raid \d$/ }).first()).toBeVisible();
  const choice = page.locator('.raid-picker button', { hasText: `Raid ${n}` });
  if (await choice.isVisible()) await choice.click();
}

/** Shows the raid a person is in, and says which one it is. */
export async function showRaidOf(page: Page, name: string): Promise<number> {
  await showRosters(page);
  const spot = page.locator('.raid', { has: page.getByText(name, { exact: true }) });
  await expect(spot).toHaveCount(1);
  const n = Number((await spot.getAttribute('aria-label'))?.replace('Raid ', ''));
  await showRaid(page, n);
  return n;
}

/** Moves the selected person to a raid's last open spot: a tap, or the keyboard beside a mouse. */
export async function moveTo(raid: Locator) {
  const spot = raid.getByRole('button', { name: /^Open spot/ }).last();
  const mouse = await raid.page().evaluate(() => matchMedia('(pointer: fine)').matches);
  await (mouse ? spot.press('Enter') : spot.click());
}
