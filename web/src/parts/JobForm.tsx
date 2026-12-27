import { ABILITIES, CLASS_NAMES, type Job, MARKS } from '@raid/shared';
import { type FormEvent, useId, useState } from 'react';

const newJob = (boss: string): Job => ({
  id: crypto.randomUUID(),
  boss,
  name: '',
  need: null,
  prefer: null,
  count: 1,
  inOrder: false,
  mark: null,
  tip: '',
});

const ROLES = [
  ['tank', 'Tanks'],
  ['healer', 'Healers'],
  ['melee', 'Melee'],
  ['ranged', 'Ranged'],
] as const;

/** Adds a job, or changes the one it is given. */
export function JobForm(props: {
  job?: Job;
  /** Filled in for a new job, because jobs are usually added boss by boss. */
  boss?: string;
  bosses: string[];
  onSave: (job: Job) => void;
  onCancel: () => void;
}) {
  const { bosses, onSave, onCancel } = props;
  const [job, setJob] = useState<Job>(() => props.job ?? newJob(props.boss ?? ''));
  const listId = useId();
  const set = (change: Partial<Job>) => setJob({ ...job, ...change });

  function submit(e: FormEvent) {
    e.preventDefault();
    onSave({ ...job, boss: job.boss.trim(), name: job.name.trim(), tip: job.tip.trim() });
  }

  return (
    <form className="job-form" onSubmit={submit} aria-label={props.job ? 'Change job' : 'New job'}>
      <label>
        Boss
        <input
          list={listId}
          maxLength={60}
          placeholder="Empty for the whole raid"
          value={job.boss}
          onChange={(e) => set({ boss: e.target.value })}
        />
        <datalist id={listId}>
          {bosses.filter(Boolean).map((b) => (
            <option key={b} value={b} />
          ))}
        </datalist>
      </label>
      <label>
        Job
        <input
          required
          pattern=".*\S.*"
          title="Name the job"
          maxLength={60}
          placeholder="Such as Sheep the left add"
          value={job.name}
          onChange={(e) => set({ name: e.target.value })}
        />
      </label>
      <label>
        What it needs
        <select value={job.need ?? ''} onChange={(e) => set({ need: e.target.value || null })}>
          <option value="">Anyone</option>
          {ABILITIES.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        How many people
        <select value={job.count} onChange={(e) => set({ count: Number(e.target.value) })}>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <label>
        Try first
        <select
          value={job.prefer ?? ''}
          onChange={(e) => set({ prefer: (e.target.value || null) as Job['prefer'] })}
        >
          <option value="">No preference</option>
          {ROLES.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
          {CLASS_NAMES.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <label>
        Raid mark
        <select
          value={job.mark ?? ''}
          onChange={(e) => set({ mark: (e.target.value || null) as Job['mark'] })}
        >
          <option value="">None</option>
          {MARKS.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <label>
        Instruction
        <input
          maxLength={120}
          placeholder="Raiders see this"
          value={job.tip}
          onChange={(e) => set({ tip: e.target.value })}
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={job.inOrder}
          onChange={(e) => set({ inOrder: e.target.checked })}
        />
        People take turns
      </label>
      <div className="row">
        <button type="submit" className="main">
          {props.job ? 'Change job' : 'Add job'}
        </button>
        <button type="button" className="quiet" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
