import {
  type LootRuleOptions,
  MS_OS_LINE,
  type NightView,
  nightLabel,
  RAID_TYPES,
} from '@raid/shared';
import { useEffect, useState } from 'react';
import { api, messageOf } from '../api.ts';
import type { Send } from './Tools.tsx';

/** Switches a whole night between soft reserves and MS > OS, after saying what will change. */
export function SwitchLoot(props: {
  view: NightView;
  toMsOs: boolean;
  send: Send;
  onClose: () => void;
}) {
  const { view, toMsOs, send, onClose } = props;
  const { night } = view;
  const [options, setOptions] = useState<LootRuleOptions | null>(null);
  const [error, setError] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const [reserveLimit, setReserveLimit] = useState(2);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<LootRuleOptions>('GET', `nights/${night.id}/loot-rule`).then(setOptions, (problem) =>
      setError(messageOf(problem)),
    );
  }, [night.id]);

  const hasOld = night.raids.some((r) => r.sheetAside);
  const types = RAID_TYPES.filter((t) => night.raids.some((r) => r.typeId === t.id));
  const sheet = picked ?? (options?.canMakeSheet ? 'new' : 'links');
  const title = toMsOs ? 'Switch to MS > OS' : 'Switch to soft reserves';
  const line = toMsOs ? `“${MS_OS_LINE}”` : '“Reserve your loot” and the softres.it link';
  const posted = view.officer?.discordPost.sent;

  async function submit() {
    setBusy(true);
    const worked = await send('PUT', `nights/${night.id}/loot-rule`, {
      version: view.nightVersion,
      rule: toMsOs ? 'ms-os' : 'reserves',
      ...(!toMsOs &&
        !hasOld && {
          sheet:
            sheet === 'new'
              ? { kind: 'new', reserveLimit, discordLogin: false }
              : sheet === 'links'
                ? { kind: 'links', links }
                : { kind: 'night', nightId: sheet },
        }),
    });
    setBusy(false);
    if (worked) onClose();
  }

  return (
    <section className="panel stack" aria-label={title}>
      <div className="top">
        <h2>{title}</h2>
        <button type="button" className="quiet" onClick={onClose}>
          Close
        </button>
      </div>
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {!options && !error && <p className="muted">Reading the signup…</p>}
      {options && (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          {!toMsOs && !hasOld && (
            <>
              <label>
                softres.it sheet
                <select value={sheet} onChange={(e) => setPicked(e.target.value)}>
                  {options.canMakeSheet && <option value="new">Make a new sheet</option>}
                  {options.nights.map((n) => (
                    <option key={n.id} value={n.id}>
                      Same as {nightLabel(n)}
                    </option>
                  ))}
                  <option value="links">Paste a link</option>
                </select>
              </label>
              {sheet === 'new' && (
                <label>
                  Reserves per character
                  <input
                    type="number"
                    required
                    min={1}
                    max={10}
                    value={reserveLimit || ''}
                    onChange={(e) => setReserveLimit(Number(e.target.value))}
                  />
                </label>
              )}
              {sheet === 'links' &&
                types.map((t) => (
                  <label key={t.id}>
                    softres.it link{types.length > 1 && ` for ${t.name}`}
                    <input
                      required={types.length === 1}
                      value={links[t.id] ?? ''}
                      placeholder="https://softres.it/raid/…"
                      onChange={(e) => setLinks({ ...links, [t.id]: e.target.value })}
                    />
                  </label>
                ))}
            </>
          )}

          {options.signup === 'planner' && <p>The signup in Discord will say {line}.</p>}
          {options.signup === 'unread' && (
            <p>
              The signup in Discord can’t be read right now. If it can’t be changed, this page will
              say so and you can try again.
            </p>
          )}
          {options.signup === 'other' && (
            <p>
              The planner didn’t post this signup, so change its text in Discord yourself. It should
              say {line}.
            </p>
          )}
          {posted && <p>The roster post in Discord is updated too.</p>}
          {toMsOs ? (
            view.sheets.length > 0 && (
              <p>The softres.it sheet and its reserves are kept, in case you switch back.</p>
            )
          ) : (
            <p>
              {hasOld
                ? 'The night uses its old softres.it sheet again, with the reserves on it.'
                : 'The page starts reading reserves from this sheet.'}
            </p>
          )}
          <p>
            Nobody is pinged, so tell people in the thread. Loot masters should select{' '}
            <strong>Copy for addon</strong> again
            {toMsOs && ', or clear the reserves in Gargul'}.
          </p>

          <button type="submit" className="main start" disabled={busy}>
            {busy ? 'Switching…' : title}
          </button>
        </form>
      )}
    </section>
  );
}
