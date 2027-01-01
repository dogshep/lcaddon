import type { ReactNode } from 'react';

/** A name that opens the armory. The new tab leaves unsaved rosters on screen. */
export function ArmoryLink(props: { href: string; className?: string; children: ReactNode }) {
  return (
    <a className={props.className} href={props.href} target="_blank" rel="noreferrer">
      {props.children}
    </a>
  );
}

/**
 * For rows where the name already selects the person. It goes beside the row's button. The arrow
 * says it opens another site; a shield read as tanking or protecting.
 */
export function ArmoryIcon({ href, name }: { href: string; name: string }) {
  return (
    <a
      className="armory-icon"
      href={href}
      target="_blank"
      rel="noreferrer"
      title={`Armory of ${name}`}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <path
          d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="hidden">Armory of {name}</span>
    </a>
  );
}
