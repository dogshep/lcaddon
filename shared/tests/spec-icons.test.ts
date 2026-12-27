import { expect, it } from 'vitest';
import { ALL_SPECS, specIcon } from '../src/index.ts';

it('has a different icon for every spec', () => {
  const ids = ALL_SPECS.map((s) => specIcon(s.className, s.spec)?.id);
  expect(ids).not.toContain(undefined);
  expect(new Set(ids).size).toBe(ALL_SPECS.length);
});
