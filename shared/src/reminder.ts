import {
  addDays,
  easternDate,
  easternHour,
  raidTime,
  type WeeklyRaid,
  weekdayOf,
} from './schedule.ts';
import type { Night } from './types.ts';

const SUNDAY = 0;
const TUESDAY = 2;
const THURSDAY = 4;
/** "Mid day". The timer calls four times in this hour. */
const FROM_HOUR = 12;
/** Nothing is sent from 11 PM to 8 AM Eastern, as for the signup ping. */
const BEFORE_HOUR = 23;

/** Whether the Sunday reminder may go out now. A Sunday that is missed is not made up for. */
export function isReminderTime(iso: string): boolean {
  const hour = easternHour(iso);
  return weekdayOf(easternDate(iso)) === SUNDAY && hour >= FROM_HOUR && hour < BEFORE_HOUR;
}

/** The nights of the weekly raids on the coming Tuesday and the Thursday after it. */
export function reminderNights(nights: Night[], weekly: WeeklyRaid[], now: string): Night[] {
  const today = easternDate(now);
  const tuesday = addDays(today, (TUESDAY - weekdayOf(today) + 7) % 7 || 7);
  const dates = new Map([
    [tuesday, TUESDAY],
    [addDays(tuesday, THURSDAY - TUESDAY), THURSDAY],
  ]);
  return nights
    .filter((night) => {
      const weekday = dates.get(easternDate(night.startTime));
      return (
        weekday !== undefined &&
        night.eventId !== null &&
        night.status !== 'finished' &&
        !night.lootOnly &&
        weekly.some((w) => w.weekday === weekday && night.raids.some((r) => r.typeId === w.typeId))
      );
    })
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
}

/** The direct message. `link` opens the signup in Discord. */
export function reminderText(
  signups: { title: string; startTime: string; link: string }[],
): string {
  return [
    `We don't have your answer for ${signups.length === 1 ? 'this raid' : 'these raids'} yet:`,
    ...signups.map((x) => `- ${x.title}, ${raidTime(x.startTime)}: ${x.link}`),
    'Please sign up, or mark Tentative or Absence.',
    "Replies to this message aren't read. Please message an officer with any questions.",
  ].join('\n');
}
