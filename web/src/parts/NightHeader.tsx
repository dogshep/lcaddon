import { type NightView, placedIds } from '@raid/shared';
import { useState } from 'react';
import { ago, raidDate, raidTime } from '../format.ts';
import { nextStep, type Step } from '../next-step.ts';
import { type MenuItem, MoreMenu } from './MoreMenu.tsx';
import { TOOLS, type ToolName } from './Tools.tsx';

/** A form that opens above the rosters. Only one is open at a time. */
export type FormName = ToolName | 'post' | 'copy' | 'finish';

/** The night's title and status, the next step for officers, and the menu with the rest. */
export function NightHeader(props: {
  view: NightView;
  now: number;
  /** Names the change being made, or is empty. */
  busy: string;
  /** The rosters on screen have changes that are not saved. */
  unsaved: boolean;
  /** Someone is on the rosters on screen, saved or not. */
  hasRosters: boolean;
  /** The last rosters are on show. */
  comparing: boolean;
  onCompare: () => void;
  onRefresh: () => void;
  onSplit: () => void;
  onStatus: (status: 'open' | 'locked') => void;
  onPasteLoot: () => void;
  /** A form is on show, which has a yellow button of its own. */
  formOpen: boolean;
  onForm: (name: FormName) => void;
}) {
  const { view, now, busy, unsaved, hasRosters } = props;
  const [copied, setCopied] = useState(false);
  const { night } = view;
  const officer = view.officer !== null;
  const discordPost = view.officer?.discordPost;
  const locked = night.status === 'locked';
  const finished = night.status === 'finished';
  const signedUp = view.signups.length > 0;
  const savedRosters = placedIds(view.rosters).size > 0;

  const { main, beside } = nextStep({
    status: night.status,
    hasRosters,
    posted: Boolean(discordPost?.sent),
    hasLoot: view.loot !== null,
  });
  // Null for a step this night does not offer.
  const steps: Record<Step, MenuItem | null> = {
    split: {
      label: busy === 'split' ? 'Splitting…' : hasRosters ? 'Split again' : 'Split into raids',
      disabled: busy !== '' || !signedUp,
      onSelect: props.onSplit,
    },
    lock: {
      label: unsaved ? 'Save and lock' : 'Lock rosters',
      disabled: busy !== '',
      onSelect: () => props.onStatus('locked'),
    },
    compare:
      !finished && view.officer?.hasEarlier
        ? {
            label: props.comparing ? 'Hide last rosters' : 'Last rosters',
            onSelect: props.onCompare,
          }
        : null,
    post:
      !finished && savedRosters
        ? {
            label: discordPost?.sent ? 'Update rosters in Discord' : 'Post rosters to Discord',
            // Unsaved changes would not be in the post.
            disabled: busy !== '' || unsaved,
            onSelect: () => props.onForm('post'),
          }
        : null,
    finish: { label: 'Finish night', onSelect: () => props.onForm('finish') },
    loot: { label: 'Paste loot from Gargul', onSelect: props.onPasteLoot },
  };
  const button = (step: Step, next: boolean) => {
    const item = steps[step];
    if (!item) return null;
    return (
      <button
        key={step}
        type="button"
        // Unsaved rosters have a yellow button of their own too.
        className={next && !props.formOpen && !unsaved ? 'main' : undefined}
        disabled={item.disabled}
        aria-expanded={step === 'compare' ? props.comparing : undefined}
        onClick={item.onSelect}
      >
        {item.label}
      </button>
    );
  };

  const items = (...list: (MenuItem | null | false | undefined)[]) =>
    list.filter((item): item is MenuItem => Boolean(item));
  const shown = new Set<Step | null>([main, ...beside]);
  const tool = (name: ToolName): MenuItem => ({
    label: TOOLS[name],
    onSelect: () => props.onForm(name),
  });
  const groups = [
    {
      title: 'Share',
      items: items(
        !shown.has('post') && steps.post,
        !finished &&
          savedRosters && {
            label: 'Copy for addon',
            disabled: busy !== '' || unsaved,
            onSelect: () => props.onForm('copy'),
          },
        {
          label: copied ? 'Link copied' : 'Copy link for raiders',
          stay: true,
          onSelect: async () => {
            await navigator.clipboard.writeText(`${location.origin}/night/${night.id}`);
            setCopied(true);
          },
        },
        view.officer?.google && {
          label: 'Open Google Sheet',
          href: view.officer.google.link,
          external: true,
        },
      ),
    },
    {
      title: 'Change',
      items: items(
        locked && {
          label: 'Unlock rosters',
          disabled: busy !== '',
          onSelect: () => props.onStatus('open'),
        },
        finished && {
          label: 'Reopen night',
          disabled: busy !== '',
          onSelect: () => props.onStatus('locked'),
        },
        ...(finished ? [] : (['person', 'pairs', 'anchors', 'raids', 'paste'] as const).map(tool)),
      ),
    },
    {
      title: 'Look up',
      items: items(
        !shown.has('compare') && steps.compare,
        { label: 'Activity', href: `/activity?night=${night.id}` },
        { label: 'All raid nights', href: '/raids' },
      ),
    },
    { title: 'Delete', items: [tool('delete')] },
  ];

  return (
    <header className="top">
      <div>
        <h1>{night.title}</h1>
        <p>
          {raidDate(night.startTime)}, {raidTime(night.startTime)}.{' '}
          {finished
            ? 'This night is finished.'
            : locked
              ? 'Rosters are final.'
              : hasRosters
                ? 'Rosters are a draft and may change.'
                : 'Rosters are not out yet.'}
        </p>
        <p className="muted">
          {view.signupsRefreshedAt
            ? `Signups read ${ago(view.signupsRefreshedAt, now)}.`
            : 'Signups have not been read yet.'}{' '}
          <button type="button" className="link" disabled={busy !== ''} onClick={props.onRefresh}>
            {busy === 'refresh' ? 'Reading…' : 'Refresh'}
          </button>
        </p>
      </div>
      {officer && (
        <div className="row">
          {main && button(main, true)}
          {beside.map((step) => button(step, false))}
          <MoreMenu groups={groups} />
        </div>
      )}
    </header>
  );
}
