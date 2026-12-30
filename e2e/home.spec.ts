import { expect, test } from '@playwright/test';
import { showPlanning, signIn } from './setup.ts';

test('officers fill the home page, and raiders see it without the raid tools', async ({
  page,
  browser,
}, { project }) => {
  // The page belongs to the whole guild, and both sizes run at once.
  const link = `Logs ${project.name}`;
  const trophy = `Example run ${project.name}`;
  await signIn(page);
  await page.goto('/settings#home');
  const links = page.getByRole('region', { name: 'Home page links' });
  const trophies = page.getByRole('region', { name: 'Trophy case' });

  // The other size may save in between, which asks an officer to try again.
  await expect(async () => {
    await page.reload();
    await links.getByRole('button', { name: 'Add a link' }).click();
    await links.getByLabel('Name').fill(link);
    await links.getByLabel('Address').fill('https://example.com/logs');
    await links.getByRole('button', { name: 'Add link' }).click();
    await expect(links.getByText(link)).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(async () => {
    await page.reload();
    await trophies.getByRole('button', { name: 'Add a trophy' }).click();
    await trophies.getByLabel('Game').selectOption('Season of Discovery');
    await trophies.getByLabel('What the guild did').fill(trophy);
    await trophies.getByLabel('Time or rank').fill('World 43');
    await trophies.getByLabel('Month (optional)').fill('2024-06');
    await trophies.getByRole('button', { name: 'Add trophy' }).click();
    await expect(trophies.getByText(trophy)).toBeVisible({ timeout: 1000 });
  }).toPass();

  const raider = await (await browser.newContext()).newPage();
  await raider.goto('/');
  await expect(raider.getByRole('heading', { name: 'Last Call' })).toBeVisible();
  await expect(raider.getByRole('link', { name: link })).toHaveAttribute(
    'href',
    'https://example.com/logs',
  );
  const shown = raider.getByRole('region', { name: 'Trophy case' });
  await expect(shown.getByRole('listitem').filter({ hasText: trophy })).toContainText('June 2024');
  await expect(raider.getByText('Whisper any Last Call officer')).toBeVisible();
  await expect(raider.getByRole('link', { name: 'Raid tools' })).toHaveCount(0);

  await page.goto('/');
  await page.getByRole('link', { name: 'Raid tools' }).click();
  await expect(page.getByRole('heading', { name: 'Raid nights' })).toBeVisible();
});

test('an upcoming night is on the home page with its signup and sheet', async ({ page }) => {
  await signIn(page);
  await showPlanning(page);
  await page.getByLabel('Paste links I already have').check();
  await page.getByLabel('Raid-Helper event link').fill('900000000000000000');
  await page.getByLabel('softres.it link').first().fill('Ab12Cd34');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');
  const night = new URL(page.url()).pathname;
  await page.goto('/');
  const listed = page.getByRole('listitem').filter({ has: page.locator(`a[href="${night}"]`) });
  await expect(listed).toContainText('28 people signed up');
  const signup = listed.getByRole('link', { name: 'Sign up' });
  await expect(signup).toHaveAttribute('href', 'https://raid-helper.xyz/event/900000000000000000');
  await expect(signup).toHaveAttribute('target', '_blank');
  const reserve = listed.getByRole('link', { name: 'Reserve loot' });
  await expect(reserve).toHaveAttribute('href', 'https://softres.it/raid/Ab12Cd34');
  await expect(reserve).toHaveAttribute('target', '_blank');
});
