import { useEffect, useRef, useState } from 'react';

export interface MenuItem {
  label: string;
  /** Opens a page. Anything else is done by onSelect. */
  href?: string;
  /** The page is on another site, so it gets its own tab. */
  external?: boolean;
  disabled?: boolean;
  /** Leaves the menu open, for an item that answers by changing its own words. */
  stay?: boolean;
  onSelect?: () => void;
}

/** What officers need less often, in groups. */
export function MoreMenu({ groups }: { groups: { title: string; items: MenuItem[] }[] }) {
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
        More <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="more-list">
          {groups.map(({ title, items }) => (
            <section key={title} aria-label={title}>
              <h2 className="more-title">{title}</h2>
              <ul>
                {items.map((item) => (
                  <li key={item.label}>
                    {item.href ? (
                      <a
                        className="more-item"
                        href={item.href}
                        {...(item.external ? { target: '_blank', rel: 'noreferrer' } : {})}
                      >
                        {item.label}
                      </a>
                    ) : (
                      <button
                        type="button"
                        className="more-item"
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
