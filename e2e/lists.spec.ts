import { expect, type Page, test } from '@playwright/test';
import {
  fromMore,
  openDetails,
  showList,
  showPlanning,
  showRaid,
  showRaidOf,
  showRosters,
  signIn,
} from './setup.ts';

async function planNight(page: Page, event = '900000000000000000') {
  await signIn(page);
  await showPlanning(page);
  await page.getByLabel('Paste links I already have').check();
  await page.getByLabel('Raid-Helper event link').fill(event);
  await page.getByLabel('softres.it link').first().fill('Ab12Cd34');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');
  await expect(page.getByRole('button', { name: 'Split into raids' })).toBeEnabled();
}

const yellow = (page: Page) => page.locator('.night-head button.main');

async function moreItems(page: Page) {
  await page.getByRole('button', { name: 'More' }).click();
  const names = await page.locator('.more-list li').allInnerTexts();
  await page.keyboard.press('Escape');
  await expect(page.locator('.more-list')).toHaveCount(0);
  return names;
}

/** Where the parts that must stay still are. */
const places = (page: Page) =>
  page.evaluate(() =>
    ['.night-title', '.night-buttons', '.status-line', '.search', '.list-tabs', '.rosters'].map(
      (part) => {
        const box = document.querySelector(part)?.getBoundingClientRect();
        return [part, Math.round(box?.top ?? -1), Math.round(box?.height ?? -1)].join(' ');
      },
    ),
  );

test('nothing moves while an officer works', async ({ page, isMobile }) => {
  await planNight(page);
  const still = await places(page);
  const stays = async (after: string) => {
    expect(await places(page), after).toEqual(still);
    // The page itself never scrolls, down or sideways.
    const over = await page.evaluate(() => {
      const { scrollHeight, scrollWidth } = document.documentElement;
      return [scrollHeight - innerHeight, scrollWidth - innerWidth];
    });
    expect(over, after).toEqual([0, 0]);
  };
  await page.getByRole('button', { name: 'Split into raids' }).click();
  await expect(page.getByRole('button', { name: 'Save rosters' })).toBeVisible();
  await stays('splitting');

  const aldo = page
    .getByRole('region', { name: /^Raid \d$/ })
    .getByRole('button', { name: /^Aldo/ });
  await showRaidOf(page, 'Aldo');
  const before = await aldo.boundingBox();
  await page.getByRole('button', { name: 'Save rosters' }).click();
  await expect(page.getByRole('button', { name: 'Save rosters' })).toHaveCount(0);
  await stays('saving');
  await aldo.click();
  await stays('selecting');
  await openDetails(page, 'Aldo');
  await stays('details');
  if (!isMobile) expect(await aldo.boundingBox()).toEqual(before);
  await page.getByRole('toolbar').getByRole('button', { name: 'Cancel' }).click();
  await stays('cancelling');
  await aldo.click();
  await expect(page.getByRole('region', { name: 'Details of Aldo' })).toHaveCount(0);
  await expect(aldo).toBeVisible();
  await page.getByRole('toolbar').getByRole('button', { name: 'Cancel' }).click();
  await fromMore(page, 'Paste a softres.it export');
  await expect(page.getByLabel('CSV export')).toBeInViewport();
  await stays('a tool');

  await showList(page, 'Signups');
  await expect(page.getByRole('heading', { name: 'Signups' })).toBeInViewport();
  await expect(page.getByRole('heading', { name: 'Soft reserves' })).toBeHidden();
  const list = page.getByRole('tabpanel', { name: /^Signups/ });
  // Its frame ends above the edge of the screen, and the list scrolls inside.
  const frame = await list.boundingBox();
  const bottom = (frame?.y ?? 0) + (frame?.height ?? 0);
  expect(bottom).toBeLessThan(page.viewportSize()?.height ?? 0);
  await list.evaluate((pane) => pane.scrollTo(0, 200));
  await stays('scrolling a list');
  const signups = page.getByRole('tab', { name: /^Signups/ });
  await signups.press('ArrowLeft');
  await expect(page.getByRole('tab', { name: /^Reserves/ })).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Soft reserves' })).toBeInViewport();
  await stays('another list');
  await showList(page, 'Signups');
  expect(await list.evaluate((pane) => pane.scrollTop)).toBe(200);

  await showRosters(page);
  await page.getByRole('button', { name: 'Lock rosters' }).click();
  await expect(page.getByText('Rosters are final.')).toBeVisible();
  await stays('locking');
});

