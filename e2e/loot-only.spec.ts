import { expect, type Page, test } from '@playwright/test';
import { openTool, showPlanning, signIn } from './setup.ts';

/** Records belong to the whole guild, so each browser uses its own days and names. */
const setups = {
  computer: { event: '51', date: '2026-12-20', shown: 'Sunday, December 20', pug: 'Odd Barrel' },
  phone: { event: '52', date: '2026-12-21', shown: 'Monday, December 21', pug: 'Even Barrel' },
};

const loot = (page: Page) => page.getByRole('region', { name: 'Loot' });

async function start(page: Page, date: string) {
  await page.goto('/loot');
  await page.getByRole('button', { name: 'Record loot only' }).click();
  const form = page.getByRole('form', { name: 'Record loot only' });
  await expect(form.getByLabel('Raid')).toHaveValue('onyxias-lair');
  await form.getByLabel('Date').fill(date);
  await form.getByRole('button', { name: 'Continue' }).click();
  await page.waitForURL('**/night/*');
}

test('an officer records loot from a raid nobody planned', async ({ page, browser, isMobile }) => {
  const { event, date, shown, pug } = setups[isMobile ? 'phone' : 'computer'];
  await signIn(page);
  await showPlanning(page);
  await page.getByLabel('Paste links I already have').check();
  await page.getByLabel('Raid-Helper event link').fill(`9000000000000000${event}`);
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');

  await start(page, date);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Onyxia's Lair, ${shown}`);
  await page
    .getByLabel('Loot from the game')
    .fill(
      [
        'dateTime,character,itemID,offspec,id',
        `${date},Bree,18813,0,1`,
        `${date},${pug},17064,0,2`,
        '2026-12-01,Bree,17067,0,3',
      ].join('\n'),
    );
  await page.getByRole('button', { name: 'Check loot' }).click();
  await expect(loot(page)).toContainText('Left out, from other nights: 1');
  await expect(loot(page).getByLabel('Who is Bree?')).toHaveCount(0);
  await loot(page).getByLabel(`Who is ${pug}?`).selectOption('Gwen');
  await loot(page).getByRole('button', { name: 'Save 2 items' }).click();
  await expect(loot(page)).toContainText(`${pug} (Gwen)`);

  // The same raid and day open the same record.
  const url = page.url();
  await start(page, date);
  expect(page.url()).toBe(url);
  await loot(page)
    .getByRole('button', { name: `Change Shard of the Scale, ${pug}` })
    .click();
  await loot(page).getByRole('button', { name: 'Remove item' }).click();
  await expect(loot(page)).not.toContainText(pug);

  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto('/loot');
  const heading = visitor.getByRole('heading', { name: `Onyxia's Lair, ${shown}` });
  await expect(heading).toBeVisible();
  await expect(heading.getByRole('link')).toHaveCount(0);
  await expect(visitor.getByRole('button', { name: 'Record loot only' })).toHaveCount(0);

  await page.getByRole('link', { name: 'All loot' }).last().click();
  await openTool(page, 'Raid nights');
  await expect(page.getByRole('heading', { name: 'Coming up' })).toBeVisible();
  await expect(page.getByRole('link', { name: new RegExp(shown) })).toHaveCount(0);

  await page.goto(url);
  await page.getByRole('button', { name: 'Delete this record' }).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page.waitForURL('**/loot');
  await expect(page.getByText('Loading…')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: shown })).toHaveCount(0);
});
