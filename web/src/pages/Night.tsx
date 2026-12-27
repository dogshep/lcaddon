import {
  canRaid,
  characterKey,
  fitRosters,
  matchPeople,
  type NightView,
  type Person,
  placedIds,
  placePerson,
  type Raid,
  type Rosters,
  savedRaid,
  saveState,
  sitOut,
  togglePin,
} from '@raid/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, api, messageOf, officerKey } from '../api.ts';
import { ago, raidDate, raidTime } from '../format.ts';
import { PostRosters } from '../parts/PostRosters.tsx';
import { drag, drop, PersonLine, type Picked, RaidCard, refuseDrag } from '../parts/RaidCard.tsx';
import { Signups } from '../parts/Signups.tsx';
import { FinishNight, type Send, SpecSelect, specOf, Tools } from '../parts/Tools.tsx';

const REFRESH_MS = 2 * 60_000;

/** Rosters being changed, and the saved version they started from. */
interface Draft {
  rosters: Rosters;
  base: string | null;
}

function NoteForm(props: {
  name: string;
  note: string;
  busy: boolean;
  onSave: (text: string) => void;
}) {
  // Until an officer types here, a note that changes in the Google Sheet shows up.
  const [typed, setTyped] = useState<string | null>(null);
  const text = typed ?? props.note;
  return (
    <form
      className="row note-form"
      onSubmit={(e) => {
        e.preventDefault();
        props.onSave(text);
        setTyped(null);
      }}
    >
      <input
        aria-label={`Note about ${props.name}`}
        placeholder="Note for officers"
        maxLength={500}
        value={text}
        onChange={(e) => setTyped(e.target.value)}
      />
      <button type="submit" disabled={props.busy || text === props.note}>
        Save note
      </button>
    </form>
  );
}

