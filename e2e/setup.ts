import { expect, type Page } from '@playwright/test';

export async function signIn(page: Page) {
  await page.goto('/officer#key=browser-test');
  await expect(page).toHaveURL('/raids');
}

export async function connectDiscord(page: Page) {
  await page.goto('/settings');
  await page
    .getByLabel('Discord channel or forum link')
    .fill('https://discord.com/channels/700000000000000001/710000000000000001');
  await page.getByLabel('A Raid-Helper signup to copy').fill('900000000000000000');
  await page.getByRole('button', { name: 'Save Discord setup' }).click();
  await expect(page.getByText('New signups will be posted in this channel.')).toBeVisible();
}

/** Shows one of the lists below a night's rosters. */
export async function showList(page: Page, name: 'Reserves' | 'Signups' | 'Boss jobs' | 'Loot') {
  await page.getByRole('tab', { name: new RegExp(`^${name}`) }).click();
}

/** Picks something from the menu with the less used officer tools. */
export async function fromMore(page: Page, name: string) {
  await page.getByRole('button', { name: 'More' }).click();
  await page.locator('.more-list').getByText(name, { exact: true }).click();
}

/** A phone shows one raid at a time. Wider screens have no such button. */
export async function showRaid(page: Page, n: number) {
  await expect(page.getByRole('region', { name: /^Raid \d$/ }).first()).toBeVisible();
  const choice = page.locator('.raid-picker button', { hasText: `Raid ${n}` });
  if (await choice.isVisible()) await choice.click();
}

/** Shows the raid a person is in, and says which one it is. */
export async function showRaidOf(page: Page, name: string): Promise<number> {
  const spot = page.locator('.raid', { has: page.getByText(name, { exact: true }) });
  await expect(spot).toHaveCount(1);
  const n = Number((await spot.getAttribute('aria-label'))?.replace('Raid ', ''));
  await showRaid(page, n);
  return n;
}
