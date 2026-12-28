import {
  type CharacterNames,
  type Person,
  personArmory,
  pugNeeds,
  type Raid,
  type RaidMove,
  type RaidNotes,
  raidNotes,
  type SignedUpAs,
  type Slots,
} from '@raid/shared';
import type { DragEvent, ReactNode } from 'react';
import { raidTime } from '../format.ts';
import { ArmoryIcon, ArmoryLink } from './ArmoryLink.tsx';

export interface Picked {
  id: string;
  /** The raid the person was picked from, or null when they are not in one. */
  raidId: string | null;
}

export const drag = (picked: Picked) => ({
  draggable: true,
  onDragStart: (e: DragEvent) => {
    e.dataTransfer.setData('text/plain', JSON.stringify(picked));
    e.dataTransfer.effectAllowed = 'move';
  },
});

/** While the rosters are locked, trying to drag a person selects them, which explains why. */
export const refuseDrag = (onTry: () => void) => ({
  draggable: true,
  onDragStart: (e: DragEvent) => {
    e.preventDefault();
    onTry();
  },
});

export const drop = (onDrop: (picked: Picked) => void) => ({
  onDragOver: (e: DragEvent) => e.preventDefault(),
  onDrop: (e: DragEvent) => {
    e.preventDefault();
    try {
      const picked = JSON.parse(e.dataTransfer.getData('text/plain'));
      if (typeof picked?.id === 'string') onDrop(picked);
    } catch {
      // Something other than a person was dropped here.
    }
  },
});

const STATUS_WORDS = {
  going: '',
  late: 'Late',
  tentative: 'Maybe',
  bench: 'Bench',
  absent: 'Not coming',
};

export function PersonLine(props: {
  person: Person;
  gone?: boolean;
  saved?: string | null;
  note?: string;
  /** Set when an officer changed what they play tonight. */
  was?: SignedUpAs;
  /** Makes the name a link. Left out inside a button, where a link can't be. */
  armory?: string;
}) {
  const { person, gone, saved, note, was, armory } = props;
  const other =
    person.character && person.character.toLowerCase() !== person.name.toLowerCase()
      ? person.character
      : null;
  const nameClass = `name ${person.className?.toLowerCase() ?? 'unknown'}`;
  const status = gone ? 'Not coming' : STATUS_WORDS[person.status];
  return (
    <>
      {armory ? (
        <ArmoryLink className={nameClass} href={armory}>
          {person.name}
        </ArmoryLink>
      ) : (
        <span className={nameClass}>{person.name}</span>
      )}
      <span className="muted">
        {person.className ? `${person.spec} ${person.className}` : (person.spec ?? 'Class unknown')}
        {other && `, reserved as ${other}`}
      </span>
      {was && (
        <span className="tag">
          Signed up as {was.spec ?? 'an unknown spec'}
          {was.className !== person.className && ` ${was.className ?? ''}`}
        </span>
      )}
      {person.alt && <span className="tag">Alt</span>}
      {saved && <span className="tag bad">Saved to {saved}</span>}
      {status && <span className={status === 'Not coming' ? 'tag bad' : 'tag'}>{status}</span>}
      {note && <span className="note">{note}</span>}
    </>
  );
}

function Needs({ raid, notes }: { raid: Raid; notes: RaidNotes }) {
  const { tanks, healers } = raid.targets;
  const amount = (min: number, max: number | null) =>
    max === null ? `at least ${min}` : min === max ? `${min}` : `${min} to ${max}`;
  const line = (
    label: string,
    have: number,
    off: boolean,
    range: { min: number; max: number | null },
  ) => (
    <li className={off ? 'warn' : undefined}>
      {label}: {have}
      {off && `, needs ${amount(range.min, range.max)}`}
    </li>
  );
  const damage = notes.counts.melee + notes.counts.ranged;
  return (
    <ul className="notes">
      {line('Tanks', notes.counts.tank, notes.tanksShort + notes.tanksOver > 0, tanks)}
      {line('Healers', notes.counts.healer, notes.healersShort + notes.healersOver > 0, healers)}
      <li>
        Damage: {damage} ({notes.counts.melee} melee, {notes.counts.ranged} ranged)
      </li>
      {notes.unknownRole > 0 && <li className="warn">Role unknown: {notes.unknownRole}</li>}
      {notes.missingBuffs.length > 0 && (
        <li className="warn">Missing buffs: {notes.missingBuffs.map((b) => b.name).join(', ')}</li>
      )}
      {notes.open > 0 && <li className="need">Open for pugs: {pugNeeds(notes).join(', ')}</li>}
    </ul>
  );
}

