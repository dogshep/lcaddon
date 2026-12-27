/** The guild raids on Eastern time, so everyone sees the same time as the raid call. */
const ZONE = 'America/New_York';

export const raidDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', {
    timeZone: ZONE,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

export const raidTime = (iso: string) =>
  `${new Date(iso).toLocaleTimeString('en-US', { timeZone: ZONE, hour: 'numeric', minute: '2-digit' })} Eastern`;

export function ago(iso: string, now: number) {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  return `${Math.floor(hours / 24)} days ago`;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Such as "Tue Dec 29". */
export function shortDate(iso: string): string {
  return new Date(iso)
    .toLocaleDateString('en-US', {
      timeZone: ZONE,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    })
    .replace(',', '');
}
