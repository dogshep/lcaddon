import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { ADDON_LISTS, consumesLua } from './addon-lists.ts';

test('the addon has the same consume lists as the site', () => {
  // If this fails, run `npm run addon:lists`.
  expect(readFileSync(ADDON_LISTS, 'utf8')).toBe(consumesLua());
});
