import { expect, test } from '@playwright/test';

test('an officer adds a weekly raid, skips a date and posts one early', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The schedule belongs to the whole guild, so two runs at once would clash');
  await page.goto('/officer#key=browser-test');
  await expect(page).toHaveURL('/');
  await page.goto('/settings');
  await page
    .getByLabel('Discord channel or forum link')
    .fill('https://discord.com/channels/700000000000000001/710000000000000001');
  await page.getByLabel('A Raid-Helper signup to copy').fill('900000000000000000');
  await page.getByRole('button', { name: 'Save Discord setup' }).click();
  await expect(page.getByText('New signups will be posted in this channel.')).toBeVisible();

  await page.goto('/');
  await page.getByRole('link', { name: 'Weekly raids' }).click();
  await page.getByRole('button', { name: 'Add a weekly raid' }).click();
  // Its own kind of raid, so it never mixes with the nights of other tests.
  await page
    .getByRole('combobox', { name: 'Raid', exact: true })
    .selectOption({ label: 'Barrow Deeps (10)' });
  await page.getByLabel('How many raids at once').fill('4');
  await page.getByRole('button', { name: 'Save weekly raid' }).click();

  const raid = page.getByRole('region', { name: 'Barrow Deeps' });
  await expect(raid).toContainText(
    '4 raids of Barrow Deeps at 8:00 PM Eastern. Signups open the Friday before at 6:00 PM Eastern.',
  );
  await expect(raid.getByRole('status')).toContainText('Paused');
  await expect(page.getByText('The automatic check has not run yet.')).toHaveCount(0);

  const dates = page.getByRole('listitem').filter({ hasText: 'Barrow Deeps, Tuesday' });
  await dates.last().getByRole('button', { name: /^Skip/ }).click();
  await expect(dates.last()).toContainText('Skipped');
  await dates.first().getByRole('button', { name: /^Post/ }).click();
  await dates.first().getByRole('button', { name: 'Post to Discord' }).click();
  await expect(dates.first()).toContainText('Posted');

  await raid.getByRole('button', { name: 'Turn on' }).click();
  await expect(raid.getByRole('status')).toHaveText('On');
  await expect(page.getByText('The automatic check has not run yet.')).toBeVisible();
  await raid.getByRole('button', { name: 'Pause' }).click();
  await expect(raid.getByRole('status')).toContainText('Paused');

  await dates.first().getByRole('link').click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Barrow Deeps, Tue');
  await page.goto('/schedule');
  await raid.getByRole('button', { name: 'Remove' }).click();
  await raid.getByRole('button', { name: 'Remove for good' }).click();
  await expect(raid).toHaveCount(0);
});
