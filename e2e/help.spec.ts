import { expect, test } from '@playwright/test';

test('raiders get their guide, and officers get both', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'How to join' }).click();
  await expect(page.getByRole('heading', { name: 'How to join a raid' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Officer guide' })).toHaveCount(0);

  await page.goto('/officer#key=browser-test');
  await page.getByRole('link', { name: 'Help' }).click();
  await page.getByRole('link', { name: 'Officer guide' }).click();
  await expect(page.getByRole('heading', { name: 'Officer guide' })).toBeInViewport();
});
