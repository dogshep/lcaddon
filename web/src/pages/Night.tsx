import {
  armoryLink,
  canRaid,
  characterKey,
  diffRosters,
  fitRosters,
  jobsOf,
  matchPeople,
  type NightView,
  type Person,
  personArmory,
  placedIds,
  placePerson,
  type Raid,
  type Rosters,
  reserveRows,
  type Sheet,
  savedRaid,
  saveState,
  sitOut,
  whoCouldSwitch,
} from '@raid/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError, api, messageOf } from '../api.ts';
import { raidTime } from '../format.ts';
import { ArmoryIcon } from '../parts/ArmoryLink.tsx';
import { BackupList } from '../parts/BackupList.tsx';
import { CopyRosters } from '../parts/CopyRosters.tsx';
import { JobsCard } from '../parts/JobsCard.tsx';
import { LastRosters } from '../parts/LastRosters.tsx';
import { Loot } from '../parts/Loot.tsx';
import { NightHeader } from '../parts/NightHeader.tsx';
import { NightNotices } from '../parts/NightNotices.tsx';
import { PickedBar } from '../parts/PickedBar.tsx';
import { PostRosters } from '../parts/PostRosters.tsx';
import { drag, drop, PersonLine, type Picked, RaidCard, refuseDrag } from '../parts/RaidCard.tsx';
import { ReservesTable } from '../parts/ReservesTable.tsx';
import { Signups } from '../parts/Signups.tsx';
import { SplitChanges } from '../parts/SplitChanges.tsx';
import { FinishNight, type Send, Tools } from '../parts/Tools.tsx';

const REFRESH_MS = 60_000;

/** Rosters being changed, and the saved version they started from. */
interface Draft {
  rosters: Rosters;
  base: string | null;
  /** What was on screen before the last split, to show what it changed. Null after a first split. */
  beforeSplit: Rosters | null;
}

