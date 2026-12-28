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
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, api, messageOf } from '../api.ts';
import { raidTime } from '../format.ts';
import { ArmoryIcon } from '../parts/ArmoryLink.tsx';
import { BackupList } from '../parts/BackupList.tsx';
import { CopyRosters } from '../parts/CopyRosters.tsx';
import { hasJobs, JobsCard, openJobs } from '../parts/JobsCard.tsx';
import { LastRosters } from '../parts/LastRosters.tsx';
import { Loot } from '../parts/Loot.tsx';
import { type FormName, NightHeader } from '../parts/NightHeader.tsx';
import { ListButtons, type ListId, type NightList, NightLists } from '../parts/NightLists.tsx';
import { NightNotices } from '../parts/NightNotices.tsx';
import { PickedBar } from '../parts/PickedBar.tsx';
import { PostRosters } from '../parts/PostRosters.tsx';
import { drag, drop, PersonLine, type Picked, RaidCard, refuseDrag } from '../parts/RaidCard.tsx';
import { RaidPicker } from '../parts/RaidPicker.tsx';
import { ReservesTable } from '../parts/ReservesTable.tsx';
import { Signups } from '../parts/Signups.tsx';
import { SplitChanges } from '../parts/SplitChanges.tsx';
import { FinishNight, type Send, TOOLS, Tool, type ToolName } from '../parts/Tools.tsx';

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
  const [form, setForm] = useState<FormName | null>(null);
  /** The list an officer or raider picked, or null for the one that fits the night. */
  const [list, setList] = useState<ListId | null>(null);
  /** The raid picked on a phone, or null for the found person's raid or the first one. */
  const [raidShown, setRaidShown] = useState<string | null>(null);
  const [pastingLoot, setPastingLoot] = useState(false);
  const [unsavedJobs, setUnsavedJobs] = useState(() => new Set<string>());
  const page = useRef<HTMLElement>(null);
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

  const markJobs = useCallback((raidId: string, unsaved: boolean) => {
    setUnsavedJobs((before) => {
      if (before.has(raidId) === unsaved) return before;
      const next = new Set(before);
      if (!next.delete(raidId)) next.add(raidId);
      return next;
    });
  }, []);

  // On a phone the raid buttons stick below this bar, and its height depends on the screen.
  const measureBar = useCallback((bar: HTMLDivElement | null) => {
    if (!bar) return;
    const watch = new ResizeObserver(() =>
      page.current?.style.setProperty('--save-bar', `${bar.offsetHeight + 8}px`),
    );
    watch.observe(bar);
    return () => {
      watch.disconnect();
      page.current?.style.removeProperty('--save-bar');
    };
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
  const raidOnPhone =
    night.raids.find((r) => r.id === raidShown) ??
    night.raids.find((r) => found && rosters.slots[r.id]?.some((s) => s?.id === found.id)) ??
    night.raids[0];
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

  const openForm =
    form === null ||
    !officer ||
    // Unsaved changes would not be in the post or the copy.
    ((form === 'post' || form === 'copy') && (draft !== null || finished)) ||
    (form === 'finish' && !locked) ||
    (form in TOOLS && form !== 'delete' && finished)
      ? null
      : form;
  const closeForm = () => setForm(null);

  const coming = signups.filter((p) => p.status !== 'absent');
  const rows = reserveRows({
    raids: night.raids,
    slots: rosters.slots,
    sheets: everyone.sheets,
    away: goneIds,
    coming: new Set(coming.map((p) => p.id)),
  });
  const toMatch = everyone.sheets.reduce((n, s) => n + s.result.unmatched.length, 0);
  const jobRaids = night.raids.filter((raid) => hasJobs(view, raid));
  const jobsOpen = jobRaids.reduce((n, raid) => n + openJobs(view, raid, people, goneIds), 0);
  const attention = officer && !finished;

  const lists: NightList[] = [
    {
      id: 'reserves',
      label: 'Reserves',
      count: rows.length,
      content: (
        <ReservesTable
          rows={rows}
          raids={night.raids}
          split={hasRosters}
          readAt={oldestRead(view.sheets)}
          finished={finished}
          importantItems={view.importantItems}
          now={now}
          armoryOf={({ id: who, name }) => {
            const person = people.get(who);
            return person ? personArmory(person, view.characters) : armoryLink(name);
          }}
        />
      ),
    },
    {
      id: 'signups',
      label: 'Signups',
      count: coming.length,
      alert: attention && toMatch > 0 ? `${toMatch} to match` : null,
      content: (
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
      ),
    },
    ...(jobRaids.length > 0
      ? [
          {
            id: 'jobs' as const,
            label: 'Boss jobs',
            alert:
              unsavedJobs.size > 0
                ? 'not saved'
                : attention && jobsOpen > 0
                  ? `${jobsOpen} open`
                  : null,
            content: (
              <section className="panel" aria-label="Boss jobs">
                <h2>Boss jobs</h2>
                <div className="raids">
                  {jobRaids.map((raid) => (
                    <JobsCard
                      key={raid.id}
                      view={view}
                      raid={raid}
                      people={people}
                      away={goneIds}
                      rosterUnsaved={draft !== null}
                      onSaved={setView}
                      onOutdated={() => load(false).catch(() => {})}
                      onUnsaved={markJobs}
                    />
                  ))}
                </div>
              </section>
            ),
          },
        ]
      : []),
    {
      id: 'loot',
      label: 'Loot',
      count: view.loot?.awards.length || undefined,
      alert: officer && finished && !view.loot ? 'not added' : null,
      content: (
        <Loot view={view} now={now} send={send} pasting={pastingLoot} onPasting={setPastingLoot} />
      ),
    },
  ];
  const usual = finished ? 'loot' : 'reserves';
  const shown = lists.some((l) => l.id === list) && list ? list : usual;

  /** Moves to something that was just opened, when its start is not in sight. */
  const moveTo = (selector: string) =>
    requestAnimationFrame(() => {
      const box = page.current?.querySelector(selector);
      const top = box?.getBoundingClientRect().top ?? 0;
      if (top < 0 || top > innerHeight * 0.6) box?.scrollIntoView();
    });

  function showList(id: ListId) {
    setList(id);
    moveTo('.list-box');
  }

  return (
    <main ref={page} className={picked ? 'night with-bar' : 'night'}>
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
        onPasteLoot={() => {
          setPastingLoot(true);
          showList('loot');
        }}
        formOpen={openForm !== null || pastingLoot}
        onForm={(name) => {
          setForm(name);
          moveTo('.open-form');
          // The copy should hold the newest reserves.
          if (name === 'copy') run('refresh', () => load(true));
        }}
      />
      <ListButtons lists={lists} shown={shown} onShow={showList} />
      <NightNotices view={view} now={now} busy={busy !== ''} error={error} send={send} />
      {openForm && (
        <div className="open-form">
          {openForm === 'post' && <PostRosters view={view} send={send} onClose={closeForm} />}
          {openForm === 'copy' && (
            <CopyRosters view={view} reading={busy === 'refresh'} send={send} onClose={closeForm} />
          )}
          {openForm === 'finish' && (
            <FinishNight
              view={view}
              send={send}
              onClose={() => {
                closeForm();
                setList(null);
              }}
            />
          )}
          {openForm in TOOLS && (
            <Tool
              key={openForm}
              name={openForm as ToolName}
              view={view}
              send={send}
              onClose={closeForm}
            />
          )}
        </div>
      )}
      {draft && (
        <div className="unsaved" role="status" ref={measureBar}>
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
              onChange={(e) => {
                setFind(e.target.value);
                setRaidShown(null);
              }}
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
        <div className="rosters">
          {night.raids.length > 1 && (
            <RaidPicker
              raids={night.raids}
              rosters={rosters}
              people={people}
              shown={raidOnPhone?.id}
              warn={attention}
              onShow={setRaidShown}
            />
          )}
          <div className="raids">
            {night.raids.map((raid) => (
              <RaidCard
                key={raid.id}
                raid={raid}
                slots={rosters.slots[raid.id] ?? []}
                people={everyone.forRaid(raid)}
                gone={goneIds}
                other={raid.id !== raidOnPhone?.id}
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
              />
            ))}
          </div>
          {(out.length > 0 || editable) && (
            <section
              className={out.length === 0 ? 'panel out-none' : 'panel'}
              aria-label="Not in a raid"
              {...(editable ? drop((p) => edit(sitOut(rosters, p.id, p.raidId))) : {})}
            >
              <h2>Not in a raid</h2>
              {out.length === 0 && <p className="muted">Everyone who signed up has a spot.</p>}
              <ul className="out" hidden={out.length === 0}>
                {out.map((p) => {
                  const armory = personArmory(p, view.characters);
                  const selectable = editable || (officer && locked);
                  const line = (
                    <>
                      <PersonLine
                        person={p}
                        short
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
        </div>
      )}

      <NightLists lists={lists} shown={shown} />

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
