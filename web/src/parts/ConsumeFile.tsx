import { type ConsumeNight, combatLogReader, type FileRaid, type FoundLog } from '@raid/shared';
import { useState } from 'react';
import { messageOf } from '../api.ts';
import { plural, raidDate } from '../format.ts';

/** A raid can start late and end after midnight. */
const SAME_EVENING_MS = 14 * 3_600_000;

/** Reads the file in pieces, so a big one doesn't fill the memory or freeze the page. */
async function raidsIn(file: File, onPart: (share: number) => void): Promise<FileRaid[]> {
  const reader = combatLogReader();
  const parts = file.stream().getReader();
  const decoder = new TextDecoder();
  let rest = '';
  let done = 0;
  for (;;) {
    const part = await parts.read();
    if (part.done) break;
    done += part.value.length;
    const lines = (rest + decoder.decode(part.value, { stream: true })).split('\n');
    rest = lines.pop() ?? '';
    for (const line of lines) reader.add(line);
    onPart(done / file.size);
  }
  reader.add(rest);
  return reader.raids();
}

/** For officers, when Warcraft Logs has no report or doesn't answer. */
export function CombatLogFile(props: {
  /** The raid night on the page, if there is one. */
  night: ConsumeNight | null;
  onSave: (log: FoundLog) => Promise<boolean>;
  onOwn: (log: FoundLog) => Promise<boolean>;
  onDrop: (id: string) => Promise<void>;
}) {
  const { night, onSave, onOwn, onDrop } = props;
  const [open, setOpen] = useState(false);
  const [raids, setRaids] = useState<FileRaid[]>([]);
  const [picked, setPicked] = useState(0);
  const [reading, setReading] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const isTonight = (raid: FileRaid) =>
    night !== null &&
    Math.abs(Date.parse(raid.start) - Date.parse(night.startTime)) < SAME_EVENING_MS;

  const read = async (file: File | undefined) => {
    setRaids([]);
    setProblem('');
    if (!file) return;
    setReading(0);
    try {
      const found = await raidsIn(file, setReading);
      setRaids(found);
      setPicked(Math.max(0, found.findIndex(isTonight)));
      if (found.length === 0) {
        setProblem(
          'There are no bosses in this file. Pick one named WoWCombatLog with the date of the raid.',
        );
      }
    } catch (error) {
      setProblem(messageOf(error));
    }
    setReading(null);
  };
  const save = async (action: (log: FoundLog) => Promise<boolean>) => {
    const raid = raids[picked];
    if (!raid) return;
    setBusy(true);
    const done = await action(raid.log);
    setBusy(false);
    if (!done) return;
    setRaids([]);
    setOpen(false);
  };

  const raid = raids[picked];
  const saved = night?.logs.filter((log) => log.file) ?? [];
  const onNight = night && raid && (
    <button type="button" key="night" disabled={busy} onClick={() => save(onSave)}>
      Save it on {night.title}, {raidDate(night.startTime)}
    </button>
  );
  const onItsOwn = (
    <button type="button" key="own" disabled={busy} onClick={() => save(onOwn)}>
      Save it on its own
    </button>
  );
  return (
    <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>Use a combat log file{saved.length > 0 && ` (${saved.length})`}</summary>
      <div className="stack log-file">
        {saved.map((log) => (
          <div className="row" key={log.id}>
            <span>
              {log.title}, {plural(log.fights.length, 'pull')}
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await onDrop(log.id);
                setBusy(false);
              }}
            >
              Remove this file’s results
            </button>
          </div>
        ))}
        <label>
          Combat log file
          <input
            type="file"
            accept=".txt"
            disabled={reading !== null || busy}
            onChange={(e) => read(e.target.files?.[0])}
          />
        </label>
        <p className="muted">
          It is in the game’s folder, under _forever_\Logs. The Warcraft Logs uploader moves old
          ones to warcraftlogsarchive. The file stays on your computer. Only the results are saved,
          and everyone can see them.
        </p>
        {reading !== null && <p role="status">Reading… {Math.round(reading * 100)}%</p>}
        {problem && (
          <p className="warn" role="alert">
            {problem}
          </p>
        )}
        {raid && (
          <>
            <label>
              Raid in the file
              <select value={picked} onChange={(e) => setPicked(Number(e.target.value))}>
                {raids.map((r, i) => (
                  <option key={r.start} value={i}>
                    {r.log.title}, {raidDate(r.start)},{' '}
                    {plural(
                      r.log.fights.filter((f) => f.kill).length,
                      'boss killed',
                      'bosses killed',
                    )}
                  </option>
                ))}
              </select>
            </label>
            {night && !isTonight(raid) && (
              <p className="warn">This isn’t from the evening of the raid chosen above.</p>
            )}
            <div className="row">{isTonight(raid) ? [onNight, onItsOwn] : [onItsOwn, onNight]}</div>
          </>
        )}
      </div>
    </details>
  );
}
