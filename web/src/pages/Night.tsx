import {
  armoryLink,
  canRaid,
  characterKey,
  clearRosters,
  diffRosters,
  fitRosters,
  howManyReserved,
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
import { Fragment, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, api, messageOf, officerKey } from '../api.ts';
import { ago, byName, plural } from '../format.ts';
import { useMedia, wideScreen } from '../media.ts';
import { nightLine, nightNotices } from '../night-line.ts';
import { ArmoryIcon } from '../parts/ArmoryLink.tsx';
import { BackupList } from '../parts/BackupList.tsx';
import { CopyRosters } from '../parts/CopyRosters.tsx';
import { FinishNight } from '../parts/FinishNight.tsx';
import { hasJobs, JobsCard, openJobs } from '../parts/JobsCard.tsx';
import { LastRosters } from '../parts/LastRosters.tsx';
import { Loot } from '../parts/Loot.tsx';
import { LootOnly } from '../parts/LootOnly.tsx';
import { Missing } from '../parts/Missing.tsx';
import { type FormName, HomeLink, NightHeader, signupLink } from '../parts/NightHeader.tsx';
import { type ListId, type NightList, NightLists, type TabId } from '../parts/NightLists.tsx';
import { Notices, NoticeText } from '../parts/Notices.tsx';
import { PersonDetails } from '../parts/PersonDetails.tsx';
import { PostRosters } from '../parts/PostRosters.tsx';
import { drag, drop, PersonLine, type Picked, RaidCard, refuseDrag } from '../parts/RaidCard.tsx';
import { RaidPicker } from '../parts/RaidPicker.tsx';
import { ReservesTable } from '../parts/ReservesTable.tsx';
import { Signups } from '../parts/Signups.tsx';
import { SplitChanges } from '../parts/SplitChanges.tsx';
import { StatusLine } from '../parts/StatusLine.tsx';
import { SwitchLoot } from '../parts/SwitchLoot.tsx';
import { Tabs } from '../parts/Tabs.tsx';
import { type Send, TOOLS, Tool, type ToolName } from '../parts/Tools.tsx';
import { Vods } from '../parts/Vods.tsx';
import { WhoRaided } from '../parts/WhoRaided.tsx';
import { YourRaid } from '../parts/YourRaid.tsx';
import { raidsOf, search, whereIs } from '../search.ts';
import { findYou, readYou, saveYou } from '../you.ts';

const REFRESH_MS = 60_000;

/** People are dragged with a mouse, so there a click must never move anyone. A finger can't drag. */
const mouse = matchMedia('(pointer: fine)');

/** What can take the lists' place until it is closed. */
type SideName = FormName | 'details' | 'backups' | 'notices' | 'theirs';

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
  /** Someone picked from several people the search fits. */
  const [chosen, setChosen] = useState<string | null>(null);
  /** The raider this browser belongs to. */
  const [you, setYou] = useState(readYou);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const wide = useMedia(wideScreen);
  const hasMouse = useMedia(mouse);
  const [side, setSide] = useState<SideName | null>(null);
  /** False while an officer looks at a list, with what they opened kept as it was. */
  const [sideShown, setSideShown] = useState(false);
  /** On a phone: the rosters show and not a list. Null until someone picks a tab. */
  const [onRosters, setOnRosters] = useState<boolean | null>(null);
  /** The list an officer or raider picked, or null for the one that fits the night. */
  const [list, setList] = useState<ListId | null>(null);
  /** The raid picked on a phone, or null for the found person's raid or the first one. */
  const [raidShown, setRaidShown] = useState<string | null>(null);
  const [pastingLoot, setPastingLoot] = useState(false);
  const [unsavedJobs, setUnsavedJobs] = useState(() => new Set<string>());
  const opened = useRef<HTMLDivElement>(null);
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
        if (first.night.lootOnly && officerKey() && !first.loot) setPastingLoot(true);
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

  // Selecting the next person must not open details, which on a phone would hide the rosters.
  useEffect(() => {
    if (!picked) setSide((open) => (open === 'details' ? null : open));
  }, [picked]);

  // What fits is at the top of a list, however far down it was.
  useEffect(() => {
    if (!find) return;
    for (const list of document.querySelectorAll('.side .pane')) list.scrollTo(0, 0);
  }, [find]);

  // Whoever uses a keyboard or a screen reader goes on in what they just opened.
  useEffect(() => {
    if (side && sideShown) opened.current?.focus({ preventScroll: true });
  }, [side, sideShown]);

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
        <HomeLink />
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
  const out = byName(signups.filter((p) => canRaid(p) && !placed.has(p.id)));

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

  const coming = signups.filter((p) => p.status !== 'absent');
  const rows = reserveRows({
    raids: night.raids,
    slots: rosters.slots,
    sheets: everyone.sheets,
    away: goneIds,
    coming: new Set(coming.map((p) => p.id)),
  });

  const result = search(find, { signups, rows, placed });
  // Officers have their own work on the line, so their page doesn't ask who they are.
  const yours = you && !officer ? findYou(you, signups) : [];
  const fitting = result ? result.people : yours;
  const found = fitting.find((p) => p.id === chosen) ?? fitting[0] ?? null;
  const isYou = found !== null && yours.length === 1 && yours[0]?.id === found.id;
  const raidOnPhone =
    night.raids.find((r) => r.id === raidShown) ??
    night.raids.find((r) => found && rosters.slots[r.id]?.some((s) => s?.id === found.id)) ??
    night.raids[0];

  const savedPlaces = fitRosters(view.rosters, night.raids).slots;
  const jobsIn = (raid: Raid, id: string) => {
    const jobs = view.jobs[raid.id];
    return jobs && savedPlaces[raid.id]?.some((s) => s?.id === id) ? jobsOf(jobs, id) : [];
  };
  /** Once a night is finished, who raided counts and not who was planned. */
  const wasIn = (person: string) =>
    night.raids
      .filter((r) =>
        night.raided
          ? night.raided[r.id]?.includes(person)
          : savedPlaces[r.id]?.some((slot) => slot?.id === person),
      )
      .map((r) => r.name);
  /** With those who only filled in, who are on no signup or roster. */
  const everybody = new Map([...(view.filledIn ?? []), ...everyone.list].map((p) => [p.id, p]));
  const wantedBy = (itemId: number, raid: Raid | null) => {
    const row = rows.find((r) => r.itemId === itemId);
    return (raid ? row?.raids[raid.id]?.length : row?.total) ?? 0;
  };

  const theirRaids = (person: Person) => {
    const raids = raidsOf(person.id, night.raids, rosters).map(({ raid }) => ({
      raid,
      reserves: everyone.forRaid(raid).get(person.id)?.reserves ?? [],
      jobs: jobsIn(raid, person.id),
    }));
    return raids.length > 0 ? raids : [{ raid: null, reserves: person.reserves, jobs: [] }];
  };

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

  function open(name: SideName) {
    setSide(name);
    setSideShown(true);
  }

  async function split() {
    const next = await run('split', () => api<Rosters>('POST', `nights/${id}/split`, { rosters }));
    if (!next) return;
    edit(next, placed.size > 0 ? rosters : null);
    // Officers split with the last rosters open to compare them, and a phone shows the new rosters.
    if (placed.size > 0 && wide && side !== 'compare') open('notices');
    else if (!wide) setSideShown(false);
    setOnRosters(true);
  }

  function clear() {
    edit(clearRosters(night.raids), null);
    if (!wide) setSideShown(false);
    setOnRosters(true);
  }

  const send: Send = async (method, path, body) => {
    let worked = false;
    await run('send', async () => {
      await api(method, path, body);
      worked = true;
      // Nothing is left to read once the night itself is deleted.
      if (method !== 'DELETE' || path !== `nights/${id}`) await load(false);
    });
    return worked;
  };

  if (night.lootOnly) {
    return (
      <LootOnly
        view={view}
        now={now}
        error={error}
        send={send}
        pasting={pastingLoot}
        onPasting={setPastingLoot}
      />
    );
  }

  const place = (person: Picked, raid: Raid, index: number) =>
    edit(placePerson(rosters, night.raids, person.id, raid.id, index));

  const pickedPerson = picked ? people.get(picked.id) : undefined;
  const hasRosters = placed.size > 0;
  const splitChanges = draft?.beforeSplit
    ? diffRosters(draft.beforeSplit, rosters, night.raids)
    : null;

  const editor = officer && !finished;
  const possible: Record<SideName, boolean> = {
    // Unsaved changes would not be in the post or the copy.
    post: editor && draft === null,
    copy: editor && draft === null,
    finish: officer && (locked || finished),
    compare: editor,
    details: editor && pickedPerson !== undefined,
    person: editor,
    backups: editor,
    notices: true,
    theirs: found !== null,
    paste: editor,
    pairs: editor,
    anchors: editor,
    raids: editor,
    'to-ms-os': editor && !night.msOs,
    'to-reserves': editor && view.sheets.length === 0,
    vods: officer || view.reviewer !== undefined,
    raided: view.reviewer !== undefined && finished,
    delete: officer,
  };
  const toMatch = everyone.sheets.reduce((n, s) => n + s.result.unmatched.length, 0);
  const jobRaids = night.raids.filter((raid) => hasJobs(view, raid));
  const jobsOpen = jobRaids.reduce((n, raid) => n + openJobs(view, raid, people, goneIds), 0);

  const lists: NightList[] = [
    {
      id: 'reserves',
      label: 'Reserves',
      count: night.msOs ? undefined : howManyReserved(view.sheets),
      content: (
        <ReservesTable
          rows={rows}
          found={result?.rows ?? null}
          raids={night.raids}
          msOs={night.msOs === true}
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
      alert: editor && toMatch > 0 ? `${toMatch} to match` : null,
      content: (
        <Signups
          signups={signups}
          sheets={everyone.sheets}
          found={found?.id ?? null}
          search={result}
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
                  // Where to move them is on the rosters.
                  setOnRosters(true);
                  if (raid) setRaidShown(raid.id);
                }
              : undefined
          }
          onMatch={
            officer
              ? (person, character) =>
                  send('PUT', 'matches', { person, character: characterKey(character) })
              : undefined
          }
          missing={
            view.officer?.missing
              ? (without) =>
                  view.officer?.missing && (
                    <Missing
                      night={night}
                      missing={view.officer.missing}
                      without={without}
                      send={send}
                    />
                  )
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
                : editor && jobsOpen > 0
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
  const openSide = side && possible[side] ? side : null;
  const usual = finished ? 'loot' : 'reserves';
  const shown = lists.some((l) => l.id === list) && list ? list : usual;

  const showSide = openSide !== null && sideShown;
  const showRosters = !showSide && (onRosters ?? (hasRosters && !finished));
  const tab: TabId | null = showSide ? null : !wide && showRosters ? 'rosters' : shown;

  function showTab(next: TabId) {
    setSideShown(false);
    setOnRosters(next === 'rosters');
    if (next !== 'rosters') setList(next);
  }

  const notices = nightNotices(view, officerKey() !== null);
  const retry = (what: 'google' | 'signup') =>
    send(
      'POST',
      `nights/${night.id}/${what === 'google' ? 'google-sheet' : 'loot-rule/signup'}`,
      {},
    );
  const closeSide = () => setSide(null);
  const sent = view.officer?.discordPost.sent;
  const age = (
    <>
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
      </button>{' '}
      {sent && !sent.changed && !finished && `Rosters posted in Discord ${ago(sent.at, now)}.`}
    </>
  );
  function remember(yes: boolean) {
    const next = yes && found ? { id: found.id, name: found.name } : null;
    saveYou(next);
    setYou(next);
    setFind('');
    setChosen(null);
    if (!next) closeSide();
  }
  const theirs = (label: string) => (
    <button
      key="theirs"
      type="button"
      aria-expanded={showSide && openSide === 'theirs'}
      onClick={() => open('theirs')}
    >
      {label}
    </button>
  );
  const line = nightLine({
    error,
    conflict: conflict && draft !== null,
    picked: editor && pickedPerson !== undefined,
    unsaved: draft !== null,
    search: result !== null,
    you: you !== null && !officer && result === null,
    notices: notices.length,
  });
  const [text, buttons]: [ReactNode, ReactNode] = (() => {
    switch (line) {
      case 'failed':
        return [
          error,
          <button key="close" type="button" onClick={() => setError('')}>
            Close
          </button>,
        ];
      case 'conflict':
        return [
          'Another officer saved different rosters. You are looking at yours.',
          <Fragment key="choose">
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
              Replace theirs
            </button>
          </Fragment>,
        ];
      case 'picked':
        return [
          <>
            <strong>{pickedPerson?.name}</strong>:{' '}
            {locked
              ? 'Rosters are locked.'
              : hasMouse
                ? 'Drag them to move them.'
                : 'Choose a spot to move them to.'}
          </>,
          <Fragment key="person">
            {locked && (
              <button
                type="button"
                className="main"
                disabled={busy !== ''}
                onClick={() => setStatus('open')}
              >
                Unlock
              </button>
            )}
            {editable && picked?.raidId && (
              <button type="button" onClick={() => edit(sitOut(rosters, picked.id, picked.raidId))}>
                Take out
              </button>
            )}
            <button
              type="button"
              aria-expanded={showSide && openSide === 'details'}
              onClick={() => open('details')}
            >
              Details
            </button>
            <button type="button" className="quiet" onClick={() => setPicked(null)}>
              Cancel
            </button>
          </Fragment>,
        ];
      case 'unsaved':
        return [
          'Only you can see these changes.',
          <Fragment key="save">
            <button type="button" className="quiet" onClick={() => setDraft(null)}>
              Discard
            </button>
            <button
              type="button"
              className="main"
              disabled={busy !== ''}
              onClick={() => save(draft?.base ?? null)}
            >
              {busy === 'save' ? 'Saving…' : 'Save rosters'}
            </button>
          </Fragment>,
        ];
      case 'search':
        return found
          ? [
              <>
                <strong>{found.name}</strong>: {whereIs(found, night, rosters)}.
                {fitting.length > 1 && ` ${plural(fitting.length - 1, 'other')} fit.`}
              </>,
              theirs('See more'),
            ]
          : result?.rows.length
            ? [
                // On a phone, the rosters can cover what was found.
                `${plural(result.rows.length, 'reserved item fits', 'reserved items fit')} “${find.trim()}”.`,
                <button key="items" type="button" onClick={() => showTab('reserves')}>
                  Show
                </button>,
              ]
            : [`Nobody and nothing here fits “${find.trim()}”.`, null];
      case 'you':
        return found
          ? [
              <>
                <strong>{found.name}</strong>: {whereIs(found, night, rosters)}.{' '}
                <span className="wide-only">{age}</span>
              </>,
              theirs('Your raid'),
            ]
          : [
              <>
                {you?.name} {finished ? 'was not signed up' : 'has not signed up'} for this night.{' '}
                {!finished && night.eventId && (
                  <a href={signupLink(night.eventId)} target="_blank" rel="noreferrer">
                    Sign up
                  </a>
                )}
              </>,
              <button key="forget" type="button" onClick={() => remember(false)}>
                Not you?
              </button>,
            ];
      case 'notice':
        return [
          notices[0] && <NoticeText notice={notices[0]} busy={busy !== ''} onRetry={retry} />,
          null,
        ];
      case 'quiet':
        return [age, null];
    }
  })();

  return (
    <main className={`night ${showRosters ? 'on-rosters' : 'on-lists'}`}>
      <NightHeader
        view={view}
        busy={busy}
        unsaved={draft !== null}
        hasRosters={hasRosters}
        comparing={showSide && openSide === 'compare'}
        onSplit={split}
        onClear={editable && (hasRosters || rosters.benched.length > 0) ? clear : null}
        onStatus={setStatus}
        onPasteLoot={() => {
          setPastingLoot(true);
          showTab('loot');
        }}
        formOpen={(showSide && openSide !== 'notices') || (pastingLoot && tab === 'loot')}
        onForm={(name) => {
          if (name === 'compare' && showSide && openSide === 'compare') return closeSide();
          open(name);
          // The copy should hold the newest reserves.
          if (name === 'copy') run('refresh', () => load(true));
        }}
      />
      <StatusLine
        line={line}
        picked={line === 'picked' ? (pickedPerson?.name ?? null) : null}
        text={text}
        buttons={buttons}
        notices={notices.length + (splitChanges ? 1 : 0)}
        noticesOpen={showSide && openSide === 'notices'}
        onNotices={() => (showSide && openSide === 'notices' ? closeSide() : open('notices'))}
      />
      <label className="search">
        Find
        <input
          type="search"
          className="search-input"
          aria-label="Find a person or an item"
          value={find}
          placeholder={officer ? 'A person or an item' : 'Your name or an item'}
          onChange={(e) => {
            setFind(e.target.value);
            setChosen(null);
            setRaidShown(null);
            // What was open is about someone else.
            if (side === 'theirs') closeSide();
          }}
        />
      </label>
      <Tabs<TabId>
        label="Lists"
        tabs={
          wide || !(hasRosters || editable)
            ? lists
            : [{ id: 'rosters', label: 'Rosters' }, ...lists]
        }
        shown={tab}
        onShow={showTab}
      />
      <div id="rosters-list" className="pane rosters">
        {(hasRosters || editable) && (
          <>
            {night.raids.length > 1 && (
              <RaidPicker
                raids={night.raids}
                rosters={rosters}
                people={people}
                shown={raidOnPhone?.id}
                warn={editor}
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
                  backups={(shortages[raid.id] ?? []).map(({ role }) => (
                    <Fragment key={role}>
                      <button type="button" className="link" onClick={() => open('backups')}>
                        Who could{' '}
                        {role === 'tank' ? 'tank' : role === 'healer' ? 'heal' : 'play damage'}?
                      </button>{' '}
                    </Fragment>
                  ))}
                  editable={editable}
                  onLocked={officer && locked ? setPicked : undefined}
                  changes={splitChanges?.moves}
                  picked={picked}
                  found={found?.id ?? null}
                  onSpot={(index, person, clicked) => {
                    if (picked?.id === person) setPicked(null);
                    else if (picked && !(hasMouse && clicked)) place(picked, raid, index);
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
                          others={view.officer?.otherNights[p.id]}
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
      </div>

      <div className="side">
        <NightLists lists={lists} shown={showSide ? null : shown} />
        {openSide && (
          <div ref={opened} className={showSide ? 'pane opened' : 'pane opened off'} tabIndex={-1}>
            {openSide === 'post' && (
              <PostRosters
                view={view}
                send={send}
                // It says when they were posted, which the line has no room for beside a notice.
                onPosted={() => open('notices')}
                onClose={closeSide}
              />
            )}
            {openSide === 'copy' && (
              <CopyRosters
                view={view}
                reading={busy === 'refresh'}
                send={send}
                onClose={closeSide}
              />
            )}
            {openSide === 'finish' && (
              <FinishNight
                view={view}
                send={send}
                onClose={() => {
                  closeSide();
                  setList(null);
                  setOnRosters(null);
                }}
              />
            )}
            {openSide === 'compare' && (
              <LastRosters nightId={night.id} signups={view.signups} onClose={closeSide} />
            )}
            {openSide === 'details' && picked && pickedPerson && (
              <PersonDetails
                key={picked.id}
                view={view}
                picked={picked}
                person={pickedPerson}
                rosters={rosters}
                busy={busy !== ''}
                send={send}
                onEdit={edit}
                onClose={closeSide}
                onRemoved={() => setPicked(null)}
              />
            )}
            {openSide === 'theirs' && found && (
              <YourRaid
                msOs={night.msOs === true}
                person={found}
                where={whereIs(found, night, rosters)}
                raids={theirRaids(found)}
                wantedBy={wantedBy}
                others={fitting.filter((p) => p.id !== found.id)}
                onOther={(id) => {
                  setChosen(id);
                  setRaidShown(null);
                }}
                you={officer ? null : isYou}
                onYou={remember}
                onClose={closeSide}
                age={age}
              />
            )}
            {openSide === 'backups' && (
              <section className="panel stack" aria-label="Who could switch">
                <div className="top">
                  <h2>Who could switch</h2>
                  <button type="button" className="quiet" onClick={closeSide}>
                    Close
                  </button>
                </div>
                {night.raids.every((raid) => !shortages[raid.id]?.length) && (
                  <p>No raid is short of a tank or healer, or has a healer to spare.</p>
                )}
                {night.raids.map((raid) => (
                  <BackupList
                    key={raid.id}
                    nightId={night.id}
                    raid={raid}
                    shortages={shortages[raid.id] ?? []}
                    busy={busy !== ''}
                    send={send}
                  />
                ))}
              </section>
            )}
            {openSide === 'notices' && (
              <>
                {splitChanges && <SplitChanges changes={splitChanges} people={people} />}
                <Notices
                  notices={notices}
                  busy={busy !== ''}
                  onRetry={retry}
                  onClose={closeSide}
                  age={age}
                />
              </>
            )}
            {(openSide === 'to-ms-os' || openSide === 'to-reserves') && (
              <SwitchLoot
                key={openSide}
                view={view}
                toMsOs={openSide === 'to-ms-os'}
                send={send}
                onClose={closeSide}
              />
            )}
            {openSide === 'raided' && (
              <WhoRaided view={view} people={everybody} onClose={closeSide} />
            )}
            {openSide === 'vods' && (
              <Vods
                view={view}
                people={everybody}
                raidsOf={wasIn}
                send={send}
                onClose={closeSide}
              />
            )}
            {openSide in TOOLS && (
              <Tool
                key={openSide}
                name={openSide as ToolName}
                view={view}
                send={send}
                onClose={closeSide}
              />
            )}
          </div>
        )}
      </div>
    </main>
  );
}
