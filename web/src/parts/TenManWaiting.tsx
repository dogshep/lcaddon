import {
  type AnotherRaid,
  fits,
  type Role,
  type TenManPerson,
  type TenManView,
} from '@raid/shared';
import { plural, shortDay } from '../format.ts';

const word = (role: Role) => (role === 'tank' || role === 'healer' ? role : 'damage');

function People({ people }: { people: TenManPerson[] }) {
  return (
    <ul>
      {people.map((p) => (
        <li key={p.id}>
          <span className={`name ${p.className?.toLowerCase() ?? 'unknown'}`}>{p.name}</span>{' '}
          <span className="muted">
            {p.role && `${word(p.role)}, `}signed up {p.starts.map(shortDay).join(', ')}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** "1 tank and 3 damage" */
const spots = (short: AnotherRaid['short']) =>
  [
    short.tank > 0 && plural(short.tank, 'tank'),
    short.healer > 0 && plural(short.healer, 'healer'),
    short.damage > 0 && `${short.damage} damage`,
  ]
    .filter(Boolean)
    .join(' and ');

const dayList = (days: AnotherRaid[]) => days.map((a) => shortDay(a.start)).join(' or ');

function Evening({ raid }: { raid: AnotherRaid }) {
  const { tanks, healers, damage, switches, tentative, short } = raid;
  return (
    <li>
      {shortDay(raid.start)}: {fits(raid) ? 'yes.' : `no, ${spots(short)} short.`}{' '}
      <span className="muted">
        Coming with no spot: {plural(tanks, 'tank')}, {plural(healers, 'healer')}, {damage} damage.
        {switches.length > 0 &&
          ` ${fits(raid) ? 'Needs' : 'Counts'} ${switches.map((s) => `${s.name} to play ${s.role}`).join(', ')}.`}
        {tentative !== null && ` Yes with ${tentative} tentative.`}
      </span>
    </li>
  );
}

/** Whether the people left over could fill one more raid. */
function Another({ tenMan }: { tenMan: TenManView }) {
  const { another, unsaved } = tenMan;
  if (unsaved > 0) {
    return (
      <p className="muted">
        Save rosters for every 10-player night still to come, and this says whether another raid can
        be filled.
      </p>
    );
  }
  if (another.length === 0) return null;
  const yes = another.filter(fits);
  return (
    <div className={yes.length > 0 ? 'another yes' : 'another'}>
      <strong>
        {yes.length > 0 ? `Another 10-man: yes, on ${dayList(yes)}` : 'Another 10-man: not yet'}
      </strong>
      <ul>
        {another.map((a) => (
          <Evening key={a.start} raid={a} />
        ))}
      </ul>
    </div>
  );
}

/** Who signed up for a 10-player raid this week and has no spot, for officers. Closed at first. */
export function TenManWaiting({ tenMan }: { tenMan: TenManView }) {
  const { nights, withRosters, waiting, maybe, another, unsaved } = tenMan;
  const days = unsaved > 0 ? [] : another.filter(fits);
  const count = (role: string) => waiting.filter((p) => p.role && word(p.role) === role).length;
  const roles = [
    plural(count('tank'), 'tank'),
    plural(count('healer'), 'healer'),
    `${count('damage')} damage`,
  ];
  return (
    <details className="missing">
      <summary>
        {waiting.length > 0
          ? `No 10-player spot this week: ${waiting.length}`
          : 'Everyone signed up for a 10-player raid has a spot'}
        {/* What the +1 raid on the tab is about, without opening this. */}
        {days.length > 0 && <span className="good"> · another raid fits {dayList(days)}</span>}
      </summary>
      <div className="stack">
        <Another tenMan={tenMan} />
        <p className="muted">
          {waiting.length > 0 && `${roles.join(', ')}. `}Rosters saved for {withRosters} of{' '}
          {plural(nights, '10-player night')} this week.
        </p>
        {waiting.length > 0 && <People people={waiting} />}
        {maybe.length > 0 && (
          <>
            <h3>Only tentative or bench ({maybe.length})</h3>
            <People people={maybe} />
          </>
        )}
      </div>
    </details>
  );
}
