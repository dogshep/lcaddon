import type { NightSummary } from '@raid/shared';
import { expect, test } from 'vitest';
import { sortNights } from '../src/nights.ts';

const night = (startTime: string, status: NightSummary['status'] = 'open'): NightSummary => ({
  id: startTime,
  title: 'Hyjal Summit',
  startTime,
  status,
  raids: [],
});
const now = Date.parse('2026-01-07T04:00:00Z');
const ids = (nights: NightSummary[]) => nights.map((n) => n.id.slice(0, 10));

test('the next night comes first, then old ones to finish, then finished ones', () => {
  const sorted = sortNights(
    [
      night('2025-12-23T01:00:00Z', 'finished'),
      night('2026-01-14T01:00:00Z'),
      night('2025-12-30T01:00:00Z'),
      night('2026-01-09T01:00:00Z', 'locked'),
      night('2026-01-02T01:00:00Z', 'finished'),
      night('2026-01-01T01:00:00Z'),
    ],
    now,
  );
  expect(ids(sorted.coming)).toEqual(['2026-01-09', '2026-01-14']);
  expect(ids(sorted.unfinished)).toEqual(['2026-01-01', '2025-12-30']);
  expect(ids(sorted.finished)).toEqual(['2026-01-02', '2025-12-23']);
});

test('a raid that started tonight is still the next one', () => {
  const { coming } = sortNights(
    [night('2026-01-09T01:00:00Z'), night('2026-01-07T01:00:00Z')],
    now,
  );
  expect(ids(coming)).toEqual(['2026-01-07', '2026-01-09']);
});
