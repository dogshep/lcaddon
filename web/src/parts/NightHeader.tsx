import { MS_OS_LINE, type NightView, placedIds, sheetLinks } from '@raid/shared';
import { useState } from 'react';
import { raidDate, raidTime } from '../format.ts';
import { nextStep, type Step } from '../next-step.ts';
import { type MenuGroup, type MenuItem, MoreMenu } from './MoreMenu.tsx';
import { TOOLS, type ToolName } from './Tools.tsx';

/** Posting must not trade places with finishing once the rosters are posted. */
const ORDER: Step[] = ['split', 'lock', 'compare', 'post', 'finish', 'loot'];

/** What can open beside the rosters. Only one is open at a time. */
export const signupLink = (eventId: string) => `https://raid-helper.xyz/event/${eventId}`;

export type FormName =
  | ToolName
  | 'post'
  | 'copy'
  | 'finish'
  | 'compare'
  | 'to-ms-os'
  | 'to-reserves'
  | 'vods'
  | 'raided';

/** The logo, which leads to the home page. */
export const HomeLink = () => (
  <a href="/" className="night-logo">
    <img src="/logo.png" alt="Last Call" width="48" height="48" />
  </a>
);

/** The night's title and status, the next step for officers, and the menu with the rest. */
export function NightHeader(props: {
  view: NightView;
  /** Names the change being made, or is empty. */
  busy: string;
  /** The rosters on screen have changes that are not saved. */
  unsaved: boolean;
  /** Someone is on the rosters on screen, saved or not. */
  hasRosters: boolean;
  /** The last rosters are on show. */
  comparing: boolean;
  onSplit: () => void;
  /** Null when there is nothing to clear, or the rosters can't change now. */
  onClear: (() => void) | null;
  onStatus: (status: 'open' | 'locked') => void;
  onPasteLoot: () => void;
  /** A form is on show, which has a yellow button of its own. */
  formOpen: boolean;
  onForm: (name: FormName) => void;
}) {
  const { view, busy, unsaved, hasRosters } = props;
  const [copied, setCopied] = useState(false);
  const { night } = view;
  const officer = view.officer !== null;
  const discordPost = view.officer?.discordPost;
  const vods = (view.officer?.vods ?? view.reviewer?.vods)?.length ?? 0;
  const locked = night.status === 'locked';
  const finished = night.status === 'finished';
  const signedUp = view.signups.length > 0;
  const started = new Date(night.startTime) <= new Date();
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
            label: 'Last rosters',
            onSelect: () => props.onForm('compare'),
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
        className={
          // Finishing is never the next step before the raid has started.
          next && !props.formOpen && !unsaved && (step !== 'finish' || started) ? 'main' : undefined
        }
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
  const vodsItem: MenuItem = {
    label: vods > 0 ? `VODs (${vods})` : 'VODs',
    onSelect: () => props.onForm('vods'),
  };
  const allNights: MenuItem = { label: 'All raid nights', href: '/raids' };
  const groups: MenuGroup[] = [
    {
      title: 'Share and post',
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
        discordPost?.sent && {
          label: 'Open the Discord post',
          href: discordPost.sent.link,
          external: true,
        },
        view.officer?.google && {
          label: 'Open Google Sheet',
          href: view.officer.google.link,
          external: true,
        },
      ),
    },
    {
      title: 'Change this night',
      items: items(
        locked && {
          label: 'Unlock rosters',
          disabled: busy !== '',
          onSelect: () => props.onStatus('open'),
        },
        props.onClear && {
          label: 'Clear rosters',
          disabled: busy !== '',
          onSelect: props.onClear,
        },
        finished && { label: 'Correct who raided', onSelect: () => props.onForm('finish') },
        finished && {
          label: 'Reopen night',
          disabled: busy !== '',
          onSelect: () => props.onStatus('locked'),
        },
        !finished &&
          !night.msOs && {
            label: 'Switch to MS > OS',
            onSelect: () => props.onForm('to-ms-os'),
          },
        !finished &&
          view.sheets.length === 0 && {
            label: 'Switch to soft reserves',
            onSelect: () => props.onForm('to-reserves'),
          },
        ...(finished ? [] : (['person', 'pairs', 'anchors', 'raids', 'paste'] as const).map(tool)),
      ),
    },
    {
      title: 'History',
      items: items(
        !shown.has('compare') && steps.compare,
        vodsItem,
        { label: 'Activity', href: `/activity?night=${night.id}` },
        allNights,
      ),
    },
    { title: null, items: [{ ...tool('delete'), danger: true }] },
  ];

  const reviewerGroups: MenuGroup[] = [
    {
      title: 'Review',
      items: items(
        vodsItem,
        finished && { label: 'Who raided', onSelect: () => props.onForm('raided') },
        allNights,
      ),
    },
  ];

  return (
    <header className="night-head">
      <HomeLink />
      <div className="night-title">
        <h1 title={night.title}>{night.title}</h1>
        <p>
          <span>
            {raidDate(night.startTime)}, {raidTime(night.startTime)}.
          </span>{' '}
          <span>
            {finished
              ? 'This night is finished.'
              : locked
                ? 'Rosters are final.'
                : hasRosters
                  ? 'Rosters are a draft and may change.'
                  : 'Rosters are not out yet.'}
          </span>
        </p>
        <p className="night-links">
          {!finished && night.eventId && (
            <a href={signupLink(night.eventId)} target="_blank" rel="noreferrer">
              Sign up<span className="where"> on Raid-Helper</span>
            </a>
          )}
          {night.msOs && <span>{MS_OS_LINE}</span>}
          {!finished &&
            sheetLinks(view).map(({ url, raids }) => (
              <a key={url} href={url} target="_blank" rel="noreferrer">
                Reserve loot<span className="where"> on softres.it</span>
                {raids && ` (${raids})`}
              </a>
            ))}
          {(officer || view.reviewer) && (
            <a href="/raids">
              All<span className="where"> raid</span> nights
            </a>
          )}
          {!officer && !view.reviewer && !finished && <a href="/help#raid-night">Invites</a>}
          <a href="/help">Help</a>
        </p>
      </div>
      {officer && (
        <div className="night-buttons">
          {ORDER.filter((step) => shown.has(step)).map((step) => button(step, step === main))}
          <MoreMenu groups={groups} />
        </div>
      )}
      {view.reviewer && (
        <div className="night-buttons">
          <MoreMenu groups={reviewerGroups} />
        </div>
      )}
    </header>
  );
}
