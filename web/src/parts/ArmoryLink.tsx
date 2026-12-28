import type { ReactNode } from 'react';

/** A name that opens the armory. The new tab leaves unsaved rosters on screen. */
export function ArmoryLink(props: { href: string; className?: string; children: ReactNode }) {
  return (
    <a className={props.className} href={props.href} target="_blank" rel="noreferrer">
      {props.children}
    </a>
  );
}

/** For rows where the name already selects the person. It goes beside the row's button. */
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
          d="M12 3l8 3v5c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10V6z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
      <span className="hidden">Armory of {name}</span>
    </a>
  );
}
