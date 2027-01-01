import { type Browser, expect, type Page, test } from '@playwright/test';
import { showPlanning, signIn } from './setup.ts';

/** Names, dates and matches belong to the whole guild, so each browser uses its own. */
const setups = {
  computer: {
    first: '21',
    second: '23',
    date: '2027-01-26',
    next: '2027-01-28',
    pug: 'Zed Farrow',
  },
  phone: { first: '35', second: '37', date: '2027-02-09', next: '2027-02-11', pug: 'Yan Marsh' },
};
const HEAD = 'dateTime,character,itemID,offspec,id';

async function finishedNight(page: Page, event: string) {
  await signIn(page);
  await showPlanning(page);
  await page.getByLabel('Paste links I already have').check();
  await page.getByLabel('Raid-Helper event link').fill(`9000000000000000${event}`);
  await page.getByLabel('softres.it link').first().fill('Ab12Cd34');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');
  await page.getByRole('button', { name: 'Split into raids' }).click();
  await page.getByRole('button', { name: 'Save and lock' }).click();
  await page.getByRole('button', { name: 'Finish night' }).click();
  await page
    .getByRole('button', { name: /^Finish (night|before it starts)$/ })
    .last()
    .click();
  await expect(page.getByText('This night is finished.')).toBeVisible();
}

const loot = (page: Page) => page.getByRole('region', { name: 'Loot' });

async function paste(page: Page, ...lines: string[]) {
  await loot(page).getByRole('button', { name: 'Paste loot from Gargul' }).click();
  await page.getByLabel('Loot from the game').fill([HEAD, ...lines].join('\n'));
  await page.getByRole('button', { name: 'Check loot' }).click();
}

async function asRaider(browser: Browser, url: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(url);
  return page;
}

test('an officer records loot from Gargul, and raiders see it', async ({
  page,
  browser,
  isMobile,
}) => {
  const { first, second, date, next, pug } = setups[isMobile ? 'phone' : 'computer'];
  await finishedNight(page, first);
  await expect(loot(page)).toContainText('not recorded yet');

  await loot(page).getByRole('button', { name: 'Paste loot from Gargul' }).click();
  await page.getByLabel('Loot from the game').fill('not an export');
  await page.getByRole('button', { name: 'Check loot' }).click();
  await expect(loot(page).getByRole('alert')).toContainText('type /gl export');
  await expect(page.getByLabel('Loot from the game')).toHaveValue('not an export');
  await loot(page).getByRole('button', { name: 'Cancel' }).click();

  const lines = [
    `${date},Aldo,902,0,12345678901234567890123`,
    `${date},_disenchanted,278504,0,2`,
    `${date},${pug}-TestRealm,903,1,3`,
    '2027-01-01,Aldo,904,0,4',
  ];
  await paste(page, ...lines);
  await expect(loot(page)).toContainText('Left out, from other nights: 1');
  await loot(page).getByLabel(`Who is ${pug}?`).selectOption('Gwen');
  await loot(page).getByRole('button', { name: 'Save 3 items' }).click();
  await expect(loot(page).getByRole('link', { name: 'Practice Sword' })).toBeVisible();
  await expect(loot(page)).toContainText('Disenchanted');
  await expect(loot(page)).toContainText(`${pug} (Gwen)`);

  await paste(page, ...lines);
  await expect(loot(page)).toContainText('There is nothing new for this night');
  await loot(page).getByRole('button', { name: 'Close' }).click();

  const pasteFromAddon = async (...rows: string[]) => {
    await loot(page).getByRole('button', { name: 'Paste loot from Gargul' }).click();
    const text = ['LASTCALL-LOOT;1', `for;${page.url().split('/').pop()};1`, ...rows];
    await page.getByLabel('Loot from the game').fill([...text, `end;${text.length}`].join('\n'));
    await page.getByRole('button', { name: 'Check loot' }).click();
  };
  await pasteFromAddon('award;a1-1;1799201100;906;Borrowed Hat;Aldo;0');
  await loot(page).getByRole('button', { name: 'Save 1 item' }).click();
  await expect(loot(page)).toContainText('Demo Leggings');
  await pasteFromAddon('undone;a1-1');
  await loot(page).getByRole('button', { name: 'Remove 1 item' }).click();
  await expect(loot(page)).not.toContainText('Demo Leggings');

  const url = page.url();
  const visitor = await asRaider(browser, url);
  await expect(loot(visitor)).toContainText('Practice Sword');
  await expect(loot(visitor).getByRole('button')).toHaveCount(0);
  await loot(visitor).getByRole('link', { name: 'All loot' }).click();
  await visitor.getByLabel('Item').selectOption('Practice Sword');
  await expect(visitor.getByRole('main')).toContainText('Aldo');
  await expect(visitor.getByRole('main').locator('a[href*="/night/"]')).toHaveCount(0);

  // The name an officer picked is known on the next night.
  await finishedNight(page, second);
  await paste(page, `${next},${pug},905,0,1`);
  await expect(loot(page)).toContainText('(Gwen)');
  await expect(loot(page).getByLabel(`Who is ${pug}?`)).toHaveCount(0);
  await loot(page).getByRole('button', { name: 'Save 1 item' }).click();

  await page.goto('/loot');
  await page.getByLabel('Winner').selectOption('Gwen');
  await expect(page.getByRole('link', { name: 'Placeholder Trinket' }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Cloak of Examples' }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'Practice Sword' })).toHaveCount(0);
  await page.getByLabel('Winner').selectOption('');
  await page.getByLabel('Item').selectOption('Practice Sword');
  await expect(page.getByRole('main')).toContainText('Aldo');
});

test('the Detailed export shows icons, names and rolls', async ({ page, isMobile }) => {
  await page.route('https://wow.zamimg.com/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg"/>',
    }),
  );
  await finishedNight(page, isMobile ? '16' : '14');
  const date = isMobile ? '2027-01-21' : '2027-01-19';
  await paste(page, `${date},Aldo,911,0,1`, `${date},Bree,912,1,2`);
  await loot(page).getByRole('button', { name: 'Save 2 items' }).click();
  await expect(loot(page).getByRole('link', { name: 'Looked-up Item 911' })).toBeVisible();
  await expect(loot(page).locator('.loot img')).toHaveCount(2);
  await expect(loot(page).locator('.roll')).toHaveText(['OS']);

  const award = (itemID: number, awardedTo: string, type: string) => ({
    itemID,
    awardedTo,
    timestamp: Date.parse(`${date}T21:00:00-05:00`) / 1000,
    OS: type === 'OS',
    Rolls: [{ player: awardedTo, classification: type }],
  });
  const text = JSON.stringify([
    award(911, 'Aldo', 'MS'),
    award(912, 'Bree', 'OS'),
    award(913, 'Cato', 'MS'),
  ]);
  await loot(page).getByRole('button', { name: 'Paste loot from Gargul' }).click();
  await page.getByLabel('Loot from the game').fill(text);
  await page.getByRole('button', { name: 'Check loot' }).click();
  await expect(loot(page)).toContainText('gets its MS or OS mark: 2');
  await loot(page).getByRole('button', { name: 'Save 1 item' }).click();
  for (const [name, roll] of [
    ['Aldo', 'MS'],
    ['Bree', 'OS'],
    ['Cato', 'MS'],
  ]) {
    const row = loot(page).locator('.loot li', { hasText: name });
    await expect(row.locator('.roll')).toHaveText(roll ?? '');
  }
});