export function NightPage({ id }: { id: string }) {
  const [view, setView] = useState<NightView | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [conflict, setConflict] = useState(false);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [find, setFind] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [finishing, setFinishing] = useState(false);
  const [posting, setPosting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(Date.now);

  const load = useCallback(
    async (fresh: boolean) => {
      const next = await api<NightView>(
        fresh ? 'POST' : 'GET',
        `nights/${id}${fresh ? '/refresh' : ''}`,
      );
      setView(next);
      setNow(Date.now());
      return next;
    },
    [id],
  );

  useEffect(() => {
    load(false)
      .then((first) => {
        document.title = first.night.title;
        const read = first.signupsRefreshedAt;
        if (!read || Date.now() - new Date(read).getTime() > REFRESH_MS) return load(true);
      })
      .catch((problem) => setError(messageOf(problem)));
    const timer = setInterval(() => {
      // A quiet failure is fine here: the page already shows how old its data is.
      if (!document.hidden) load(true).catch(() => setNow(Date.now()));
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  useEffect(() => {
    if (!draft) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [draft]);

  useEffect(() => {
    const cancel = (e: KeyboardEvent) => e.key === 'Escape' && setPicked(null);
    addEventListener('keydown', cancel);
    return () => removeEventListener('keydown', cancel);
  }, []);

  const everyone = useMemo(() => {
    if (!view) return null;
    const all = [...view.signups, ...view.gone];
    const sheets = view.sheets.map((s) => ({
      id: s.id,
      result: matchPeople(all, s.reserves, view.matches),
    }));
    const plain = matchPeople(all, [], {}).people;
    const index = (people: Person[]) => new Map(people.map((p) => [p.id, p]));
    const bySheet = new Map(sheets.map((s) => [s.id, index(s.result.people)]));
    const none = index(plain);
    return {
      sheets,
      forRaid: (raid: Raid) => bySheet.get(raid.sheetId ?? '') ?? none,
      // Outside a raid, show whichever sheet knows the person's character.
      list: plain.map(
        (p) =>
          sheets.map((s) => bySheet.get(s.id)?.get(p.id)).find((x) => x && x.reserves.length > 0) ??
          p,
      ),
    };
  }, [view]);

  if (!view || !everyone) {
    return (
      <main className="narrow">
        {error ? <p role="alert">{error}</p> : <p className="muted">Loading the raid night…</p>}
      </main>
    );
  }

  const { night } = view;
  const officer = view.officer !== null;
  const notes = view.officer?.notes ?? {};
  const discordPost = view.officer?.discordPost;
  const locked = night.status === 'locked';
  const finished = night.status === 'finished';
  const editable = officer && night.status === 'open';
  const rosters = fitRosters(draft?.rosters ?? view.rosters, night.raids);
  const placed = placedIds(rosters);
  const goneIds = new Set([
    ...view.gone.map((p) => p.id),
    ...view.signups.filter((p) => !canRaid(p)).map((p) => p.id),
  ]);
  const people = new Map(everyone.list.map((p) => [p.id, p]));
  const signups = everyone.list.filter((p) => view.signups.some((s) => s.id === p.id));
  const savedElsewhere = (person: Person, raid: Raid) =>
    saveState(view.saves, person, raid) === 'elsewhere'
      ? savedRaid(view.saves, person, raid)
      : null;
  const savedAnywhere = (person: Person) =>
    night.raids.map((r) => savedRaid(view.saves, person, r)).find((name) => name) ?? null;
  const out = signups.filter((p) => canRaid(p) && !placed.has(p.id));

  const wanted = find.trim().toLowerCase();
  const found = wanted
    ? ([...signups]
        .filter((p) => `${p.name}\n${p.character ?? ''}`.toLowerCase().includes(wanted))
        .sort((a, b) => Number(placed.has(b.id)) - Number(placed.has(a.id)))[0] ?? null)
    : null;
  const spots = found
    ? night.raids.flatMap((raid) => {
        const i = rosters.slots[raid.id]?.findIndex((s) => s?.id === found.id) ?? -1;
        return i < 0
          ? []
          : [`${raid.name}, group ${Math.floor(i / 5) + 1}, at ${raidTime(raid.startTime)}`];
      })
    : [];

  async function run<T>(name: string, work: () => Promise<T>): Promise<T | null> {
    setBusy(name);
    setError('');
    try {
      return await work();
    } catch (problem) {
      const outdated = problem instanceof ApiError && problem.status === 409;
      setError(outdated ? `${messageOf(problem)}. This page now shows it.` : messageOf(problem));
      if (outdated) await load(false).catch(() => {});
      return null;
    } finally {
      setBusy('');
    }
  }

  const edit = (next: Rosters) => {
    setDraft({ rosters: next, base: draft ? draft.base : (view.rostersVersion ?? null) });
    setPicked(null);
  };

  async function save(base: string | null): Promise<NightView | null> {
    if (!draft) return view;
    setBusy('save');
    setError('');
    try {
      const next = await api<NightView>('PUT', `nights/${id}/rosters`, {
        version: base,
        rosters: fitRosters(draft.rosters, night.raids),
      });
      setView(next);
      setDraft(null);
      setConflict(false);
      return next;
    } catch (problem) {
      if (problem instanceof ApiError && problem.status === 409) {
        setConflict(true);
        await load(false).catch(() => {});
      } else setError(messageOf(problem));
      return null;
    } finally {
      setBusy('');
    }
  }

  async function setStatus(status: 'open' | 'locked') {
    const saved = await save(draft?.base ?? null);
    if (!saved) return;
    const next = await run('lock', () =>
      api<NightView>('PATCH', `nights/${id}`, { version: saved.nightVersion, status }),
    );
    if (next) setView(next);
    // After unlocking, the person an officer wanted to move is still selected.
    if (status === 'locked') setPicked(null);
  }

  async function split() {
    const next = await run('split', () => api<Rosters>('POST', `nights/${id}/split`, { rosters }));
    if (next) edit(next);
  }

  const send: Send = async (method, path, body) => {
    let worked = false;
    await run('send', async () => {
      await api(method, path, body);
      worked = true;
      if (method !== 'DELETE') await load(false);
    });
    return worked;
  };

  const place = (person: Picked, raid: Raid, index: number) =>
    edit(placePerson(rosters, night.raids, person.id, raid.id, index));

  const pickedPerson = picked ? people.get(picked.id) : undefined;
  const pickedPinned =
    picked &&
    (picked.raidId === null
      ? rosters.benched.includes(picked.id)
      : rosters.slots[picked.raidId]?.some((s) => s?.id === picked.id && s.pinned));
  const hasRosters = placed.size > 0;
  const flagNames = (kind: string) =>
    view.flags
      .filter((f) => f.kind === kind)
      .map((f) => f.name)
      .join(', ');
  const siteProblems = [
    view.signupsError && `Raid-Helper: ${view.signupsError}.`,
    ...view.sheets.map((s) => s.error && `softres.it: ${s.error}.`),
  ].filter(Boolean);

  return (
    <main className={picked ? 'with-bar' : undefined}>
      <header className="top">
        <div>
          <h1>{night.title}</h1>
          <p>
            {raidDate(night.startTime)}, {raidTime(night.startTime)}.{' '}
            {finished
              ? 'This night is finished.'
              : locked
                ? 'Rosters are final.'
                : hasRosters
                  ? 'Rosters are a draft and may change.'
                  : 'Rosters are not out yet.'}
          </p>
          <p className="muted">
            {view.signupsRefreshedAt
              ? `Signups read ${ago(view.signupsRefreshedAt, now)}.`
              : 'Signups have not been read yet.'}{' '}
            <button
              type="button"
              className="link"
              disabled={busy !== ''}
              onClick={() => run('refresh', () => load(true))}
            >
              {busy === 'refresh' ? 'Reading…' : 'Refresh'}
            </button>
          </p>
        </div>
        {officer && (
          <div className="row">
            {editable && (
              <button
                type="button"
                className={hasRosters ? undefined : 'main'}
                disabled={busy !== '' || signups.length === 0}
                onClick={split}
              >
                {busy === 'split' ? 'Splitting…' : hasRosters ? 'Split again' : 'Split into raids'}
              </button>
            )}
            {locked && (
              <>
                <button type="button" disabled={busy !== ''} onClick={() => setStatus('open')}>
                  Unlock rosters
                </button>
                <button type="button" onClick={() => setFinishing(true)}>
                  Finish night
                </button>
              </>
            )}
            {finished && (
              <button type="button" disabled={busy !== ''} onClick={() => setStatus('locked')}>
                Reopen night
              </button>
            )}
            {editable && hasRosters && (
              <button
                type="button"
                className={draft ? undefined : 'main'}
                disabled={busy !== ''}
                onClick={() => setStatus('locked')}
              >
                {draft ? 'Save and lock' : 'Lock rosters'}
              </button>
            )}
            {!finished && placedIds(view.rosters).size > 0 && (
              // Unsaved changes would not be in the post.
              <button
                type="button"
                className={locked && !discordPost?.sent ? 'main' : undefined}
                disabled={busy !== '' || draft !== null}
                onClick={() => setPosting(true)}
              >
                {discordPost?.sent ? 'Update rosters in Discord' : 'Post rosters to Discord'}
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(`${location.origin}/night/${id}`);
                setCopied(true);
              }}
            >
              {copied ? 'Link copied' : 'Copy link for raiders'}
            </button>
            {view.officer?.google && (
              <a href={view.officer.google.link} target="_blank" rel="noreferrer">
                Open Google Sheet
              </a>
            )}
            <a href={`/activity?night=${id}`}>Activity</a>
            <a href="/">All raid nights</a>
          </div>
        )}
      </header>

      {!finished && (night.eventId || view.sheets.length > 0) && (
        <p className="links">
          {night.eventId && (
            <a href={`https://raid-helper.xyz/event/${night.eventId}`}>Signup on Raid-Helper</a>
          )}
          {view.sheets.map((sheet) => (
            <a key={sheet.id} href={`https://softres.it/raid/${sheet.id}`}>
              Reserve loot on softres.it
              {view.sheets.length > 1 &&
                ` (${night.raids
                  .filter((r) => r.sheetId === sheet.id)
                  .map((r) => r.name)
                  .join(', ')})`}
            </a>
          ))}
        </p>
      )}
      {officer && night.sheetMissing && (
        <p className="problem" role="alert">
          The signup was posted, but its softres.it sheet was not made. Make one on softres.it, then
          add its link to each raid under Officer tools.
        </p>
      )}
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      {!officer && officerKey() && (
        <p className="problem" role="alert">
          Your officer link no longer works. Ask another officer for your own link.
        </p>
      )}
      {siteProblems.length > 0 && (
        <p className="problem" role="status">
          {siteProblems.join(' ')} The page shows the last data it could read.
        </p>
      )}
      {view.flags.length > 0 && (
        <div className="problem" role="status">
          <strong>Changed since the rosters were locked</strong>
          <ul>
            {flagNames('cancelled') && <li>No longer coming: {flagNames('cancelled')}</li>}
            {flagNames('new') && <li>New signups: {flagNames('new')}</li>}
            {flagNames('changed') && <li>Changed class or spec: {flagNames('changed')}</li>}
          </ul>
        </div>
      )}
      {view.officer?.google?.error && (
        <p className="problem" role="status">
          This night is not up to date in the Google Sheet. {view.officer.google.error}.{' '}
          <button
            type="button"
            className="link"
            disabled={busy !== ''}
            onClick={() => send('POST', `nights/${id}/google-sheet`, {})}
          >
            Try again
          </button>
        </p>
      )}
      {view.officer?.unfinished.map((n) => (
        <p key={n.id} className="problem" role="status">
          <a href={`/night/${n.id}`}>
            {n.title}, {raidDate(n.startTime)}
          </a>{' '}
          is not finished. Finish it first, so everyone stays in the raid they started this week.
        </p>
      ))}
      {discordPost?.sent && !finished && (
        <p className={discordPost.sent.changed ? 'problem' : 'muted'} role="status">
          {discordPost.sent.changed
            ? 'The rosters changed since they were posted in Discord.'
            : `Rosters posted in Discord ${ago(discordPost.sent.at, now)}.`}{' '}
          <a href={discordPost.sent.link} target="_blank" rel="noreferrer">
            Open the post
          </a>
        </p>
      )}
      {posting && !draft && !finished && (
        <PostRosters view={view} send={send} onClose={() => setPosting(false)} />
      )}
      {finishing && locked && (
        <FinishNight view={view} send={send} onClose={() => setFinishing(false)} />
      )}
      {draft && (
        <div className="unsaved" role="status">
          {conflict ? (
            <>
              <p>
                Another officer saved different rosters while you were editing. You are looking at
                yours.
              </p>
              <button
                type="button"
                onClick={() => {
                  setDraft(null);
                  setConflict(false);
                }}
              >
                Use theirs
              </button>
              <button
                type="button"
                className="danger"
                disabled={busy !== ''}
                onClick={() => save(view.rostersVersion)}
              >
                Replace theirs with mine
              </button>
            </>
          ) : (
            <>
              <p>Only you can see these changes until you save them.</p>
              <button
                type="button"
                className="main"
                disabled={busy !== ''}
                onClick={() => save(draft.base)}
              >
                {busy === 'save' ? 'Saving…' : 'Save rosters'}
              </button>
              <button type="button" className="quiet" onClick={() => setDraft(null)}>
                Discard
              </button>
            </>
          )}
        </div>
      )}

      {hasRosters && (
        <div className="find">
          <label>
            Find your raid
            <input
              type="search"
              value={find}
              placeholder="Type your name"
              onChange={(e) => setFind(e.target.value)}
            />
          </label>
          <p role="status">
            {wanted &&
              (found
                ? `${found.name}: ${spots.join('; ') || 'not in a raid'}`
                : `Nobody called “${find.trim()}” has signed up.`)}
          </p>
        </div>
      )}

      {(hasRosters || editable) && (
        <>
          <div className="raids">
            {night.raids.map((raid) => (
              <RaidCard
                key={raid.id}
                raid={raid}
                slots={rosters.slots[raid.id] ?? []}
                people={everyone.forRaid(raid)}
                gone={goneIds}
                importantItems={view.importantItems}
                savedElsewhere={(p) => savedElsewhere(p, raid)}
                notes={notes}
                editable={editable}
                onLocked={officer && locked ? setPicked : undefined}
                picked={picked}
                found={found?.id ?? null}
                onSpot={(index, person) => {
                  if (picked && picked.id !== person) place(picked, raid, index);
                  else if (picked) setPicked(null);
                  else if (person) setPicked({ id: person, raidId: raid.id });
                }}
                onDropPerson={(p, index) => place(p, raid, index)}
              />
            ))}
          </div>
          {(out.length > 0 || editable) && (
            <section
              className="panel"
              aria-label="Not in a raid"
              {...(editable ? drop((p) => edit(sitOut(rosters, p.id, p.raidId))) : {})}
            >
              <h2>Not in a raid</h2>
              {out.length === 0 && <p className="muted">Everyone who signed up has a spot.</p>}
              <ul className="out">
                {out.map((p) => {
                  const line = (
                    <>
                      <PersonLine person={p} saved={savedAnywhere(p)} note={notes[p.id]} />
                      {editable && rosters.benched.includes(p.id) && (
                        <span className="tag">Sitting out</span>
                      )}
                    </>
                  );
                  const mark = `${p.id === found?.id ? ' found' : ''}${
                    picked?.id === p.id ? ' picked' : ''
                  }`;
                  return (
                    <li key={p.id}>
                      {editable ? (
                        <button
                          type="button"
                          className={`slot${mark}`}
                          onClick={() =>
                            setPicked(picked?.id === p.id ? null : { id: p.id, raidId: null })
                          }
                          {...drag({ id: p.id, raidId: null })}
                        >
                          {line}
                        </button>
                      ) : officer && locked ? (
                        <button
                          type="button"
                          className={`slot${mark}`}
                          onClick={() => setPicked({ id: p.id, raidId: null })}
                          {...refuseDrag(() => setPicked({ id: p.id, raidId: null }))}
                        >
                          {line}
                        </button>
                      ) : (
                        <div className={`slot${mark}`}>{line}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}

      <Signups
        signups={signups}
        sheets={everyone.sheets}
        found={found?.id ?? null}
        notes={notes}
        onPick={
          officer && !finished
            ? (person) => {
                const raid = night.raids.find((r) =>
                  rosters.slots[r.id]?.some((s) => s?.id === person),
                );
                setPicked({ id: person, raidId: raid?.id ?? null });
              }
            : undefined
        }
        onMatch={
          officer
            ? (person, character) =>
                send('PUT', 'matches', { person, character: characterKey(character) })
            : undefined
        }
      />

      {officer && <Tools view={view} send={send} />}

      {officer && !finished && picked && pickedPerson && (
        <div className="bar" role="toolbar" aria-label={`Change ${pickedPerson.name}`}>
          <p>
            <strong>{pickedPerson.name}</strong>
            {editable && <span className="muted"> Choose a spot to move them to.</span>}
            {locked && (
              <span className="muted"> Rosters are locked. Unlock them to move people.</span>
            )}
          </p>
          {locked && (
            <button
              type="button"
              className="main"
              disabled={busy !== ''}
              onClick={() => setStatus('open')}
            >
              Unlock rosters
            </button>
          )}
          <NoteForm
            key={picked.id}
            name={pickedPerson.name}
            note={notes[picked.id] ?? ''}
            busy={busy !== ''}
            onSave={(text) => send('PUT', `nights/${id}/notes/${picked.id}`, { text })}
          />
          <div className="row">
            {editable && picked.raidId !== null && (
              <>
                <button
                  type="button"
                  onClick={() => edit(togglePin(rosters, picked.id, picked.raidId))}
                >
                  {pickedPinned ? 'Unpin' : 'Pin to this raid'}
                </button>
                <button
                  type="button"
                  onClick={() => edit(sitOut(rosters, picked.id, picked.raidId))}
                >
                  Take out
                </button>
              </>
            )}
            {editable && picked.raidId === null && canRaid(pickedPerson) && (
              <button type="button" onClick={() => edit(togglePin(rosters, picked.id, null))}>
                {pickedPinned ? 'Include in splits' : 'Sit out tonight'}
              </button>
            )}
            <SpecSelect
              label={`Class and spec for ${pickedPerson.name}`}
              value={pickedPerson.className ? `${pickedPerson.className}/${pickedPerson.spec}` : ''}
              onChange={(v) => send('PATCH', `nights/${id}/signups/${picked.id}`, specOf(v))}
            />
            {!pickedPerson.altOf && (
              <button
                type="button"
                onClick={() =>
                  send('PATCH', `nights/${id}/signups/${picked.id}`, { alt: !pickedPerson.alt })
                }
              >
                {pickedPerson.alt ? 'Mark as main' : 'Mark as alt'}
              </button>
            )}
            {view.matches[picked.id] && (
              <button
                type="button"
                onClick={() => send('PUT', 'matches', { person: picked.id, character: null })}
              >
                Undo name match
              </button>
            )}
            {pickedPerson.manual && !placed.has(picked.id) && (
              <button
                type="button"
                onClick={async () => {
                  const path = `nights/${id}/signups/${picked.id}`;
                  if (await send('PATCH', path, { remove: true })) setPicked(null);
                }}
              >
                Remove signup
              </button>
            )}
            <button type="button" className="quiet" onClick={() => setPicked(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