interface Props {
  raid: Raid;
  slots: Slots;
  people: Map<string, Person>;
  gone: Set<string>;
  importantItems: string[];
  /** The other raid a person is saved to this week, if there is one. */
  savedElsewhere: (person: Person) => string | null;
  /** Officers' notes, by person. */
  notes: Record<string, string>;
  /** What people signed up as whom an officer switched. Empty for raiders. */
  signedUpAs: Record<string, SignedUpAs>;
  /** In-game names officers entered, by person. */
  characters: CharacterNames;
  editable: boolean;
  /** Selects a person while the rosters are locked. Only officers have this. */
  onLocked?: (picked: Picked) => void;
  /** Who the last split moved, while that is on show. */
  changes?: RaidMove[];
  picked: Picked | null;
  found: string | null;
  onSpot: (index: number, id: string | null) => void;
  onDropPerson: (picked: Picked, index: number) => void;
  /** Who could fill missing roles, shown under the raid's numbers. */
  backups?: ReactNode;
  /** Shown at the end of the card. */
  children?: ReactNode;
}

export function RaidCard(props: Props) {
  const { raid, slots, people, gone, editable, onLocked, picked, found } = props;
  const members = slots.flatMap((s) => {
    const person = s && people.get(s.id);
    return person ? [person] : [];
  });
  const notes = raidNotes(raid, members, props.importantItems);
  // Someone who isn't coming isn't competing for loot, even while they still hold a spot.
  const { contested } = raidNotes(
    raid,
    members.filter((m) => !gone.has(m.id)),
    props.importantItems,
  );
  const empty = members.length === 0;
  const groups = Array.from({ length: Math.ceil(raid.size / 5) }, (_, g) => g);

  return (
    <section className="panel raid" aria-label={raid.name}>
      <header>
        <h2>{raid.name}</h2>
        <p className="muted">
          {raidTime(raid.startTime)}, {members.length} of {raid.size}
        </p>
      </header>
      {empty ? (
        <p className="muted">Nobody is in this raid yet.</p>
      ) : (
        <Needs raid={raid} notes={notes} />
      )}
      {props.backups}
      {(!empty || editable) && (
        <div className="groups">
          {groups.map((g) => (
            <div key={g}>
              <h3>Group {g + 1}</h3>
              <ul>
                {slots.slice(g * 5, g * 5 + 5).map((slot, n) => {
                  const index = g * 5 + n;
                  const person = slot ? people.get(slot.id) : undefined;
                  const move = person && props.changes?.find((m) => m.id === person.id);
                  const arrived = move?.joined.includes(raid.name) ? move : undefined;
                  const armory = person && personArmory(person, props.characters);
                  const selectable = editable || Boolean(onLocked);
                  const line = person ? (
                    <>
                      <PersonLine
                        person={person}
                        gone={gone.has(person.id)}
                        saved={props.savedElsewhere(person)}
                        note={props.notes[person.id]}
                        was={props.signedUpAs[person.id]}
                        armory={selectable ? undefined : armory}
                      />
                      {arrived && (
                        <span className="tag moved">
                          {arrived.left.length > 0 ? `From ${arrived.left.join(' and ')}` : 'New'}
                        </span>
                      )}
                      {editable && slot?.pinned && <span className="tag">Pinned</span>}
                    </>
                  ) : (
                    <span className="open">Open</span>
                  );
                  const isPicked = person && picked?.id === person.id && picked.raidId === raid.id;
                  const classes = `slot${isPicked ? ' picked' : ''}${
                    person && person.id === found ? ' found' : ''
                  }${arrived ? ' arrived' : ''}`;
                  return (
                    <li key={index} className="person-row">
                      {editable ? (
                        <button
                          type="button"
                          className={classes}
                          aria-pressed={person ? Boolean(isPicked) : undefined}
                          aria-label={
                            person
                              ? undefined
                              : `Open spot ${n + 1} in group ${g + 1}, ${raid.name}`
                          }
                          onClick={() => props.onSpot(index, person?.id ?? null)}
                          {...(person ? drag({ id: person.id, raidId: raid.id }) : {})}
                          {...drop((p) => props.onDropPerson(p, index))}
                        >
                          {line}
                        </button>
                      ) : person && onLocked ? (
                        <button
                          type="button"
                          className={classes}
                          onClick={() => onLocked({ id: person.id, raidId: raid.id })}
                          {...refuseDrag(() => onLocked({ id: person.id, raidId: raid.id }))}
                        >
                          {line}
                        </button>
                      ) : (
                        <div className={classes}>{line}</div>
                      )}
                      {person && armory && selectable && (
                        <ArmoryIcon href={armory} name={person.name} />
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
      {contested.length > 0 && (
        <details open={contested.length <= 4}>
          <summary>Wanted by more than one person ({contested.length})</summary>
          <ul className="contested">
            {contested.map((c) => (
              <li key={c.itemId}>
                <strong className={c.important ? 'warn' : undefined}>{c.item}</strong>
                <span className="muted">
                  {c.people.map((id) => people.get(id)?.name).join(', ')}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
      {props.children}
    </section>
  );
}
