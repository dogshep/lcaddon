import { expect, type Page, test } from '@playwright/test';
import { fromMore, showList, signIn } from './setup.ts';

async function planNight(page: Page, event = '900000000000000000') {
  await signIn(page);
  await page.getByLabel('Paste links I already have').check();
  await page.getByLabel('Raid-Helper event link').fill(event);
  await page.getByLabel('softres.it link').first().fill('Ab12Cd34');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');
  await expect(page.getByRole('button', { name: 'Split into raids' })).toBeEnabled();
}

const yellow = (page: Page) => page.locator('header.top button.main');

async function moreItems(page: Page) {
  await page.getByRole('button', { name: 'More' }).click();
  const names = await page.locator('.more-list li').allInnerTexts();
  await page.keyboard.press('Escape');
  await expect(page.locator('.more-list')).toHaveCount(0);
  return names;
}

test('the list buttons keep one place on screen and open their list', async ({ page }) => {
  await planNight(page);
  const signups = page.getByRole('tab', { name: /^Signups/ });
  const places: number[] = [];
  const onScreen = async () => {
    for (const part of [0, 0.5, 1]) {
      await page.evaluate((p) => scrollTo(0, p * document.documentElement.scrollHeight), part);
      await expect(signups).toBeInViewport({ ratio: 1 });
      // Nothing may cover them, such as the bar for unsaved changes.
      await signups.click({ trial: true });
      if (part > 0) places.push(Math.round((await signups.boundingBox())?.y ?? -1));
    }
  };
  await onScreen();
  await page.getByRole('button', { name: 'Split into raids' }).click();
  await expect(page.getByRole('button', { name: 'Save rosters' })).toBeVisible();
  await onScreen();
  // Once the title is out of sight they never move, not even for that bar.
  expect(new Set(places).size).toBe(1);

  await page.evaluate(() => scrollTo(0, 0));
  await showList(page, 'Signups');
  const heading = page.getByRole('heading', { name: 'Signups' });
  await expect(heading).toBeInViewport();
  await expect(page.getByRole('heading', { name: 'Soft reserves' })).toBeHidden();
  await signups.press('ArrowLeft');
  await expect(page.getByRole('tab', { name: /^Reserves/ })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Soft reserves' })).toBeInViewport();
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(wide).toBeLessThanOrEqual(0);
});

test('each stage has one next step, and every other tool is under More', async ({
  page,
  isMobile,
}) => {
  // Finishing a night keeps people in their raid that week, so each run has a week of its own.
  await planNight(page, `9000000000000000${isMobile ? '77' : '70'}`);
  await expect(yellow(page)).toHaveText(['Split into raids']);
  const always = ['Copy link for raiders', 'Activity', 'All raid nights', 'Delete this raid night'];
  const tools = [
    'Add a person or an alt by hand',
    'Keep people together or apart',
    'Spread anchors across raids',
    'Change raids, links and role numbers',
    'Paste a softres.it export',
  ];
  expect(await moreItems(page)).toEqual(expect.arrayContaining([...always, ...tools]));

  await yellow(page).click();
  // Saving is the next step now, and it has its own bar.
  await expect(yellow(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Save rosters' }).click();
  await expect(yellow(page)).toHaveText(['Lock rosters']);
  await expect(page.getByRole('button', { name: 'Split again' })).toBeVisible();
  const posting = ['Post rosters to Discord', 'Copy for addon'];
  expect(await moreItems(page)).toEqual(expect.arrayContaining([...always, ...tools, ...posting]));

  await yellow(page).click();
  await expect(yellow(page)).toHaveText(['Post rosters to Discord']);
  expect(await moreItems(page)).toEqual(
    expect.arrayContaining([...always, ...tools, 'Copy for addon', 'Unlock rosters']),
  );
  await yellow(page).click();
  await page.getByRole('button', { name: 'Post rosters', exact: true }).click();
  await expect(yellow(page)).toHaveText(['Finish night']);
  await expect(page.getByRole('button', { name: 'Update rosters in Discord' })).toBeVisible();
  await yellow(page).click();
  await page.getByRole('button', { name: 'Finish night' }).last().click();

  await expect(yellow(page)).toHaveText(['Paste loot from Gargul']);
  await expect(page.getByRole('tab', { name: /^Loot/ })).toHaveAttribute('aria-selected', 'true');
  const after = await moreItems(page);
  expect(after).toEqual(expect.arrayContaining([...always, 'Reopen night']));
  expect(after).not.toEqual(expect.arrayContaining(['Spread anchors across raids']));
  await yellow(page).click();
  await page.getByLabel('Gargul export').fill('half an export');
  await showList(page, 'Signups');
  await expect(page.getByLabel('Gargul export')).toBeHidden();
  await showList(page, 'Loot');
  await expect(page.getByLabel('Gargul export')).toHaveValue('half an export');
});

test('one tool is open at a time, and it can be closed', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 360, height: 780 });
  await planNight(page);
  await page.getByRole('button', { name: 'More' }).click();
  const menu = await page.locator('.more-list').boundingBox();
  expect(menu?.x).toBeGreaterThanOrEqual(0);
  expect((menu?.x ?? 0) + (menu?.width ?? 0)).toBeLessThanOrEqual(page.viewportSize()?.width ?? 0);
  await page.keyboard.press('Escape');
  await fromMore(page, 'Paste a softres.it export');
  await expect(page.getByLabel('CSV export')).toBeInViewport();
  await fromMore(page, 'Keep people together or apart');
  await expect(page.getByLabel('CSV export')).toHaveCount(0);
  const form = page.getByRole('region', { name: 'Keep people together or apart' });
  await form.getByRole('button', { name: 'Close' }).click();
  await expect(form).toHaveCount(0);
});

test('a phone shows one raid at a time, and the one of the person you look for', async ({
  page,
  isMobile,
}) => {
  await planNight(page);
  await page.getByRole('button', { name: 'Split into raids' }).click();
  const raids = page.getByRole('region', { name: /^Raid \d$/ });
  const choice = page.getByRole('group', { name: 'Raid to show' });
  if (!isMobile) {
    await expect(raids).toHaveCount(2);
    await expect(choice).toHaveCount(0);
    return;
  }
  await expect(raids).toHaveCount(1);
  for (const n of [2, 1]) {
    await choice.getByRole('button', { name: `Raid ${n}` }).click();
    await expect(raids).toHaveAttribute('aria-label', `Raid ${n}`);
  }
  for (const name of ['Aldo', 'Bree']) {
    await page.getByLabel('Find your raid').fill(name);
    await expect(raids.locator('.found')).toContainText(name);
  }
  // Rows stay big enough for a finger.
  const row = await raids.getByRole('button').first().boundingBox();
  expect(row?.height).toBeGreaterThanOrEqual(44);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(wide).toBeLessThanOrEqual(0);
});