test('an officer corrects loot by hand', async ({ page, isMobile }) => {
  await finishedNight(page, isMobile ? '49' : '42');
  await loot(page).getByRole('button', { name: 'No loot tonight' }).click();
  await expect(loot(page)).toContainText('There was no loot this night.');

  const byHand = loot(page).getByText('Add an item by hand');
  await byHand.click();
  await loot(page).getByLabel('Item').fill('Made-up Thing');
  await loot(page).getByLabel('Winner').selectOption('Bree');
  // No box may cover the next one.
  const boxes = await Promise.all(
    ['Item', 'Winner', 'Roll'].map((x) => loot(page).getByLabel(x).boundingBox()),
  );
  for (const [i, box] of boxes.slice(0, -1).entries()) {
    const next = boxes[i + 1];
    if (!box || !next) throw new Error('The form is not shown');
    expect(next.x >= box.x + box.width || next.y >= box.y + box.height).toBe(true);
  }
  await loot(page).getByRole('button', { name: 'Add item' }).click();
  await expect(loot(page).getByRole('alert')).toContainText(
    'does not know the item “Made-up Thing”',
  );
  await loot(page).getByLabel('Item').fill('Sample Band');
  await expect(loot(page).getByRole('alert')).toHaveCount(0);
  await loot(page).getByRole('button', { name: 'Add item' }).click();
  const change = loot(page).getByRole('button', { name: 'Change Sample Band, Bree' });
  await expect(change).toBeVisible();
  await byHand.click();

  await change.click();
  await loot(page).getByLabel('Winner').first().selectOption('Someone who did not sign up');
  await loot(page).getByLabel('Their name in the game').fill('Pugsy Stranger');
  await loot(page).getByLabel('Raid').first().selectOption('Raid 2');
  await loot(page).getByRole('button', { name: 'Save change' }).click();
  await expect(loot(page).getByRole('heading', { name: 'Raid 2' })).toBeVisible();
  await expect(loot(page)).toContainText('Pugsy Stranger');

  await loot(page).getByRole('button', { name: 'Change Sample Band, Pugsy Stranger' }).click();
  await loot(page).getByRole('button', { name: 'Remove item' }).click();
  await expect(loot(page)).toContainText('There was no loot this night.');
});
