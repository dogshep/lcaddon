import { type Person, type Raid, type Rosters, raidNotes } from '@raid/shared';

/** What is wrong with a raid that isn't on screen, in a word or two. */
function missing(raid: Raid, members: Person[]): string | null {
  if (members.length === 0) return null;
  const notes = raidNotes(raid, members);
  const roles =
    notes.tanksShort + notes.tanksOver + notes.healersShort + notes.healersOver + notes.unknownRole;
  return roles > 0 ? 'Check roles' : notes.missingBuffs.length > 0 ? 'Missing buffs' : null;
}

/** Chooses the raid that shows on a phone. Wider screens show every raid and hide this. */
export function RaidPicker(props: {
  raids: Raid[];
  rosters: Rosters;
  people: Map<string, Person>;
  shown: string | undefined;
  /** Say what is missing. Only officers can do something about it. */
  warn: boolean;
  onShow: (raidId: string) => void;
}) {
  return (
    <fieldset className="raid-picker" aria-label="Raid to show">
      {props.raids.map((raid) => {
        const members = (props.rosters.slots[raid.id] ?? []).flatMap((s) => {
          const person = s && props.people.get(s.id);
          return person ? [person] : [];
        });
        const alert = props.warn && missing(raid, members);
        return (
          <button
            key={raid.id}
            type="button"
            className="list-tab"
            aria-pressed={raid.id === props.shown}
            onClick={() => props.onShow(raid.id)}
          >
            {raid.name}
            {alert && <span className="tag"> {alert}</span>}
          </button>
        );
      })}
    </fieldset>
  );
}
