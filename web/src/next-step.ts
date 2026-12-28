import type { NightStatus } from '@raid/shared';

export type Step = 'split' | 'lock' | 'compare' | 'post' | 'finish' | 'loot';

/** Which step an officer most likely takes next, and which others are worth a button of their own. */
export function nextStep(night: {
  status: NightStatus;
  /** Someone is in a raid, on the rosters on screen. */
  hasRosters: boolean;
  /** The rosters are in Discord already. */
  posted: boolean;
  /** Someone recorded loot, or that there was none. */
  hasLoot: boolean;
}): { main: Step | null; beside: Step[] } {
  if (night.status === 'finished') return { main: night.hasLoot ? null : 'loot', beside: [] };
  if (night.status === 'locked') {
    return night.posted
      ? { main: 'finish', beside: ['post'] }
      : { main: 'post', beside: ['finish'] };
  }
  return night.hasRosters
    ? { main: 'lock', beside: ['split', 'compare'] }
    : { main: 'split', beside: ['compare'] };
}
