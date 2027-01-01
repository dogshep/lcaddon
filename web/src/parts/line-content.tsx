import type { Night, Person, Rosters } from '@raid/shared';
import { Fragment, type ReactNode } from 'react';
import { plural } from '../format.ts';
import type { NightLine, Notice } from '../night-line.ts';
import { type search, whereIs } from '../search.ts';
import { signupLink } from './NightHeader.tsx';
import { NoticeText } from './Notices.tsx';
import type { Picked } from './RaidCard.tsx';

/** What the line under a night's title says, and the buttons beside it. */
export function lineContent(
  line: NightLine,
  props: {
    night: Night;
    rosters: Rosters;
    /** What is being done right now, or empty. */
    busy: string;
    error: string;
    /** What was typed in the search box. */
    find: string;
    result: ReturnType<typeof search>;
    /** The person the search or this browser points to. */
    found: Person | null;
    /** How many other people fit the search. */
    others: number;
    /** The raider this browser belongs to. */
    youName: string | undefined;
    picked: Picked | null;
    pickedName: string | undefined;
    notice: Notice | undefined;
    /** How old the page's data is. */
    age: ReactNode;
    editable: boolean;
    hasMouse: boolean;
    detailsOpen: boolean;
    theirsOpen: boolean;
    onCloseError: () => void;
    onUseTheirs: () => void;
    onReplaceTheirs: () => void;
    onUnlock: () => void;
    onTakeOut: (person: string, raidId: string) => void;
    onDetails: () => void;
    onCancelPick: () => void;
    onDiscard: () => void;
    onSave: () => void;
    onTheirs: () => void;
    onShowReserves: () => void;
    onForget: () => void;
    onRetry: (what: 'google' | 'signup') => void;
  },
): [ReactNode, ReactNode] {
  const { night, rosters, busy, find, result, found, picked, age } = props;
  const pickedPinned =
    picked?.raidId && rosters.slots[picked.raidId]?.some((s) => s?.id === picked.id && s.pinned);
  const locked = night.status === 'locked';
  const finished = night.status === 'finished';
  const theirs = (label: string) => (
    <button key="theirs" type="button" aria-expanded={props.theirsOpen} onClick={props.onTheirs}>
      {label}
    </button>
  );

  switch (line) {
    case 'failed':
      return [
        props.error,
        <button key="close" type="button" onClick={props.onCloseError}>
          Close
        </button>,
      ];
    case 'conflict':
      return [
        'Another officer saved different rosters. You are looking at yours.',
        <Fragment key="choose">
          <button type="button" onClick={props.onUseTheirs}>
            Use theirs
          </button>
          <button
            type="button"
            className="danger"
            disabled={busy !== ''}
            onClick={props.onReplaceTheirs}
          >
            Replace theirs
          </button>
        </Fragment>,
      ];
    case 'picked':
      return [
        <>
          <strong>{props.pickedName}</strong>:{' '}
          {locked
            ? 'Rosters are locked.'
            : props.hasMouse
              ? 'Drag them to move them.'
              : 'Choose a spot to move them to.'}
          {!locked && pickedPinned && ' Pinned, so Split again leaves them here.'}
        </>,
        <Fragment key="person">
          {locked && (
            <button type="button" className="main" disabled={busy !== ''} onClick={props.onUnlock}>
              Unlock
            </button>
          )}
          {props.editable && picked?.raidId && (
            <button
              type="button"
              onClick={() => picked.raidId && props.onTakeOut(picked.id, picked.raidId)}
            >
              Take out
            </button>
          )}
          <button type="button" aria-expanded={props.detailsOpen} onClick={props.onDetails}>
            Details
          </button>
          <button type="button" className="quiet" onClick={props.onCancelPick}>
            Cancel
          </button>
        </Fragment>,
      ];
    case 'unsaved':
      return [
        'Only you can see these changes.',
        <Fragment key="save">
          <button type="button" className="quiet" onClick={props.onDiscard}>
            Discard
          </button>
          <button type="button" className="main" disabled={busy !== ''} onClick={props.onSave}>
            {busy === 'save' ? 'Saving…' : 'Save rosters'}
          </button>
        </Fragment>,
      ];
    case 'search':
      return found
        ? [
            <>
              <strong>{found.name}</strong>: {whereIs(found, night, rosters)}.
              {props.others > 0 && ` ${plural(props.others, 'other')} fit.`}
            </>,
            theirs('See more'),
          ]
        : result?.rows.length
          ? [
              // On a phone, the rosters can cover what was found.
              `${plural(result.rows.length, 'reserved item fits', 'reserved items fit')} “${find.trim()}”.`,
              <button key="items" type="button" onClick={props.onShowReserves}>
                Show
              </button>,
            ]
          : [`Nobody and nothing here fits “${find.trim()}”.`, null];
    case 'you':
      return found
        ? [
            <>
              <strong>{found.name}</strong>: {whereIs(found, night, rosters)}.{' '}
              <span className="wide-only">{age}</span>
            </>,
            theirs('Your raid'),
          ]
        : [
            <>
              {props.youName} {finished ? 'was not signed up' : 'has not signed up'} for this night.{' '}
              {!finished && night.eventId && (
                <a href={signupLink(night.eventId)} target="_blank" rel="noreferrer">
                  Sign up
                </a>
              )}
            </>,
            <button key="forget" type="button" onClick={props.onForget}>
              Not you?
            </button>,
          ];
    case 'notice':
      return [
        props.notice && (
          <NoticeText notice={props.notice} busy={busy !== ''} onRetry={props.onRetry} />
        ),
        null,
      ];
    case 'quiet':
      return [age, null];
  }
}
