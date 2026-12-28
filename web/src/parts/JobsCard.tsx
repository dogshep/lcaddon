import {
  byBoss,
  canDo,
  fillJobs,
  type Job,
  type JobPlace,
  jobLabel,
  jobPlaces,
  jobsText,
  listChanged,
  type NightView,
  type Person,
  placesOf,
  type Raid,
  type RaidJobs,
  switchToList,
  whoCanDo,
} from '@raid/shared';
import { useEffect, useState } from 'react';
import { ApiError, api, messageOf } from '../api.ts';
import { byName } from '../format.ts';
import { JobForm } from './JobForm.tsx';

/** Jobs being changed, and the save they started from. */
interface Draft {
  jobs: RaidJobs;
  base: number;
}

const NO_JOBS: Job[] = [];

/** Whether a raid has boss jobs to show or to fill. */
export function hasJobs(view: NightView, raid: Raid): boolean {
  const list = view.officer?.jobLists[raid.id];
  const saved = view.jobs[raid.id];
  if (!list && !saved) return false;
  if (!view.rosters.slots[raid.id]?.some(Boolean)) return false;
  return (saved?.jobs.length ?? 0) > 0 || (Boolean(list) && view.night.status !== 'finished');
}

/** How many places in a raid's saved jobs have nobody who can still do them. */
export function openJobs(
  view: NightView,
  raid: Raid,
  people: Map<string, Person>,
  away: Set<string>,
): number {
  const jobs = view.jobs[raid.id] ?? { jobs: view.officer?.jobLists[raid.id] ?? [], people: {} };
  const inRaid = new Map(
    (view.rosters.slots[raid.id] ?? []).flatMap((slot) => {
      const person = slot && people.get(slot.id);
      return person ? [[person.id, person] as const] : [];
    }),
  );
  return jobs.jobs.flatMap((job) => jobPlaces(jobs, job, inRaid, away)).filter((p) => !p.id).length;
}

