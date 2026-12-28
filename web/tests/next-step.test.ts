import { expect, test } from 'vitest';
import { nextStep } from '../src/next-step.ts';

const night = { status: 'open', hasRosters: false, posted: false, hasLoot: false } as const;

test.each([
  ['nobody is in a raid', night, 'split', ['compare']],
  ['rosters are a draft', { ...night, hasRosters: true }, 'lock', ['split', 'compare']],
  [
    'a draft is in Discord',
    { ...night, hasRosters: true, posted: true },
    'lock',
    ['split', 'compare'],
  ],
  ['locked', { ...night, status: 'locked', hasRosters: true }, 'post', ['finish']],
  [
    'locked and posted',
    { ...night, status: 'locked', hasRosters: true, posted: true },
    'finish',
    ['post'],
  ],
  ['finished without loot', { ...night, status: 'finished', hasRosters: true }, 'loot', []],
  ['finished with loot', { ...night, status: 'finished', hasLoot: true }, null, []],
] as const)('%s', (_, state, main, beside) => {
  expect(nextStep(state)).toEqual({ main, beside });
});
