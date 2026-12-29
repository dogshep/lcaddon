import { useEffect, useRef, useState } from 'react';

export interface MenuItem {
  label: string;
  /** Opens a page. Anything else is done by onSelect. */
  href?: string;
  /** The page is on another site, so it gets its own tab. */
  external?: boolean;
  /** The page that is open now. */
  current?: boolean;
  disabled?: boolean;
  /** Leaves the menu open, for an item that answers by changing its own words. */
  stay?: boolean;
  /** Looks like something that can't be undone. */
  danger?: boolean;
  onSelect?: () => void;
}

export interface MenuGroup {
  /** Null for a group of one, whose item says it all. */
  title: string | null;
  items: MenuItem[];
}

/** A button that opens a list over the page, such as what officers need less often. */
export function MoreMenu({ groups, label = 'More' }: { groups: MenuGroup[]; label?: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div className="more" ref={box}>
      <button ref={button} type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        {label} <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="more-list">
          {groups.map(({ title, items }) => (
            <section key={title ?? ''} className="more-group" aria-label={title ?? undefined}>
              {title && <h2 className="more-title">{title}</h2>}
              <ul>
                {items.map((item) => (
                  <li key={item.label}>
                    {item.href ? (
                      <a
                        className="more-item"
                        href={item.href}
                        aria-current={item.current ? 'page' : undefined}
                        {...(item.external ? { target: '_blank', rel: 'noreferrer' } : {})}
                      >
                        {item.label}
                      </a>
                    ) : (
                      <button
                        type="button"
                        className={item.danger ? 'more-item risky' : 'more-item'}
                        disabled={item.disabled}
                        onClick={() => {
                          if (!item.stay) {
                            setOpen(false);
                            button.current?.focus();
                          }
                          item.onSelect?.();
                        }}
                      >
                        {item.label}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
