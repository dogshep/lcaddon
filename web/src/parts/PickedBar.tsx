import {
  type Backups,
  backupChoices,
  canRaid,
  type NightView,
  type Person,
  placedIds,
  type Rosters,
  type SignedUpAs,
  sitOut,
  togglePin,
} from '@raid/shared';
import { useState } from 'react';
import type { Picked } from './RaidCard.tsx';
import { type Send, SpecSelect, specOf } from './Tools.tsx';

function NoteForm(props: {
  name: string;
  note: string;
  busy: boolean;
  onSave: (text: string) => void;
}) {
  // Until an officer types here, a note that changes in the Google Sheet shows up.
  const [typed, setTyped] = useState<string | null>(null);
  const text = typed ?? props.note;
  return (
    <form
      className="row note-form"
      onSubmit={(e) => {
        e.preventDefault();
        props.onSave(text);
        setTyped(null);
      }}
    >
      <input
        aria-label={`Note about ${props.name}`}
        placeholder="Note for officers"
        maxLength={500}
        value={text}
        onChange={(e) => setTyped(e.target.value)}
      />
      <button type="submit" disabled={props.busy || text === props.note}>
        Save note
      </button>
    </form>
  );
}

/** The tank and healer specs a person can fill in with, remembered for every night. */
function CanPlay(props: {
  signedUp: SignedUpAs;
  saved: Backups[string];
  busy: boolean;
  onSave: (className: string, specs: string[]) => Promise<boolean>;
}) {
  const { signedUp, saved, busy, onSave } = props;
  // Shows a tick at once, while it is being saved.
  const [saving, setSaving] = useState<string[] | null>(null);
  const { className } = signedUp;
  const choices = backupChoices(signedUp);
  if (!className || choices.length === 0) return null;
  const can = saving ?? saved.filter((b) => b.className === className).map((b) => b.spec);
  async function save(specs: string[]) {
    setSaving(specs);
    await onSave(className ?? '', specs);
    setSaving(null);
  }
  return (
    <fieldset className="row can-play" disabled={busy}>
      <legend>Can also play</legend>
      {choices.map(({ spec, role }) => (
        <label key={spec} className="check">
          <input
            type="checkbox"
            checked={can.includes(spec)}
            onChange={(e) =>
              save(e.target.checked ? [...can, spec] : can.filter((x) => x !== spec))
            }
          />
          {spec} ({role})
        </label>
      ))}
    </fieldset>
  );
}

/** What an officer can do with the person they selected. */
export function PickedBar(props: {
  view: NightView;
  picked: Picked;
  person: Person;
  /** The rosters on screen, saved or not. */
  rosters: Rosters;
  busy: boolean;
  send: Send;
  onEdit: (rosters: Rosters) => void;
  onUnlock: () => void;
  onClose: () => void;
}) {
  const { view, picked, person, rosters, busy, send, onEdit, onUnlock, onClose } = props;
  const { night } = view;
  const editable = night.status === 'open';
  const locked = night.status === 'locked';
  const notes = view.officer?.notes ?? {};
  const was = view.officer?.signedUpAs[picked.id];
  const placed = placedIds(rosters);
  const pinned =
    picked.raidId === null
      ? rosters.benched.includes(picked.id)
      : rosters.slots[picked.raidId]?.some((s) => s?.id === picked.id && s.pinned);
  return (
    <div className="bar" role="toolbar" aria-label={`Change ${person.name}`}>
      <p>
        <strong>{person.name}</strong>
        {editable && <span className="muted"> Choose a spot to move them to.</span>}
        {locked && <span className="muted"> Rosters are locked. Unlock them to move people.</span>}
      </p>
      {locked && (
        <button type="button" className="main" disabled={busy} onClick={onUnlock}>
          Unlock rosters
        </button>
      )}
      <NoteForm
        key={picked.id}
        name={person.name}
        note={notes[picked.id] ?? ''}
        busy={busy}
        onSave={(text) => send('PUT', `nights/${night.id}/notes/${picked.id}`, { text })}
      />
      <CanPlay
        key={`can ${picked.id}`}
        signedUp={was ?? person}
        saved={view.officer?.backups[picked.id] ?? []}
        busy={busy}
        onSave={(className, specs) =>
          send('PUT', 'backups', { person: picked.id, className, specs })
        }
      />
      <div className="row">
        {editable && picked.raidId !== null && (
          <>
            <button
              type="button"
              onClick={() => onEdit(togglePin(rosters, picked.id, picked.raidId))}
            >
              {pinned ? 'Unpin' : 'Pin to this raid'}
            </button>
            <button type="button" onClick={() => onEdit(sitOut(rosters, picked.id, picked.raidId))}>
              Take out
            </button>
          </>
        )}
        {editable && picked.raidId === null && canRaid(person) && (
          <button type="button" onClick={() => onEdit(togglePin(rosters, picked.id, null))}>
            {pinned ? 'Include in splits' : 'Sit out tonight'}
          </button>
        )}
        <SpecSelect
          label={`Class and spec for ${person.name}`}
          value={person.className ? `${person.className}/${person.spec}` : ''}
          onChange={(v) => send('PATCH', `nights/${night.id}/signups/${picked.id}`, specOf(v))}
        />
        {was && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              send('PATCH', `nights/${night.id}/signups/${picked.id}`, { original: true })
            }
          >
            Back to {was.spec ?? 'their signup'}
          </button>
        )}
        {!person.altOf && (
          <button
            type="button"
            onClick={() =>
              send('PATCH', `nights/${night.id}/signups/${picked.id}`, { alt: !person.alt })
            }
          >
            {person.alt ? 'Mark as main' : 'Mark as alt'}
          </button>
        )}
        {view.matches[picked.id] && (
          <button
            type="button"
            onClick={() => send('PUT', 'matches', { person: picked.id, character: null })}
          >
            Undo name match
          </button>
        )}
        {person.manual && !placed.has(picked.id) && (
          <button
            type="button"
            onClick={async () => {
              const path = `nights/${night.id}/signups/${picked.id}`;
              if (await send('PATCH', path, { remove: true })) onClose();
            }}
          >
            Remove signup
          </button>
        )}
        <button type="button" className="quiet" onClick={onClose}>
          Cancel
        </button>
      </div>
    </div>
  );
}
