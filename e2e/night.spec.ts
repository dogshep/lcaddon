import { type Browser, expect, type Page, test } from '@playwright/test';

const HEADERS = { 'x-officer-key': 'browser-test' };

async function planNight(page: Page) {
  await page.goto('/officer#key=browser-test');
  await expect(page).toHaveURL('/');
  await page.getByLabel('Raid-Helper event link').fill('900000000000000001');
  await page.getByLabel('softres.it link').first().fill('Ab12Cd34');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');
}

async function split(page: Page) {
  await page.getByRole('button', { name: 'Split into raids' }).click();
  await page.getByRole('button', { name: 'Save rosters' }).click();
  await expect(page.getByRole('button', { name: 'Save rosters' })).toHaveCount(0);
}

/** Opens the same night as someone who only has the page link. */
async function asRaider(browser: Browser, url: string) {
  const page = await (await browser.newContext()).newPage();
  await page.goto(url);
  return page;
}

const raid = (page: Page, n: number) => page.getByRole('region', { name: `Raid ${n}` });

test('an officer splits a night and a pug finds their raid', async ({ page, browser }) => {
  await planNight(page);
  await expect(page.getByText('28 people signed up.')).toBeVisible();
  await split(page);
  for (const n of [1, 2]) {
    await expect(raid(page, n)).toContainText('14 of 20');
    await expect(raid(page, n)).toContainText('Open for pugs: 6');
  }

  const visitor = await asRaider(browser, page.url());
  await visitor.getByLabel('Find your raid').fill('hugo');
  await expect(visitor.getByText(/^Hugo: Raid \d, group \d, at 8:00 PM Eastern$/)).toBeVisible();
  await expect(visitor.getByRole('button', { name: 'Refresh' })).toBeVisible();
  await expect(visitor.getByRole('button', { name: /split|lock|save/i })).toHaveCount(0);
  await expect(visitor.getByText('Officer tools')).toHaveCount(0);
});

test('an officer moves a person by tapping, then locks', async ({ page, browser }) => {
  await planNight(page);
  await split(page);
  await raid(page, 1)
    .getByRole('button', { name: /^Aldo/ })
    .or(raid(page, 2).getByRole('button', { name: /^Aldo/ }))
    .click();
  const from = (await raid(page, 1).getByRole('button', { name: /^Aldo/ }).count()) ? 1 : 2;
  const to = 3 - from;
  await raid(page, to)
    .getByRole('button', { name: /^Open spot/ })
    .last()
    .click();
  await expect(raid(page, to).getByRole('button', { name: /^Aldo/ })).toContainText('Pinned');
  await expect(raid(page, to)).toContainText('15 of 20');
  await expect(raid(page, from)).toContainText('Tanks: 1, needs 2 to 3');

  await page.getByRole('button', { name: 'Split again' }).click();
  await expect(raid(page, to)).toContainText('14 of 20');
  await expect(raid(page, to).getByRole('button', { name: /^Aldo/ })).toBeVisible();

  await page.getByRole('button', { name: 'Save and lock' }).click();
  await expect(page.getByText('Rosters are final.')).toBeVisible();
  await expect(raid(page, to).getByRole('button')).toHaveCount(0);

  await page.getByText('Add a person by hand').click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Latecomer');
  await page.getByLabel('Class and spec', { exact: true }).selectOption('Mage/Frost');
  await page.getByRole('button', { name: 'Add person' }).click();
  const visitor = await asRaider(browser, page.url());
  await expect(visitor.getByText('New signups: Latecomer')).toBeVisible();
  await expect(raid(visitor, to)).toContainText('14 of 20');
});

test('an officer drags a person out and back', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones move people by tapping');
  // Tall enough that nothing has to scroll in the middle of a drag.
  await page.setViewportSize({ width: 1280, height: 1600 });
  await planNight(page);
  await split(page);
  const out = page.getByRole('region', { name: 'Not in a raid' });
  await raid(page, 1)
    .getByRole('button', { name: /^Cato/ })
    .or(raid(page, 2).getByRole('button', { name: /^Cato/ }))
    .dragTo(out);
  await expect(out.getByRole('button', { name: /^Cato/ })).toContainText('Sitting out');
  await out.getByRole('button', { name: /^Cato/ }).dragTo(
    raid(page, 2)
      .getByRole('button', { name: /^Open spot/ })
      .last(),
  );
  await expect(raid(page, 2).getByRole('button', { name: /^Cato/ })).toBeVisible();
});

test('two officers cannot overwrite each other by accident', async ({ page, browser }) => {
  await planNight(page);
  await split(page);
  const url = page.url();
  const second = await (await browser.newContext()).newPage();
  await second.goto('/officer#key=browser-test');
  await second.goto(url);
  for (const [officer, name] of [
    [page, 'Bree'],
    [second, 'Dune'],
  ] as const) {
    await officer
      .getByRole('region', { name: /Raid \d/ })
      .getByRole('button', { name: new RegExp(`^${name}`) })
      .click();
    await officer.getByRole('button', { name: 'Take out' }).click();
  }
  await page.getByRole('button', { name: 'Save rosters' }).click();
  await expect(page.getByRole('button', { name: 'Save rosters' })).toHaveCount(0);
  await second.getByRole('button', { name: 'Save rosters' }).click();
  await expect(second.getByText('Another officer saved different rosters')).toBeVisible();
  await second.getByRole('button', { name: 'Use theirs' }).click();
  const out = second.getByRole('region', { name: 'Not in a raid' });
  await expect(out.getByRole('button', { name: /^Bree/ })).toBeVisible();
  await expect(out.getByRole('button', { name: /^Dune/ })).toHaveCount(0);
});

test('an officer matches a name once and it is remembered', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Matches belong to the whole guild, so two runs at once would clash');
  await planNight(page);
  const who = page.getByLabel('Who is Finnabar?');
  await who.selectOption('Finn');
  await expect(who).toHaveCount(0);
  await expect(page.getByText('reserved as Finnabar').first()).toBeVisible();
  await planNight(page);
  await expect(page.getByText('reserved as Finnabar').first()).toBeVisible();
  await page.getByRole('button', { name: /^Finn/ }).first().click();
  await page.getByRole('button', { name: 'Undo name match' }).click();
  await expect(who).toBeVisible();
});

test('changes without the officer link are refused', async ({ page, browser }) => {
  await planNight(page);
  const id = page.url().split('/').at(-1);
  const visitor = await asRaider(browser, page.url());
  const save = (headers: Record<string, string>) =>
    visitor.request.put(`/api/nights/${id}/rosters`, {
      headers,
      data: { version: null, rosters: { slots: {}, benched: [] } },
    });
  expect((await save({})).status()).toBe(401);
  expect((await save(HEADERS)).status()).toBe(200);
});
