import { expect, test } from '@playwright/test';
import { connectDiscord, openTool, signIn } from './setup.ts';

test('an officer sets who someone added by hand is in Discord', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The list belongs to the whole guild, so two runs at once would clash');
  await signIn(page);
  await connectDiscord(page);
  // Someone only an officer knows about, on a night of their own.
  const key = { 'x-officer-key': 'browser-test' };
  const night = await page.request.post('/api/nights', {
    headers: key,
    data: {
      title: 'Names test',
      startTime: '2027-03-03T01:00:00.000Z',
      raids: [{ typeId: 'hyjal-summit', name: 'Raid 1' }],
    },
  });
  const { id } = await night.json();
  await page.request.post(`/api/nights/${id}/signups`, {
    headers: key,
    data: { name: 'Visitor Handmade', className: 'Warrior', spec: 'Fury' },
  });

  await openTool(page, 'Names');
  const row = page.getByRole('row', { name: /Visitor Handmade/ });
  await row.getByRole('button', { name: 'Use “Visitor”' }).click();
  await expect(row.getByRole('cell', { name: /^Visitor/ }).last()).toBeVisible();
  await row.getByRole('button', { name: 'Change Visitor Handmade' }).click();
  await row.getByRole('button', { name: 'Remove' }).click();
  await expect(row.getByRole('button', { name: 'Use “Visitor”' })).toBeVisible();
  // A match from Raid-Helper can be changed too, after a warning.
  await page
    .getByRole('button', { name: /^Change / })
    .first()
    .click();
  await expect(page.getByText('so it is normally right')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.request.delete(`/api/nights/${id}`, { headers: key });
});
