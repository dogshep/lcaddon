import { type NightSummary, STILL_ON } from '@raid/shared';

/** The nights in the order officers need them. */
export function sortNights(nights: NightSummary[], now: number) {
  const at = (n: NightSummary) => Date.parse(n.startTime);
  const open = nights.filter((n) => n.status !== 'finished').sort((a, b) => at(a) - at(b));
  const isPast = (n: NightSummary) => at(n) + STILL_ON < now;
  return {
    /** The soonest first. A raid that is still going on counts. */
    coming: open.filter((n) => !isPast(n)),
    /** Raided long ago, but nobody finished them. */
    unfinished: open.filter(isPast).reverse(),
    finished: nights.filter((n) => n.status === 'finished').sort((a, b) => at(b) - at(a)),
  };
}
