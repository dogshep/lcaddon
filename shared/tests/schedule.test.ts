import { describe, expect, it } from 'vitest';
import { easternDate, easternTime, onDate, raidDates, type WeeklyRaid } from '../src/index.ts';

const tuesday: WeeklyRaid = {
  id: 'tue',
  title: 'Hyjal Summit',
  typeId: 'hyjal-summit',
  raidCount: 2,
  weekday: 2,
  time: '20:00',
  opensWeekday: 5,
  opensTime: '18:00',
  text: '',
  reserveLimit: 2,
  discordLogin: false,
  channelLink: null,
  on: true,
  skipped: [],
};

describe('weekly raid dates', () => {
  it('starts at 8 PM Eastern before and after the clocks change', () => {
    expect(easternTime('2027-03-09', '20:00')).toBe('2027-03-10T01:00:00.000Z');
    expect(easternTime('2027-03-16', '20:00')).toBe('2027-03-17T00:00:00.000Z');
    expect(easternTime('2027-11-02', '20:00')).toBe('2027-11-03T00:00:00.000Z');
    expect(easternTime('2027-11-09', '20:00')).toBe('2027-11-10T01:00:00.000Z');
    // Minutes after the clocks change, on the day itself.
    expect(easternTime('2027-03-14', '03:00')).toBe('2027-03-14T07:00:00.000Z');
  });

  it('knows an evening raid belongs to that day, not the next one', () => {
    expect(easternDate('2026-12-30T01:00:00.000Z')).toBe('2026-12-29');
  });

  it('opens both nights on the Friday before', () => {
    const opens = '2026-12-25T23:00:00.000Z';
    expect(onDate(tuesday, '2026-12-29').opensAt).toBe(opens);
    expect(onDate({ ...tuesday, weekday: 4 }, '2026-12-31').opensAt).toBe(opens);
  });

  it('opens a week before when both are on the same weekday', () => {
    const { opensAt } = onDate({ ...tuesday, opensWeekday: 2 }, '2026-12-29');
    expect(opensAt).toBe('2026-12-22T23:00:00.000Z');
  });

  it('counts days by the Eastern calendar', () => {
    // Still Tuesday evening in New York.
    const dates = raidDates(tuesday, new Date('2026-12-30T04:00:00Z'), 0, 14).map((d) => d.date);
    expect(dates).toEqual(['2026-12-29', '2027-01-05', '2027-01-12']);
  });
});
