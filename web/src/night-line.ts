import type { NightView } from '@raid/shared';
import { raidDate } from './format.ts';

/** What the line under a night's title is about. */
export type NightLine =
  'failed' | 'conflict' | 'picked' | 'unsaved' | 'search' | 'you' | 'notice' | 'quiet';

/** There is one line, so only the first thing that applies gets it. */
export function nightLine(now: {
  /** What went wrong last, or empty. */
  error: string;
  /** Another officer saved other rosters first. */
  conflict: boolean;
  picked: boolean;
  unsaved: boolean;
  /** Someone is searching, and the line says what fits. */
  search: boolean;
  /** A raider told this browser who they are. */
  you: boolean;
  notices: number;
}): NightLine {
  if (now.error) return 'failed';
  if (now.conflict) return 'conflict';
  if (now.picked) return 'picked';
  if (now.unsaved) return 'unsaved';
  if (now.search) return 'search';
  if (now.you) return 'you';
  return now.notices > 0 ? 'notice' : 'quiet';
}

export interface Notice {
  id: string;
  /** A link the sentence starts with. */
  lead?: { href: string; label: string };
  text: string;
  /** Opens another site. */
  link?: { href: string; label: string };
  /** What can be tried again. */
  retry?: 'google' | 'signup';
}

/** Characters in the saved rosters of tonight and of another night this week, by that day. */
function inBothNights({ officer, night, rosters, signups, gone }: NightView) {
  const days = new Map<string, string[]>();
  for (const person of officer ? [...signups, ...gone] : []) {
    for (const other of officer?.otherNights[person.id] ?? []) {
      const here = night.raids.some(
        (r) =>
          r.typeId === other.typeId && rosters.slots[r.id]?.some((slot) => slot?.id === person.id),
      );
      if (!other.placed || !here) continue;
      const day = raidDate(other.startTime);
      days.set(day, [...(days.get(day) ?? []), person.name]);
    }
  }
  return days;
}

/** Everything about a night that needs attention, most important first. */
export function nightNotices(view: NightView, expiredLink: boolean): Notice[] {
  const { night, officer } = view;
  const notices: Notice[] = [];
  const say = (id: string, text: string, more: Partial<Notice> = {}) =>
    notices.push({ id, text, ...more });

  if (!officer && expiredLink) {
    say('link', 'Your officer link no longer works. Ask another officer for your own link.');
  }
  for (const [kind, label] of [
    ['cancelled', 'No longer coming'],
    ['new', 'New signups'],
    ['changed', 'Changed class or spec'],
  ] as const) {
    // Only officers can act on it.
    const next =
      officer && night.status === 'locked'
        ? ' To change them, choose More, then Unlock rosters.'
        : '';
    const names = view.flags.filter((f) => f.kind === kind).map((f) => f.name);
    if (names.length > 0) {
      say(kind, `${label}: ${names.join(', ')}. The rosters were locked before that.${next}`);
    }
  }
  if (officer && night.sheetMissing) {
    say(
      'sheet',
      'The signup was posted, but its softres.it sheet was not made. Make one on softres.it, then add its link to each raid under More, Change raids, links and role numbers.',
    );
  }
  if (officer && night.signupBehind && night.status !== 'finished') {
    say('signup', 'The signup in Discord may still show the old loot rule.', { retry: 'signup' });
  }
  for (const n of officer?.unfinished ?? []) {
    // Planning ahead: a raid that hasn't started can't be finished yet.
    const started = new Date(n.startTime) <= new Date();
    say(
      n.id,
      started
        ? 'is not finished. Finish it first, so everyone stays in the raid they started this week.'
        : 'comes first. After that raid, finish it and split this night again, so everyone stays in the same raid.',
      { lead: { href: `/night/${n.id}`, label: `${n.title}, ${raidDate(n.startTime)}` } },
    );
  }
  for (const [day, names] of inBothNights(view)) {
    say(
      `both-${day}`,
      `Also in the raid on ${day}: ${names.join(', ')}. A character gets one run of a raid a week, so take them out of one night.`,
    );
  }
  const problems = [
    view.signupsError && `Raid-Helper: ${view.signupsError}.`,
    ...view.sheets.map((s) => s.error && `softres.it: ${s.error}.`),
  ].filter(Boolean);
  if (problems.length > 0) {
    say('sites', `${problems.join(' ')} The page shows the last data it could read.`);
  }
  if (view.jobsFailed) {
    say('jobs', 'The boss jobs could not be read. The rosters are not affected.');
  }
  const sent = officer?.discordPost.sent;
  if (sent?.changed && night.status !== 'finished') {
    say(
      'discord',
      'The rosters, boss jobs or missing reserves changed since they were posted in Discord.',
      { link: { href: sent.link, label: 'Open the post' } },
    );
  }
  if (officer?.google?.error) {
    say('google', `This night is not up to date in the Google Sheet. ${officer.google.error}.`, {
      retry: 'google',
    });
  }
  return notices;
}
