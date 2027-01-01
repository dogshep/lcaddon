import { type Browser, expect, type Page, test } from '@playwright/test';
import {
  fromMore,
  moveTo,
  openDetails,
  showList,
  showPlanning,
  showRaid,
  showRaidOf,
  showRosters,
  signIn,
} from './setup.ts';

const HEADERS = { 'x-officer-key': 'browser-test' };

async function planNight(page: Page, event = '900000000000000000') {
  await signIn(page);
  await showPlanning(page);
  await page.getByLabel('Paste links I already have').check();
  await page.getByLabel('Raid-Helper event link').fill(event);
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
  await showList(page, 'Signups');
  await expect(page.getByText('28 people signed up.')).toBeVisible();
  const roles = page.locator('.signups h3');
  await expect(roles).toHaveText([/^Tanks/, /^Healers/, /^Melee/, /^Ranged/]);
  await split(page);
  for (const n of [1, 2]) {
    await showRaid(page, n);
    await expect(raid(page, n)).toContainText('14 of 20');
    await expect(raid(page, n)).toContainText('Open for pugs: 6');
  }

  const visitor = await asRaider(browser, page.url());
  await visitor.getByLabel('Find a person or an item').fill('hugo');
  await expect(visitor.getByText(/^Hugo: Raid \d, group \d, at 8:00 PM Eastern\.$/)).toBeVisible();
  await visitor.getByLabel('Find a person or an item').fill('');
  await expect(visitor.getByRole('button', { name: 'Refresh' })).toBeVisible();
  await expect(visitor.getByRole('button', { name: /split|lock|save/i })).toHaveCount(0);
  await expect(visitor.getByRole('button', { name: 'More' })).toHaveCount(0);
});

test('an officer adds everyone who reserved when signups are elsewhere', async ({ page }) => {
  await signIn(page);
  await showPlanning(page);
  await page.getByLabel('Paste links I already have').check();
  await page.getByLabel('softres.it link').first().fill('Ab12Cd34');
  await page.getByText('More options').click();
  await page.getByLabel('Starts (your time)').first().fill('2027-01-05T20:00');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');
  await showList(page, 'Signups');
  await expect(page.getByText('0 people signed up.')).toBeVisible();
  await page.getByRole('button', { name: 'Add everyone who reserved' }).click();
  await expect(page.getByText('Reserved but not signed up')).toHaveCount(0);
  await split(page);
  await expect(raid(page, 1)).toContainText('13 of 20');
});

test('whoever is not coming is not listed with the signups', async ({ page }) => {
  await planNight(page);
  await page.route('**/api/nights/*', async (route) => {
    const response = await route.fetch();
    const view = await response.json();
    view.signups.find((p: { name: string }) => p.name === 'Aldo').status = 'absent';
    await route.fulfill({ response, json: view });
  });
  await page.reload();
  await showList(page, 'Signups');
  await expect(page.getByText('27 people signed up.')).toBeVisible();
  await expect(page.locator('.signups li')).toHaveCount(27);
  await expect(page.locator('.signups')).not.toContainText('Aldo');
});

test('anyone sees which items several people reserved', async ({ page, browser }) => {
  await planNight(page);
  const visitor = await asRaider(browser, page.url());
  await showList(visitor, 'Signups');
  const list = visitor.locator('section', {
    has: visitor.getByRole('heading', { name: 'Signups' }),
  });
  const shared = list.getByRole('button', { name: /×\d+$/ }).first();
  const name = (await shared.innerText()).trim();
  const copies = list.getByRole('button', { name, exact: true });
  await expect(copies).toHaveCount(Number(name.split('×')[1]));

  await shared.click();
  for (const copy of await copies.all()) {
    await expect(copy).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(list.locator('[aria-pressed="true"]')).toHaveCount(await copies.count());
  await shared.click();
  await expect(list.locator('[aria-pressed="true"]')).toHaveCount(0);
});

test('the Last Call title goes to the home page', async ({ page, browser }) => {
  await planNight(page);
  const visitor = await asRaider(browser, page.url());
  await page.getByRole('link', { name: 'Last Call' }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'Raid tools' })).toBeVisible();

  await visitor.getByRole('link', { name: 'Last Call' }).click();
  await expect(visitor.getByRole('heading', { name: 'Upcoming raids' })).toBeVisible();
  await expect(visitor.getByRole('link', { name: 'Raid tools' })).toHaveCount(0);
});

