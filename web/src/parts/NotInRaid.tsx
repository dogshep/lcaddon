import { type NightView, type Person, personArmory } from '@raid/shared';
import { ArmoryIcon } from './ArmoryLink.tsx';
import { drag, drop, PersonLine, type Picked, refuseDrag } from './RaidCard.tsx';
import { RoleGroups } from './RoleGroups.tsx';

/** Everyone who can raid and has no spot. Officers pick people from here and drag them back. */
export function NotInRaid(props: {
  view: NightView;
  out: Person[];
  /** People an officer took out on purpose. */
  benched: string[];
  editable: boolean;
  picked: Picked | null;
  /** The person the search found. */
  found: string | null;
  /** The raid a person is already saved to, if any. */
  savedOn: (person: Person) => string | null;
  onPick: (picked: Picked | null) => void;
  /** Someone was dragged here from a raid. */
  onDrop: (picked: Picked) => void;
}) {
  const { view, out, benched, editable, picked, found, savedOn, onPick, onDrop } = props;
  const officer = view.officer !== null;
  const locked = view.night.status === 'locked';
  return (
    <section
      className={out.length === 0 ? 'panel out-none' : 'panel'}
      aria-label="Not in a raid"
      {...(editable ? drop(onDrop) : {})}
    >
      <h2>Not in a raid</h2>
      {out.length === 0 && <p className="muted">Everyone who signed up has a spot.</p>}
      {editable &&
        out.some((p) => savedOn(p) || view.officer?.otherNights[p.id]?.some((n) => n.placed)) && (
          <p className="muted">
            “Saved to” or “In … raid” means they already have that raid this week, so splitting
            leaves them out.
          </p>
        )}
      <RoleGroups people={out} list="out">
        {(p) => {
          const armory = personArmory(p, view.characters, view.seen);
          const selectable = editable || (officer && locked);
          const line = (
            <>
              <PersonLine
                person={p}
                short
                saved={savedOn(p)}
                others={view.officer?.otherNights[p.id]}
                note={view.officer?.notes[p.id]}
                was={view.officer?.signedUpAs[p.id]}
                armory={selectable ? undefined : armory}
              />
              {view.officer?.missedLastWeek.includes(p.id) && (
                <span className="tag">Missed last week</span>
              )}
              {editable && benched.includes(p.id) && <span className="tag">Sitting out</span>}
            </>
          );
          const mark = `${p.id === found ? ' found' : ''}${picked?.id === p.id ? ' picked' : ''}`;
          return (
            <li key={p.id} className="person-row">
              {editable ? (
                <button
                  type="button"
                  className={`slot${mark}`}
                  onClick={() => onPick(picked?.id === p.id ? null : { id: p.id, raidId: null })}
                  {...drag({ id: p.id, raidId: null })}
                >
                  {line}
                </button>
              ) : officer && locked ? (
                <button
                  type="button"
                  className={`slot${mark}`}
                  onClick={() => onPick({ id: p.id, raidId: null })}
                  {...refuseDrag(() => onPick({ id: p.id, raidId: null }))}
                >
                  {line}
                </button>
              ) : (
                <div className={`slot${mark}`}>{line}</div>
              )}
              {selectable && <ArmoryIcon href={armory} name={p.name} />}
            </li>
          );
        }}
      </RoleGroups>
    </section>
  );
}
