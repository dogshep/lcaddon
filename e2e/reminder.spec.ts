import { expect, test } from '@playwright/test';
import { connectDiscord, signIn } from './setup.ts';

test('an officer chooses the role to remind and sees who would get it', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'The setting belongs to the whole guild, so two runs at once would clash');
  await signIn(page);
  await connectDiscord(page);

  // The usual role is picked already.
  await expect(page.getByLabel('Remind people with')).toHaveValue(/\d+/);
  await page.getByLabel('Send the reminder').check();
  await page.getByRole('button', { name: 'Save reminder' }).click();
  await expect(page.getByText('The reminder goes out on Sunday around noon.')).toBeVisible();

  await page.getByRole('button', { name: 'Who would get it now' }).click();
  await expect(
    page.getByText(/\d+ would get it\.|has answered|no signups for the coming/),
  ).toBeVisible();
});