test('an officer moves a person without dragging, then locks', async ({
  page,
  browser,
  isMobile,
}) => {
  await planNight(page);
  await split(page);
  const from = await showRaidOf(page, 'Aldo');
  const to = 3 - from;
  await raid(page, from).getByRole('button', { name: /^Aldo/ }).click();
  if (!isMobile) {
    // With a mouse, clicking an open spot or another name moves nobody.
    await raid(page, to)
      .getByRole('button', { name: /^Open spot/ })
      .last()
      .click();
    await expect(page.getByRole('toolbar', { name: 'Change Aldo' })).toBeVisible();
    await raid(page, to).locator('.groups .slot').first().click();
    await expect(page.getByRole('toolbar', { name: 'Change Aldo' })).toHaveCount(0);
    await expect(page.getByRole('toolbar')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save rosters' })).toHaveCount(0);
    await raid(page, from).getByRole('button', { name: /^Aldo/ }).click();
  }
  // On a phone the other raid isn't on screen yet, and he stays selected.
  await showRaid(page, to);
  await moveTo(raid(page, to));
  await expect(raid(page, to).getByRole('button', { name: /^Aldo/ })).toContainText('Pinned');
  await expect(raid(page, to)).toContainText('15 of 20');
  await showRaid(page, from);
  await expect(raid(page, from)).toContainText('1 tank (needs 2 to 3)');
  await showRaid(page, to);

  await page.getByRole('button', { name: 'Split again' }).click();
  await expect(raid(page, to)).toContainText('14 of 20');
  await expect(raid(page, to).getByRole('button', { name: /^Aldo/ })).toBeVisible();

  await page.getByRole('button', { name: 'Save and lock' }).click();
  await expect(page.getByText('Rosters are final.')).toBeVisible();
  await expect(raid(page, to).getByRole('button', { name: /^Open spot/ })).toHaveCount(0);

  // Trying to move someone now says why it does not work, and unlocking keeps them selected.
  const bar = page.getByRole('toolbar');
  await raid(page, to).getByRole('button', { name: /^Aldo/ }).click();
  await expect(bar).toContainText('Rosters are locked.');
  await bar.getByRole('button', { name: 'Unlock' }).click();
  await expect(bar).toContainText(/Choose a spot|Drag them/);
  await bar.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Lock rosters', exact: true }).click();
  await expect(page.getByText('Rosters are final.')).toBeVisible();

  await fromMore(page, 'Add a person or an alt by hand');
  await page.getByRole('textbox', { name: 'Name' }).fill('Latecomer');
  await page.getByLabel('Class and spec', { exact: true }).selectOption('Mage/Frost');
  await page.getByRole('button', { name: 'Add person' }).click();
  const visitor = await asRaider(browser, page.url());
  await expect(visitor.getByText('New signups: Latecomer')).toBeVisible();
  await showRaid(visitor, to);
  await expect(raid(visitor, to).getByRole('button')).toHaveCount(0);
  await expect(raid(visitor, to)).toContainText('14 of 20');
});

test('splitting again shows what it changed', async ({ page, isMobile }) => {
  await planNight(page);
  const changes = page.getByRole('region', { name: 'What this split changed' });
  await page.getByRole('button', { name: 'Split into raids' }).click();
  await expect(raid(page, 1)).toContainText('14 of 20');
  await expect(changes).toHaveCount(0);
  await page.getByRole('button', { name: 'Save rosters' }).click();

  // A phone goes on showing the rosters, and counts what changed on the line.
  const showNotices = async () => {
    if (isMobile) await page.getByRole('button', { name: /^\d+ notices?$/ }).click();
  };
  const splitAgain = async () => {
    await page.getByRole('button', { name: 'Split again' }).click();
    await expect(page.getByRole('button', { name: 'Save rosters' })).toBeVisible();
    await showNotices();
  };
  await splitAgain();
  await expect(changes).toContainText('Everyone stays in their raid.');
  await page.getByRole('button', { name: 'Discard' }).click();
  await expect(changes).toHaveCount(0);

  await fromMore(page, 'Add a person or an alt by hand');
  await page.getByRole('textbox', { name: 'Name' }).fill('Latecomer');
  await page.getByLabel('Class and spec', { exact: true }).selectOption('Mage/Frost');
  await page.getByRole('button', { name: 'Add person' }).click();
  await splitAgain();
  await expect(changes).toContainText(/Added to Raid [12]: Latecomer/);
  await showRaidOf(page, 'Latecomer');
  const latecomer = page
    .getByRole('region', { name: /^Raid \d$/ })
    .getByRole('button', { name: /^Latecomer/ });
  await expect(latecomer).toContainText('New');

  // Taking them out by hand afterward keeps the list true.
  await latecomer.click();
  await page.getByRole('button', { name: 'Take out' }).click();
  await showNotices();
  await expect(changes).not.toContainText('Latecomer');

  await page.getByRole('button', { name: 'Save rosters' }).click();
  await expect(changes).toHaveCount(0);
  await expect(page.locator('.tag.moved')).toHaveCount(0);
});

test('an officer writes a note that raiders cannot see', async ({ page, browser }) => {
  await planNight(page);
  await showList(page, 'Signups');
  const signups = page.locator('.signups');
  await signups.getByRole('button', { name: /^Aldo/ }).click();
  await openDetails(page, 'Aldo');
  await page.getByLabel('Note about Aldo').fill('Brings the summoning stone');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(signups).toContainText('Brings the summoning stone');
  await page.reload();
  await showList(page, 'Signups');
  await expect(signups).toContainText('Brings the summoning stone');
  await signups.getByRole('button', { name: /^Aldo/ }).click();
  const visitor = await asRaider(browser, page.url());
  await expect(visitor.locator('.signups')).toContainText('Aldo');
  await expect(visitor.getByText('Brings the summoning stone')).toHaveCount(0);
});

test('an officer marks a backup tank and switches them', async ({ page, browser, isMobile }) => {
  // Backups belong to the whole guild, so each run marks someone else.
  const [name, was] = isMobile ? ['Nico', 'Arms'] : ['Mona', 'Fury'];
  const someone = new RegExp(`^${name}`);
  await planNight(page);
  await showList(page, 'Signups');
  const signups = page.locator('.signups');
  const bar = page.getByRole('toolbar');
  // Two of the four tanks play something else, so a raid is short.
  for (const [i, tank] of ['Aldo', 'Dune'].entries()) {
    await showList(page, 'Signups');
    await signups.getByRole('button', { name: new RegExp(`^${tank}`) }).click();
    const details = await openDetails(page, tank);
    await details.getByLabel(`Class and spec for ${tank}`).selectOption('Warrior/Arms');
    await expect(signups.getByText('Signed up as Protection')).toHaveCount(i + 1);
    await bar.getByRole('button', { name: 'Cancel' }).click();
  }
  await split(page);
  const help = page.getByRole('region', { name: /^Who could tank/ });
  const ask = page.getByRole('button', { name: 'Who could tank?' }).first();
  const openHelp = async () => {
    await showRaid(page, 1);
    if (!(await ask.isVisible())) await showRaid(page, 2);
    await ask.click();
  };
  await openHelp();
  await expect(help.first()).toBeVisible();

  await showList(page, 'Signups');
  await signups.getByRole('button', { name: someone }).click();
  const details = await openDetails(page, name);
  await details.getByLabel('Protection (tank)').check();
  await expect(details.getByLabel('Protection (tank)')).toBeChecked();
  await bar.getByRole('button', { name: 'Cancel' }).click();
  await openHelp();
  await help
    .getByRole('button', { name: `Switch ${name} to Protection` })
    .first()
    .click();
  await showList(page, 'Signups');
  await expect(signups.getByRole('button', { name: someone })).toContainText(
    `Protection WarriorSigned up as ${was}`,
  );
  await expect(help.getByRole('button', { name: new RegExp(`Switch ${name}`) })).toHaveCount(0);

  const visitor = await asRaider(browser, page.url());
  await expect(visitor.locator('.signups')).toContainText(name);
  await expect(visitor.getByText(/Signed up as|Who could tank/)).toHaveCount(0);

  await showList(page, 'Signups');
  await signups.getByRole('button', { name: someone }).click();
  await openDetails(page, name);
  await details.getByRole('button', { name: `Back to ${was}` }).click();
  await expect(details.getByRole('button', { name: `Back to ${was}` })).toHaveCount(0);
  // Another night still knows.
  await planNight(page);
  await showList(page, 'Signups');
  await signups.getByRole('button', { name: someone }).click();
  await openDetails(page, name);
  await expect(details.getByLabel('Protection (tank)')).toBeChecked();
  await details.getByLabel('Protection (tank)').uncheck();
  await expect(details.getByLabel('Protection (tank)')).not.toBeChecked();
});

test('an officer lists an anchor, and nobody else sees it', async ({ page, browser, isMobile }) => {
  // Anchors belong to the whole guild, so each run marks someone else.
  const name = isMobile ? 'Uma' : 'Vito';
  await planNight(page);
  const add = page.getByLabel('Person to add as an anchor');
  const remove = page.getByRole('button', { name: `Remove ${name}` });
  await fromMore(page, 'Spread anchors across raids');
  // The sample signups don't arrive in this order.
  const names = (await add.locator('option').allInnerTexts()).slice(1);
  expect(names).toEqual([...names].sort());
  await add.selectOption(name);
  await page.getByRole('button', { name: 'Add anchor' }).click();
  await expect(remove).toBeVisible();
  await expect(add.locator('option', { hasText: name })).toHaveCount(0);
  await split(page);

  const visitor = await asRaider(browser, page.url());
  await expect(visitor.locator('.signups')).toContainText(name);
  await expect(visitor.getByText(/anchor/i)).toHaveCount(0);

  // Another night still knows, and starts with the list closed.
  await planNight(page);
  await expect(page.getByRole('button', { name: 'More' })).toBeVisible();
  await expect(remove).toBeHidden();
  await fromMore(page, 'Spread anchors across raids');
  await remove.click();
  await expect(remove).toHaveCount(0);
});

test('people who are not in a raid are listed by role, then by name down each column', async ({
  page,
}) => {
  await planNight(page);
  await expect(page.getByRole('button', { name: 'Split into raids' })).toBeVisible();
  await showRosters(page);
  const out = page.getByRole('region', { name: 'Not in a raid' });
  await expect(out.getByRole('listitem')).toHaveCount(28);
  await expect(out.locator('h3')).toHaveText([/^Tanks/, /^Healers/, /^Melee/, /^Ranged/]);
  for (const people of await out.getByRole('list').all()) {
    const names = await people.locator('.name').allTextContents();
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    const places = await people.getByRole('listitem').evaluateAll((all) =>
      all.map((x) => ({
        x: Math.round(x.getBoundingClientRect().x),
        y: x.getBoundingClientRect().y,
      })),
    );
    for (const [i, place] of places.entries()) {
      const before = places[i - 1];
      if (before) expect(place.x > before.x || place.y > before.y).toBe(true);
      if (before) expect(place.x).toBeGreaterThanOrEqual(before.x);
    }
  }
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

  await page.getByRole('button', { name: 'Save and lock' }).click();
  await expect(page.getByText('Rosters are final.')).toBeVisible();
  await raid(page, 2)
    .getByRole('button', { name: /^Cato/ })
    .dragTo(raid(page, 1).getByRole('heading', { name: 'Raid 1' }));
  await expect(page.getByRole('toolbar')).toContainText('Rosters are locked.');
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
    await showRaidOf(officer, name);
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
  await expect(page.getByRole('tab', { name: /1 to match/ })).toBeVisible();
  await showList(page, 'Signups');
  const who = page.getByLabel('Who is Finnabar?');
  await who.selectOption('Finn');
  await expect(who).toHaveCount(0);
  await expect(page.getByRole('tab', { name: /to match/ })).toHaveCount(0);
  await expect(page.getByText('reserved as Finnabar').first()).toBeVisible();
  await planNight(page);
  await showList(page, 'Signups');
  await expect(page.getByText('reserved as Finnabar').first()).toBeVisible();
  await page.getByRole('button', { name: /^Finn/ }).first().click();
  await openDetails(page, 'Finn');
  await page.getByRole('button', { name: 'Undo name match' }).click();
  await showList(page, 'Signups');
  await expect(who).toBeVisible();

  await fromMore(page, 'Add a person or an alt by hand');
  await page.getByRole('textbox', { name: 'Name' }).fill('Trade pug');
  await page.getByLabel('Class and spec', { exact: true }).selectOption('Mage/Frost');
  await page.getByRole('button', { name: 'Add person' }).click();
  await showList(page, 'Signups');
  await who.selectOption('Trade pug');
  await expect(page.getByRole('button', { name: /^Trade pug/ })).toHaveCount(0);
  await page
    .getByRole('button', { name: /^Finnabar/ })
    .first()
    .click();
  await openDetails(page, 'Finnabar');
  await expect(page.getByText('Added by hand as Trade pug')).toBeVisible();
  await page.getByRole('button', { name: 'Undo name match' }).click();
  await showList(page, 'Signups');
  await expect(page.getByRole('button', { name: /^Trade pug/ }).first()).toBeVisible();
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

test('Thursday keeps the people who raided on Tuesday together', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Weekly saves belong to the whole guild, so two runs at once would clash');
  // A week that no other test uses.
  await planNight(page, '900000000000000007');
  await split(page);
  const tuesday = page.url();
  const names = async (n: number) =>
    (await raid(page, n).locator('.groups .name').allTextContents()).sort();
  const before = [await names(1), await names(2)];

  await planNight(page, '900000000000000009');
  const reminder = page.getByRole('link', { name: 'Hyjal Summit (made-up people), Tuesday' });
  await expect(reminder).toBeVisible();

  await page.goto(tuesday);
  await page.getByRole('button', { name: 'Lock rosters' }).click();
  await page.getByRole('button', { name: 'Finish night' }).click();
  await page.getByRole('checkbox', { name: 'Aldo' }).uncheck();
  await page
    .getByRole('button', { name: /^Finish (night|before it starts)$/ })
    .last()
    .click();
  await expect(page.getByText('This night is finished.')).toBeVisible();

  await planNight(page, '900000000000000009');
  await expect(page.getByText('is not finished')).toHaveCount(0);
  await split(page);
  const after = [await names(1), await names(2)];
  for (const n of [0, 1]) {
    const saved = before[n]?.filter((name) => name !== 'Aldo') ?? [];
    expect(after[n]).toEqual(expect.arrayContaining(saved));
  }

  const [other, home] = before[0]?.includes('Bree') ? [2, 1] : [1, 2];
  await raid(page, home).getByRole('button', { name: /^Bree/ }).click();
  await moveTo(raid(page, other));
  await expect(raid(page, other).getByRole('button', { name: /^Bree/ })).toContainText(
    `Saved to Raid ${home}`,
  );
});

test('an officer adds an alt and deletes the night', async ({ page }) => {
  await planNight(page);
  await fromMore(page, 'Add a person or an alt by hand');
  await page.getByRole('textbox', { name: 'Name' }).fill('Hugomage');
  await page.getByLabel('Class and spec', { exact: true }).selectOption('Mage/Frost');
  await page.getByLabel('Main or alt').selectOption({ label: 'Alt of Hugo' });
  await page.getByRole('button', { name: 'Add person' }).click();
  await showList(page, 'Signups');
  await expect(page.getByRole('button', { name: /^Hugomage/ }).first()).toContainText('Alt');
  await split(page);
  const out = page.getByRole('region', { name: 'Not in a raid' });
  await expect(out.getByRole('button', { name: /^Hugomage/ })).toBeVisible();

  const url = page.url();
  await fromMore(page, 'Delete this raid night');
  await page.getByRole('checkbox', { name: /^Delete Hyjal/ }).check();
  await page.getByRole('button', { name: 'Delete this raid night' }).click();
  await expect(page).toHaveURL('/raids');
  await page.goto(url);
  await expect(page.getByRole('alert')).toHaveText('There is no raid night at this link');
});

test('an officer connects a Google Sheet', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Settings belong to the whole guild, so two runs at once would clash');
  await planNight(page);
  const night = page.url();
  const more = page.getByRole('button', { name: 'More' });
  await more.click();
  await expect(page.getByRole('link', { name: 'Activity' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open Google Sheet' })).toHaveCount(0);
  await page.goto('/settings#discord');
  const link = page.getByLabel('Google Sheet link');
  await link.fill('https://example.com');
  await page.getByRole('button', { name: 'Save Google Sheet' }).click();
  await expect(page.getByRole('alert')).toHaveText('That is not a Google Sheets link');
  await link.fill(`https://docs.google.com/spreadsheets/d/${'made-up-id'.repeat(4)}/edit`);
  await page.getByRole('button', { name: 'Save Google Sheet' }).click();
  await expect(page.getByText('Connected.')).toBeVisible();
  await page.goto(night);
  await more.click();
  await expect(page.getByRole('link', { name: 'Open Google Sheet' })).toBeVisible();
});

test('an officer clears the rosters to start over', async ({ page }) => {
  await planNight(page);
  await page.getByRole('button', { name: 'More' }).click();
  await expect(page.getByRole('button', { name: 'Clear rosters' })).toHaveCount(0);
  await page.keyboard.press('Escape');
  await split(page);
  const from = await showRaidOf(page, 'Aldo');
  await raid(page, from).getByRole('button', { name: /^Aldo/ }).click();
  await page.getByRole('button', { name: 'Take out' }).click();
  await page.getByRole('button', { name: 'Save rosters' }).click();
  const out = page.getByRole('region', { name: 'Not in a raid' });
  await expect(out).toContainText('Sitting out');

  // Discarding brings the saved rosters back.
  await fromMore(page, 'Clear rosters');
  await expect(raid(page, from)).toContainText('0 of 20');
  await expect(out.getByRole('listitem')).toHaveCount(28);
  await expect(out).not.toContainText('Sitting out');
  await page.getByRole('button', { name: 'Discard' }).click();
  await expect(raid(page, from)).toContainText('13 of 20');

  await fromMore(page, 'Clear rosters');
  await page.getByRole('button', { name: 'Save rosters' }).click();
  await expect(page.getByRole('button', { name: 'Save rosters' })).toHaveCount(0);
  await page.reload();
  await showRaid(page, from);
  await expect(raid(page, from)).toContainText('0 of 20');

  // Someone who sat out before is split like everyone else.
  await split(page);
  for (const n of [1, 2]) {
    await showRaid(page, n);
    await expect(raid(page, n)).toContainText('14 of 20');
  }
});