/** Null when a sheet was never read, so the page never claims to know everything. */
const oldestRead = (sheets: Sheet[]) => sheets.map((s) => s.refreshedAt ?? '').sort()[0] || null;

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
  const [copying, setCopying] = useState(false);
  const [comparing, setComparing] = useState(false);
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
    const again = () => {
      // A quiet failure is fine here: the page already shows how old its data is.
      if (!document.hidden) load(true).catch(() => setNow(Date.now()));
    };
    const timer = setInterval(again, REFRESH_MS);
    // Someone coming back to this tab should not have to wait for the timer.
    document.addEventListener('visibilitychange', again);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', again);
    };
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
  const signedUpAs = view.officer?.signedUpAs ?? {};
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

  const shortages =
    view.officer && !finished
      ? whoCouldSwitch({
          raids: night.raids,
          people: everyone.list,
          away: goneIds,
          rosters,
          saves: view.saves,
          backups: view.officer.backups,
        })
      : {};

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

  const savedPlaces = fitRosters(view.rosters, night.raids).slots;
  const inRaid = (raid: Raid, id: string) => savedPlaces[raid.id]?.some((s) => s?.id === id);
  const foundJobs = found
    ? night.raids.flatMap((raid) => {
        const jobs = view.jobs[raid.id];
        return jobs && inRaid(raid, found.id)
          ? jobsOf(jobs, found.id).map((text) => ({ raid: raid.name, text }))
          : [];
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

  const edit = (next: Rosters, beforeSplit = draft?.beforeSplit ?? null) => {
    setDraft({
      rosters: next,
      base: draft ? draft.base : (view.rostersVersion ?? null),
      beforeSplit,
    });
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
    if (next) edit(next, placed.size > 0 ? rosters : null);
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
  const hasRosters = placed.size > 0;
  const splitChanges = draft?.beforeSplit
    ? diffRosters(draft.beforeSplit, rosters, night.raids)
    : null;

  return (
    <main className={picked ? 'with-bar' : undefined}>
      <NightHeader
        view={view}
        now={now}
        busy={busy}
        unsaved={draft !== null}
        hasRosters={hasRosters}
        comparing={comparing}
        onCompare={() => setComparing(!comparing)}
        onRefresh={() => run('refresh', () => load(true))}
        onSplit={split}
        onStatus={setStatus}
        onFinish={() => setFinishing(true)}
        onPost={() => setPosting(true)}
        onCopy={() => {
          setCopying(true);
          // The copy should hold the newest reserves.
          run('refresh', () => load(true));
        }}
      />
      <NightNotices view={view} now={now} busy={busy !== ''} error={error} send={send} />
      {posting && !draft && !finished && (
        <PostRosters view={view} send={send} onClose={() => setPosting(false)} />
      )}
      {copying && !draft && !finished && (
        <CopyRosters
          view={view}
          reading={busy === 'refresh'}
          send={send}
          onClose={() => setCopying(false)}
        />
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

      {splitChanges && <SplitChanges changes={splitChanges} people={people} />}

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
          {foundJobs.length > 0 && (
            <section className="my-jobs" aria-label={`Jobs for ${found?.name}`}>
              <ul>
                {foundJobs.map(({ raid, text }) => (
                  <li key={`${raid} ${text}`}>
                    {spots.length > 1 && `${raid}, `}
                    {text}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {comparing && officer && !finished && (
        <LastRosters nightId={night.id} signups={view.signups} />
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
                signedUpAs={signedUpAs}
                characters={view.characters}
                backups={
                  <BackupList
                    nightId={night.id}
                    raid={raid}
                    shortages={shortages[raid.id] ?? []}
                    busy={busy !== ''}
                    send={send}
                  />
                }
                editable={editable}
                onLocked={officer && locked ? setPicked : undefined}
                changes={splitChanges?.moves}
                picked={picked}
                found={found?.id ?? null}
                onSpot={(index, person) => {
                  if (picked && picked.id !== person) place(picked, raid, index);
                  else if (picked) setPicked(null);
                  else if (person) setPicked({ id: person, raidId: raid.id });
                }}
                onDropPerson={(p, index) => place(p, raid, index)}
              >
                <JobsCard
                  view={view}
                  raid={raid}
                  people={people}
                  away={goneIds}
                  rosterUnsaved={draft !== null}
                  onSaved={setView}
                  onOutdated={() => load(false).catch(() => {})}
                />
              </RaidCard>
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
                  const armory = personArmory(p, view.characters);
                  const selectable = editable || (officer && locked);
                  const line = (
                    <>
                      <PersonLine
                        person={p}
                        saved={savedAnywhere(p)}
                        note={notes[p.id]}
                        was={signedUpAs[p.id]}
                        armory={selectable ? undefined : armory}
                      />
                      {editable && rosters.benched.includes(p.id) && (
                        <span className="tag">Sitting out</span>
                      )}
                    </>
                  );
                  const mark = `${p.id === found?.id ? ' found' : ''}${
                    picked?.id === p.id ? ' picked' : ''
                  }`;
                  return (
                    <li key={p.id} className="person-row">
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
                      {selectable && <ArmoryIcon href={armory} name={p.name} />}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}

      <ReservesTable
        rows={reserveRows({
          raids: night.raids,
          slots: rosters.slots,
          sheets: everyone.sheets,
          away: goneIds,
          coming: new Set(signups.filter((p) => p.status !== 'absent').map((p) => p.id)),
        })}
        raids={night.raids}
        split={hasRosters}
        readAt={oldestRead(view.sheets)}
        finished={finished}
        now={now}
        armoryOf={({ id: who, name }) => {
          const person = people.get(who);
          return person ? personArmory(person, view.characters) : armoryLink(name);
        }}
      />

      <Loot view={view} now={now} send={send} />

      <Signups
        signups={signups}
        sheets={everyone.sheets}
        found={found?.id ?? null}
        notes={notes}
        signedUpAs={signedUpAs}
        characters={view.characters}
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
        onAddReservers={
          officer && !night.eventId && night.status === 'open'
            ? () => send('POST', `nights/${night.id}/signups/reserves`, {})
            : undefined
        }
      />

      {officer && <Tools view={view} send={send} />}

      {officer && !finished && picked && pickedPerson && (
        <PickedBar
          view={view}
          picked={picked}
          person={pickedPerson}
          rosters={rosters}
          busy={busy !== ''}
          send={send}
          onEdit={edit}
          onUnlock={() => setStatus('open')}
          onClose={() => setPicked(null)}
        />
      )}
    </main>
  );
}
