import { describe, expect, it } from 'vitest';
import { isReminderTime, reminderNights, reminderText } from '../src/reminder.ts';
import type { WeeklyRaid } from '../src/schedule.ts';
import type { Night } from '../src/types.ts';

const weekly = (weekday: number, typeId = 'hyjal-summit') => ({ weekday, typeId }) as WeeklyRaid;
const WEEKLY = [weekly(2), weekly(4)];

/** A night at 8 PM Eastern on this January 2027 date. */
function night(day: number, typeId = 'hyjal-summit', extra: Partial<Night> = {}): Night {
  const startTime = new Date(Date.UTC(2027, 0, day + 1, 1)).toISOString();
  return {
    id: `${typeId}-${day}`,
    title: 'Test',
    startTime,
    eventId: '900000000000000001',
    status: 'open',
    raids: [
      {
        id: 'r',
        typeId,
        name: 'Raid 1',
        size: 20,
        startTime,
        sheetId: null,
        targets: { tanks: { min: 2, max: 3 }, healers: { min: 4, max: 5 }, buffs: [] },
      },
    ],
    ...extra,
  };
}

const ids = (nights: Night[], now: string) => reminderNights(nights, WEEKLY, now).map((n) => n.id);

describe('the Sunday reminder', () => {
  it('goes out on Sunday from noon, never at night', () => {
    // January 3, 2027 is a Sunday, and Eastern is five hours behind.
    expect(isReminderTime('2027-01-03T16:59:00Z')).toBe(false);
    expect(isReminderTime('2027-01-03T17:01:00Z')).toBe(true);
    expect(isReminderTime('2027-01-04T03:59:00Z')).toBe(true);
    expect(isReminderTime('2027-01-04T04:00:00Z')).toBe(false);
    expect(isReminderTime('2027-01-04T17:01:00Z')).toBe(false);
  });

  it('is about the coming Tuesday and Thursday weekly raids only', () => {
    const nights = [
      night(7),
      night(5),
      night(6, 'barrow-deeps'),
      night(5, 'onyxias-lair'),
      night(12),
      night(14, 'hyjal-summit'),
    ];
    expect(ids(nights, '2027-01-03T17:01:00Z')).toEqual(['hyjal-summit-5', 'hyjal-summit-7']);
  });

  it('leaves out nights without a signup and finished ones', () => {
    const nights = [
      night(5, 'hyjal-summit', { eventId: null }),
      night(7, 'hyjal-summit', { status: 'finished' }),
    ];
    expect(ids(nights, '2027-01-03T17:01:00Z')).toEqual([]);
  });

  it('names each raid with its Eastern time and signup', () => {
    const text = reminderText([{ title: 'Hyjal', startTime: night(5).startTime, link: 'LINK' }]);
    expect(text).toContain('this raid');
    expect(text).toContain('- Hyjal, 8:00 PM Eastern: LINK');
    expect(text).toContain('message an officer with any questions');
  });
});
