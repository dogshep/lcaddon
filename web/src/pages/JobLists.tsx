import { ABILITIES, byBoss, type Job, type JobList, jobLabel, RAID_TYPES } from '@raid/shared';
import { useEffect, useState } from 'react';
import { ApiError, api, messageOf } from '../api.ts';
import { plural } from '../format.ts';
import { JobForm } from '../parts/JobForm.tsx';

const about = (job: Job) =>
  [
    ABILITIES.find((a) => a.id === job.need)?.name ?? 'Anyone',
    plural(job.count, 'person', 'people'),
    job.inOrder && 'in turns',
    job.tip,
  ]
    .filter(Boolean)
    .join(', ');

/** The usual jobs of one kind of raid. */
function ListEditor(props: { list: JobList; onSaved: (lists: JobList[]) => void }) {
  const { list, onSaved } = props;
  const name = RAID_TYPES.find((t) => t.id === list.typeId)?.name ?? list.typeId;
  const [draft, setDraft] = useState<{ jobs: Job[]; version: string | null } | null>(null);
  const [editing, setEditing] = useState<Job | 'new' | null>(null);
  const [lastBoss, setLastBoss] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const jobs = draft?.jobs ?? list.jobs;
  const groups = byBoss(jobs);
  const outdated = draft !== null && draft.version !== list.version;

  useEffect(() => {
    if (!draft) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [draft]);

  // Kept together by boss, so moving a job up or down never jumps over a hidden one.
  const edit = (next: Job[]) =>
    setDraft({
      jobs: byBoss(next).flatMap((g) => g.jobs),
      version: draft ? draft.version : list.version,
    });

  async function save(on: boolean, saved: Job[], version: string | null) {
    setBusy(true);
    setError('');
    try {
      onSaved(await api<JobList[]>('PUT', `jobs/${list.typeId}`, { version, on, jobs: saved }));
      return true;
    } catch (problem) {
      setError(messageOf(problem));
      // Shows their version if this one is discarded, and offers to replace it.
      if (problem instanceof ApiError && problem.status === 409) {
        await api<JobList[]>('GET', 'jobs').then(onSaved, () => {});
      }
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** Swaps two neighbours in a list. */
  const swap = <T,>(items: T[], i: number, by: number) => {
    const next = [...items];
    const [moved] = next.splice(i, 1);
    if (moved !== undefined) next.splice(i + by, 0, moved);
    return next;
  };

  const form = (job?: Job) => (
    <JobForm
      job={job}
      boss={lastBoss}
      bosses={groups.map((g) => g.boss)}
      onCancel={() => setEditing(null)}
      onSave={(next) => {
        edit(job ? jobs.map((j) => (j.id === next.id ? next : j)) : [...jobs, next]);
        setLastBoss(next.boss);
        setEditing(null);
      }}
    />
  );

  return (
    <section className="panel stack" aria-label={name}>
      <div className="top">
        <h2>{name}</h2>
        <div className="row">
          <span className="muted" role="status">
            {list.on ? 'On' : 'Off'}
          </span>
          <button
            type="button"
            disabled={busy || draft !== null}
            onClick={() => save(!list.on, list.jobs, list.version)}
          >
            {list.on ? 'Turn off' : 'Turn on'}
          </button>
        </div>
      </div>
      {jobs.length === 0 && <p className="muted">No jobs yet.</p>}
      {groups.map(({ boss, jobs: here }, g) => (
        <div key={boss}>
          <div className="row">
            <h3>{boss || 'Whole raid'}</h3>
            {[
              { by: -1, word: 'up', off: g === 0 },
              { by: 1, word: 'down', off: g === groups.length - 1 },
            ].map(({ by, word, off }) => (
              <button
                key={word}
                type="button"
                className="link"
                aria-label={`Move ${boss || 'Whole raid'} ${word}`}
                hidden={off}
                onClick={() => edit(swap(groups, g, by).flatMap((x) => x.jobs))}
              >
                Move {word}
              </button>
            ))}
          </div>
          <ul className="job-list">
            {here.map((job, i) =>
              editing !== null && editing !== 'new' && editing.id === job.id ? (
                <li key={job.id}>{form(job)}</li>
              ) : (
                <li key={job.id}>
                  <div>
                    <strong>{jobLabel(job)}</strong>
                    <p className="muted">{about(job)}</p>
                  </div>
                  <div className="row">
                    {i > 0 && (
                      <button
                        type="button"
                        aria-label={`Move ${job.name} up`}
                        onClick={() =>
                          edit(
                            groups.flatMap((x) => (x.boss === boss ? swap(here, i, -1) : x.jobs)),
                          )
                        }
                      >
                        Up
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`Change ${job.name}`}
                      onClick={() => setEditing(job)}
                    >
                      Change
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${job.name}`}
                      onClick={() => edit(jobs.filter((j) => j.id !== job.id))}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ),
            )}
          </ul>
        </div>
      ))}
      {editing === 'new' ? (
        form()
      ) : (
        <button type="button" className="start" onClick={() => setEditing('new')}>
          Add a job
        </button>
      )}
      {error && !outdated && <p role="alert">{error}</p>}
      {draft && (
        <div className="unsaved" role="status">
          <p>
            {outdated
              ? 'Another officer changed this list while you were editing. You are looking at yours.'
              : 'These changes are not saved yet.'}
          </p>
          <button
            type="button"
            className={outdated ? 'danger' : 'main'}
            disabled={busy}
            onClick={async () => {
              if (await save(list.on, draft.jobs, list.version)) setDraft(null);
            }}
          >
            {busy ? 'Saving…' : outdated ? 'Replace theirs with mine' : 'Save job list'}
          </button>
          <button
            type="button"
            className="quiet"
            onClick={() => {
              setDraft(null);
              setError('');
            }}
          >
            Discard
          </button>
        </div>
      )}
    </section>
  );
}

export function JobListsPage() {
  const [lists, setLists] = useState<JobList[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<JobList[]>('GET', 'jobs').then(setLists, (problem) => setError(messageOf(problem)));
  }, []);

  return (
    <main className="narrow">
      <header className="top">
        <h1>Job lists</h1>
        <a href="/raids">All raid nights</a>
      </header>
      <p>
        List the jobs a raid always needs, such as who sheeps what. On each raid night, the planner
        picks people for them from the rosters. Raiders can read job names and instructions.
      </p>
      {error && <p role="alert">{error}</p>}
      {!lists && !error && <p className="muted">Loading…</p>}
      {lists?.map((list) => (
        <ListEditor key={list.typeId} list={list} onSaved={setLists} />
      ))}
    </main>
  );
}
