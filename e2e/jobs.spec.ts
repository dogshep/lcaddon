import { expect, test } from '@playwright/test';
import { fromMore, openTool, showList, showPlanning, signIn } from './setup.ts';

test('an officer lists the usual jobs, fills them, and raiders see their own', async ({
  page,
  browser,
  isMobile,
}) => {
  test.skip(isMobile, 'Job lists belong to the whole guild, so two runs at once would clash');
  await signIn(page);
  await openTool(page, 'Job lists');
  // Its own kind of raid, so it never mixes with the nights of other tests.
  const list = page.getByRole('region', { name: "Onyxia's Lair" });
  const add = async (name: string, need: string, more: { turns?: boolean; mark?: string } = {}) => {
    await list.getByRole('button', { name: 'Add a job' }).click();
    const form = page.getByRole('form', { name: 'New job' });
    await form.getByLabel('Boss').fill('Test Boss');
    await form.getByRole('textbox', { name: 'Job', exact: true }).fill(name);
    await form.getByLabel('What it needs').selectOption({ label: need });
    if (more.mark) await form.getByLabel('Raid mark').selectOption(more.mark);
    if (more.turns) {
      await form.getByLabel('How many people').selectOption('2');
      await form.getByLabel('People take turns').check();
    }
    await form.getByRole('button', { name: 'Add job' }).click();
  };
  await add('Kick the big spell', 'Interrupt', { turns: true });
  await add('Sheep the left add', 'Sheep', { mark: 'Moon' });
  await list.getByRole('button', { name: 'Save job list' }).click();
  await expect(list.getByRole('button', { name: 'Save job list' })).toHaveCount(0);
  await list.getByRole('button', { name: 'Turn on' }).click();
  await expect(list.getByRole('button', { name: 'Turn off' })).toBeVisible();

  await page.goto('/raids');
  await showPlanning(page);
  await page.getByRole('radio', { name: 'Onyxia' }).check();
  await page.getByLabel('Paste links I already have').check();
  await page.getByLabel('Raid-Helper event link').fill('900000000000000000');
  await page.getByRole('button', { name: 'Create raid night' }).click();
  await page.waitForURL('**/night/*');
  await page.getByRole('button', { name: 'Split into raids' }).click();
  await page.getByRole('button', { name: 'Save rosters' }).click();

  await showList(page, 'Boss jobs');
  const jobs = page.getByRole('region', { name: /^Jobs in/ });
  await expect(jobs).toContainText('3 of 3 open');
  await jobs.getByRole('button', { name: 'Fill jobs' }).click();
  await expect(jobs).toContainText('All filled');
  const sheep = jobs.getByLabel('Sheep the left add');
  await expect(sheep.locator('option:checked')).toContainText('Mage');
  await sheep.selectOption({ label: 'Aldo, Protection Warrior' });
  await expect(jobs).toContainText('May not be able to do this');
  // Looking at another list keeps the jobs that are not saved yet, and says so.
  await showList(page, 'Signups');
  await expect(jobs).toBeHidden();
  await expect(page.getByRole('tab', { name: /^Boss jobs/ })).toContainText('not saved');
  await showList(page, 'Boss jobs');
  await expect(jobs).toContainText('May not be able to do this');
  await jobs.getByRole('button', { name: 'Save jobs' }).click();
  await expect(jobs.getByRole('button', { name: 'Copy jobs' })).toBeVisible();

  // Taking someone out opens their job, and filling changes only that one.
  await page.getByRole('button', { name: /^Aldo/ }).first().click();
  await page.getByRole('button', { name: 'Take out' }).click();
  await expect(jobs.getByRole('button', { name: 'Fill open jobs' })).toBeDisabled();
  await page.getByRole('button', { name: 'Save rosters' }).click();
  await expect(jobs).toContainText('Aldo left this raid');
  await jobs.getByRole('button', { name: 'Fill open jobs' }).click();
  const mage = await sheep.locator('option:checked').textContent();
  await jobs.getByRole('button', { name: 'Save jobs' }).click();
  await expect(jobs.getByRole('button', { name: 'Save jobs' })).toHaveCount(0);

  await fromMore(page, 'Post rosters to Discord');
  const post = page.getByRole('region', { name: 'Post rosters to Discord' });
  await expect(post.getByRole('img', { name: /^Jobs in .*Sheep the left add/ })).toBeVisible();
  if (process.env.SHOTS) await post.screenshot({ path: `${process.env.SHOTS}/post.png` });
  await post.getByRole('button', { name: 'Post rosters' }).click();
  await expect(page.getByRole('region', { name: 'Notices' })).toContainText(
    'Rosters posted in Discord just now.',
  );

  const phone = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const raider = await phone.newPage();
  await raider.goto(page.url());
  const name = mage?.split(',')[0] ?? '';
  await raider.getByLabel('Find a person or an item').fill(name);
  await raider.getByRole('button', { name: 'See more' }).click();
  await expect(raider.getByRole('region', { name: `Raid of ${name}` })).toContainText(
    'Test Boss: Sheep the left add (Moon)',
  );
  await showList(raider, 'Boss jobs');
  await expect(raider.getByRole('region', { name: /^Jobs in/ })).toContainText(name);
  await expect(raider.getByRole('button', { name: 'Fill jobs' })).toHaveCount(0);
  if (process.env.SHOTS) {
    await raider.screenshot({ path: `${process.env.SHOTS}/raider.png`, fullPage: true });
    await jobs.screenshot({ path: `${process.env.SHOTS}/officer.png` });
    await page.goto('/jobs');
    await list.screenshot({ path: `${process.env.SHOTS}/lists.png` });
  }
});