test('nothing is cut off on a small phone or one on its side', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'A computer has the room');
  await page.setViewportSize({ width: 360, height: 640 });
  await planNight(page);
  await page.getByRole('button', { name: 'Split into raids' }).click();
  for (const name of ['Save rosters', 'Discard', 'Save and lock', 'Split again', 'More']) {
    const button = page.getByRole('button', { name });
    await expect(button).toBeInViewport({ ratio: 1 });
    expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(43.9);
  }
  await page.getByRole('button', { name: 'Save rosters' }).click();
  await showRaidOf(page, 'Aldo');
  await page.locator('.raid').getByRole('button', { name: /^Aldo/ }).click();
  for (const name of ['Take out', 'Details', 'Cancel']) {
    await expect(page.getByRole('button', { name })).toBeInViewport({ ratio: 1 });
  }
  const last = page.locator('.raid:not(.other) .slot').last();
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 1 });

  await page.setViewportSize({ width: 740, height: 360 });
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 1 });
  await showList(page, 'Signups');
  await page.getByRole('button', { name: 'More' }).click();
  await page.getByText('Delete this raid night').scrollIntoViewIfNeeded();
  await expect(page.getByText('Delete this raid night')).toBeInViewport({ ratio: 1 });
});

test('four raids scroll on their own', async ({ page }) => {
  await page.route(/\/api\/nights\/[^/]+(\/refresh)?$/, async (route) => {
    const response = await route.fetch();
    const view = await response.json();
    const raids = [1, 2, 3, 4].map((n) => ({
      ...view.night.raids[0],
      id: `four-${n}`,
      name: `Raid ${n}`,
    }));
    await route.fulfill({ response, json: { ...view, night: { ...view.night, raids } } });
  });
  await planNight(page);
  const still = await places(page);
  await showRaid(page, 4);
  const last = page.getByRole('region', { name: 'Raid 4' }).getByRole('button').last();
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 1 });
  expect(await places(page)).toEqual(still);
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
  await expect(page.getByRole('button', { name: 'Update rosters in Discord' })).toBeVisible();
  // This raid is weeks away, so finishing it is not the next step yet.
  await expect(yellow(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Finish night' }).click();
  await expect(page.getByText('This raid hasn’t started yet.')).toBeVisible();
  await page
    .getByRole('button', { name: /^Finish (night|before it starts)$/ })
    .last()
    .click();

  await expect(yellow(page)).toHaveText(['Paste loot from Gargul']);
  await expect(page.getByRole('tab', { name: /^Loot/ })).toHaveAttribute('aria-selected', 'true');
  const after = await moreItems(page);
  expect(after).toEqual(expect.arrayContaining([...always, 'Reopen night']));
  expect(after).not.toEqual(expect.arrayContaining(['Spread anchors across raids']));
  await yellow(page).click();
  await page.getByLabel('Loot from the game').fill('half an export');
  await showList(page, 'Signups');
  await expect(page.getByLabel('Loot from the game')).toBeHidden();
  await showList(page, 'Loot');
  await expect(page.getByLabel('Loot from the game')).toHaveValue('half an export');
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
    await page.getByLabel('Find a person or an item').fill(name);
    await expect(raids.locator('.found')).toContainText(name);
  }
  // Rows stay big enough for a finger.
  const row = await raids.getByRole('button').first().boundingBox();
  expect(row?.height).toBeGreaterThanOrEqual(44);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(wide).toBeLessThanOrEqual(0);
});
