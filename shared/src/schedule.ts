/** The guild raids on Eastern time, whatever the clocks do. */
export const GUILD_ZONE = 'America/New_York';
const DAY_MS = 86_400_000;

export const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

/** The recipe for a raid that repeats every week. Days count from Sunday, and times are Eastern. */
export interface WeeklyRaid {
  id: string;
  title: string;
  typeId: string;
  /** How many raids run side by side. They are named Raid 1, Raid 2 and so on every week. */
  raidCount: number;
  weekday: number;
  time: string;
  /** Signups open on the last such day before the raid. */
  opensWeekday: number;
  opensTime: string;
  text: string;
  reserveLimit: number;
  discordLogin: boolean;
  /** Where to post, or null for the channel in Settings. */
  channelLink: string | null;
  on: boolean;
  skipped: string[];
}

/** One weekly raid on one date. */
export interface RaidDate {
  /** Eastern date, such as "2026-12-29". */
  date: string;
  startTime: string;
  opensAt: string;
}

export type DateState =
  | 'planned'
  | 'due'
  | 'waiting'
  | 'posting'
  | 'posted'
  | 'unsure'
  | 'failed'
  | 'skipped'
  | 'paused'
  | 'missed';

export interface ScheduledDate extends RaidDate {
  weeklyId: string;
  title: string;
  state: DateState;
  /** Why it failed or waits, in plain words. */
  reason: string | null;
  nightId: string | null;
}

export interface ScheduleView {
  version: string | null;
  raids: WeeklyRaid[];
  /** The Discord role pinged when signups post, or empty for nobody. */
  ping: string;
  dates: ScheduledDate[];
  /** When the automatic check last ran, or null if it never has. */
  checkedAt: string | null;
  /** Whether that is too long ago, while a weekly raid is on. */
  checkStopped: boolean;
  /** Whether the Raid-Helper key and the Discord channel are set up. */
  ready: boolean;
}

const wall = new Intl.DateTimeFormat('en-US', {
  timeZone: GUILD_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
});

/** What an Eastern clock shows, as if it were UTC. */
function onTheWall(ms: number): number {
  const parts = wall.formatToParts(ms);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
}

export const easternDate = (iso: string) =>
  new Date(onTheWall(Date.parse(iso))).toISOString().slice(0, 10);

export const easternHour = (iso: string) => new Date(onTheWall(Date.parse(iso))).getUTCHours();

/** Nobody is pinged from 11 PM to 8 AM Eastern. */
export function isQuietTime(iso: string): boolean {
  const hour = easternHour(iso);
  return hour >= 23 || hour < 8;
}

/** The moment an Eastern clock shows this date and time. */
export function easternTime(date: string, time: string): string {
  const wanted = Date.parse(`${date}T${time}:00Z`);
  let ms = wanted;
  // The second pass matters only when the clocks change in between.
  for (let i = 0; i < 2; i++) ms += wanted - onTheWall(ms);
  return new Date(ms).toISOString();
}

export const addDays = (date: string, days: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
export const weekdayOf = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

export function onDate(raid: WeeklyRaid, date: string): RaidDate {
  const before = (raid.weekday - raid.opensWeekday + 7) % 7 || 7;
  return {
    date,
    startTime: easternTime(date, raid.time),
    opensAt: easternTime(addDays(date, -before), raid.opensTime),
  };
}

/** This raid's dates, from `from` days before today up to `to` days after it. */
export function raidDates(raid: WeeklyRaid, now: Date, from: number, to: number): RaidDate[] {
  const today = easternDate(now.toISOString());
  const dates: RaidDate[] = [];
  for (let day = from; day <= to; day++) {
    const date = addDays(today, day);
    if (weekdayOf(date) === raid.weekday) dates.push(onDate(raid, date));
  }
  return dates;
}

/** Such as "Tue Dec 29". */
export const shortDate = (iso: string) =>
  new Date(iso)
    .toLocaleDateString('en-US', {
      timeZone: GUILD_ZONE,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })
    .replace(',', '');

export const raidTime = (iso: string) =>
  `${new Date(iso).toLocaleTimeString('en-US', { timeZone: GUILD_ZONE, hour: 'numeric', minute: '2-digit' })} Eastern`;