/** Who does what in one raid. Officers fill and change it, and everyone else reads it. */
export function JobsCard(props: {
  view: NightView;
  raid: Raid;
  /** Everyone, also people who left the raid. */
  people: Map<string, Person>;
  /** People who are no longer coming. */
  away: Set<string>;
  rosterUnsaved: boolean;
  onSaved: (view: NightView) => void;
  onOutdated: () => void;
  /** Says whether there are changes to these jobs that are not saved. */
  onUnsaved: (raidId: string, unsaved: boolean) => void;
}) {
  const { view, raid, people, away, rosterUnsaved, onUnsaved } = props;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!draft) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [draft]);

  const unsaved = draft !== null;
  useEffect(() => {
    onUnsaved(raid.id, unsaved);
    return () => onUnsaved(raid.id, false);
  }, [raid.id, unsaved, onUnsaved]);

  const list = view.officer?.jobLists[raid.id];
  const saved = view.jobs[raid.id];
  // Jobs follow the saved roster, because that is what everyone else sees.
  const members = (view.rosters.slots[raid.id] ?? []).flatMap((slot) => {
    const person = slot && people.get(slot.id);
    return person ? [person] : [];
  });
  if (members.length === 0 || (!list && !saved)) return null;

  const jobs: RaidJobs = draft?.jobs ?? saved ?? { jobs: list ?? NO_JOBS, people: {} };
  const editable = list !== undefined && view.night.status !== 'finished';
  if (jobs.jobs.length === 0 && !editable) return null;

  const inRaid = new Map(members.map((p) => [p.id, p]));
  const had = new Set(Object.values(saved?.people ?? {}).flat());
  const nameOf = (id: string | null) => (id && people.get(id)?.name) || 'Someone';
  const places = jobs.jobs.flatMap((job) => jobPlaces(jobs, job, inRaid, away));
  const open = places.filter((p) => !p.id).length;
  const newer = editable && saved && list && !draft && listChanged(saved, list);

  const edit = (next: RaidJobs) => {
    setDraft({ jobs: next, base: draft?.base ?? saved?.version ?? 0 });
    setCopied(false);
    setError('');
  };
  const put = (job: Job, index: number, id: string | null) =>
    edit({
      ...jobs,
      people: {
        ...jobs.people,
        [job.id]: placesOf(jobs, job).map((old, i) => (i === index ? id : old === id ? null : old)),
      },
    });

  async function save(base: number) {
    if (!draft) return;
    setBusy(true);
    setError('');
    try {
      const next = await api<NightView>('PUT', `nights/${view.night.id}/jobs`, {
        raidId: raid.id,
        version: base,
        jobs: draft.jobs.jobs,
        // Someone who had a job may stay named in it. Anyone else has to be in the raid.
        people: Object.fromEntries(
          draft.jobs.jobs.map((job) => [
            job.id,
            placesOf(draft.jobs, job).map((id) =>
              id && (inRaid.has(id) || had.has(id)) ? id : null,
            ),
          ]),
        ),
      });
      setDraft(null);
      setConflict(false);
      props.onSaved(next);
    } catch (problem) {
      const outdated = problem instanceof ApiError && problem.status === 409;
      setConflict(outdated);
      if (outdated) props.onOutdated();
      setError(messageOf(problem));
    } finally {
      setBusy(false);
    }
  }

  const warnings = (job: Job, place: JobPlace) =>
    [
      place.lost && `${nameOf(place.lost)} left this raid`,
      !place.lost && !place.id && !members.some((p) => canDo(job, p))
        ? `Nobody here can. Needs ${whoCanDo(job)}`
        : null,
      place.away && 'Not coming',
      place.unusual && 'May not be able to do this',
      place.doubled && 'Has another job here',
    ].filter((text) => typeof text === 'string');

  return (
    <section className="jobs" aria-label={`Jobs in ${raid.name}`}>
      <div className="row">
        <h3>Jobs in {raid.name}</h3>
        {editable && jobs.jobs.length > 0 && (
          <span className={open > 0 ? 'warn' : 'muted'}>
            {open > 0 ? `${open} of ${places.length} open` : 'All filled'}
          </span>
        )}
      </div>
      {editable && jobs.jobs.length === 0 && (
        <p className="muted">
          This raid has no jobs yet. Add its usual jobs under <a href="/jobs">Job lists</a>, or add
          one for tonight.
        </p>
      )}
      {editable && (
        <div className="row">
          {jobs.jobs.length > 0 && (
            <button
              type="button"
              className={!saved && !draft ? 'main' : undefined}
              disabled={busy || rosterUnsaved || open === 0}
              onClick={() =>
                edit(fillJobs(jobs, members, away, view.officer?.jobsBefore[raid.id] ?? {}))
              }
            >
              {open < places.length ? 'Fill open jobs' : 'Fill jobs'}
            </button>
          )}
          {open < places.length && (
            <button
              type="button"
              disabled={busy}
              onClick={() => edit({ jobs: jobs.jobs, people: {} })}
            >
              Clear jobs
            </button>
          )}
          {!adding && (
            <button type="button" onClick={() => setAdding(true)}>
              Add a job for tonight
            </button>
          )}
          {saved && !draft && jobs.jobs.length > 0 && (
            <button
              type="button"
              onClick={async () => {
                const name = (id: string) => (inRaid.has(id) ? nameOf(id) : null);
                await navigator.clipboard.writeText(jobsText(jobs, name));
                setCopied(true);
              }}
            >
              {copied ? 'Jobs copied' : 'Copy jobs'}
            </button>
          )}
        </div>
      )}
      {editable && rosterUnsaved && jobs.jobs.length > 0 && (
        <p className="muted">Save the rosters first, then fill the jobs.</p>
      )}
      {newer && (
        <p>
          The usual jobs changed since these were saved.{' '}
          <button type="button" className="link" onClick={() => edit(switchToList(saved, list))}>
            Use the new list
          </button>
        </p>
      )}
      {adding && (
        <JobForm
          bosses={byBoss(jobs.jobs).map((b) => b.boss)}
          onCancel={() => setAdding(false)}
          onSave={(job) => {
            edit({ ...jobs, jobs: [...jobs.jobs, { ...job, tonight: true }] });
            setAdding(false);
          }}
        />
      )}
      {error && !conflict && <p role="alert">{error}</p>}
      {draft && (
        <div className="unsaved" role="status">
          {conflict ? (
            <>
              <p>{error}. You are looking at your version.</p>
              <button
                type="button"
                onClick={() => {
                  setDraft(null);
                  setConflict(false);
                }}
              >
                Use the saved jobs
              </button>
              <button
                type="button"
                className="danger"
                disabled={busy}
                onClick={() => save(saved?.version ?? 0)}
              >
                Save mine instead
              </button>
            </>
          ) : (
            <>
              <p>Only you can see these jobs until you save them.</p>
              <button
                type="button"
                className="main"
                disabled={busy}
                onClick={() => save(draft.base)}
              >
                {busy ? 'Saving…' : 'Save jobs'}
              </button>
              <button type="button" className="quiet" onClick={() => setDraft(null)}>
                Discard
              </button>
            </>
          )}
        </div>
      )}
      {byBoss(jobs.jobs).map(({ boss, jobs: here }) => (
        <div key={boss}>
          <h4>{boss || 'Whole raid'}</h4>
          <ul>
            {here.map((job) => (
              <li key={job.id} className="job">
                <div>
                  {jobLabel(job)}
                  {job.tip && <p className="muted">{job.tip}</p>}
                  {editable && job.tonight && (
                    <button
                      type="button"
                      className="link"
                      aria-label={`Remove ${job.name}`}
                      onClick={() =>
                        edit({ ...jobs, jobs: jobs.jobs.filter((j) => j.id !== job.id) })
                      }
                    >
                      Remove
                    </button>
                  )}
                </div>
                <div className="places">
                  {jobPlaces(jobs, job, inRaid, away).map((place, i) => {
                    const person = place.id ? people.get(place.id) : undefined;
                    const able = members.filter((p) => canDo(job, p));
                    const others = members.filter((p) => !canDo(job, p));
                    const options = (from: Person[]) =>
                      byName(from).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}, {p.spec} {p.className}
                        </option>
                      ));
                    const label = job.count > 1 ? `${job.name}, person ${i + 1}` : job.name;
                    return (
                      // biome-ignore lint/suspicious/noArrayIndexKey: a place is its position
                      <div key={i}>
                        {editable ? (
                          <div className="place">
                            {job.inOrder && <span>{i + 1}.</span>}
                            <select
                              aria-label={label}
                              value={place.id ?? ''}
                              onChange={(e) => put(job, i, e.target.value || null)}
                            >
                              <option value="">Open</option>
                              {able.length > 0 && (
                                <optgroup label="Can do this">{options(able)}</optgroup>
                              )}
                              {others.length > 0 && (
                                <optgroup label="Others in this raid">{options(others)}</optgroup>
                              )}
                            </select>
                          </div>
                        ) : (
                          <>
                            {job.inOrder && `${i + 1}. `}
                            {person ? (
                              <span className={`name ${person.className?.toLowerCase() ?? ''}`}>
                                {person.name}
                              </span>
                            ) : (
                              <span className="open">Open</span>
                            )}
                          </>
                        )}
                        {editable &&
                          warnings(job, place).map((text) => (
                            <p key={text} className="tag">
                              {text}
                            </p>
                          ))}
                      </div>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
