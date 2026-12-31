import { consumeItems, itemIcon, itemLink } from '@raid/shared';
import { Fragment } from 'react';

/** Consumes by name, each with its icon and a link to Wowhead. */
export function AnyOf({ names, between = ' or ' }: { names: string[]; between?: string }) {
  return names.map((name, i) => (
    <Fragment key={name}>
      {i > 0 && between}
      {consumeItems(name).map(({ name: one, item }, n) => (
        <Fragment key={one}>
          {n > 0 && ' or '}
          {item ? (
            <a className="consume" href={itemLink(item.id)} target="_blank" rel="noreferrer">
              <span className="start">
                <img src={itemIcon(item.icon)} alt="" width="18" height="18" loading="lazy" />
                {one.split(' ')[0]}
              </span>
              {one.slice(one.split(' ')[0]?.length)}
            </a>
          ) : (
            one
          )}
        </Fragment>
      ))}
    </Fragment>
  ));
}
