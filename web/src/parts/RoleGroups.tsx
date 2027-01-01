import type { Person, Role } from '@raid/shared';
import type { ReactNode } from 'react';

const ROLES: [Role | null, string][] = [
  ['tank', 'Tanks'],
  ['healer', 'Healers'],
  ['melee', 'Melee'],
  ['ranged', 'Ranged'],
  [null, 'Role unknown'],
];

/** People under their role, as a raid is built. Within a role they keep the order given. */
export function RoleGroups(props: {
  people: Person[];
  /** For each group's list. */
  list?: string;
  children: (person: Person) => ReactNode;
}) {
  const { people, list, children } = props;
  return (
    <div className="roles">
      {ROLES.map(([role, title]) => {
        const group = people.filter((p) => p.role === role);
        return group.length === 0 ? null : (
          <div key={title}>
            <h3>
              {title} <span className="muted">{group.length}</span>
            </h3>
            <ul className={list}>{group.map(children)}</ul>
          </div>
        );
      })}
    </div>
  );
}
