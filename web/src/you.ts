import type { Person } from '@raid/shared';

/** The raider this browser belongs to. It never leaves the browser. */
export interface You {
  id: string;
  name: string;
}

const KEY = 'you';

/** A browser that can't remember works as if nobody said who they are. */
export function readYou(): You | null {
  try {
    const you = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return typeof you?.id === 'string' && typeof you?.name === 'string' ? you : null;
  } catch {
    return null;
  }
}

export function saveYou(you: You | null) {
  try {
    if (you) localStorage.setItem(KEY, JSON.stringify(you));
    else localStorage.removeItem(KEY);
  } catch {
    // It still counts until the page closes.
  }
}

/** Their signup tonight. Someone who signed up another way has another id, so their name counts too. */
export function findYou(you: You, signups: Person[]): Person[] {
  const same = signups.find((p) => p.id === you.id);
  if (same) return [same];
  const name = you.name.toLowerCase();
  return signups.filter(
    (p) => p.name.toLowerCase() === name || p.character?.toLowerCase() === name,
  );
}
