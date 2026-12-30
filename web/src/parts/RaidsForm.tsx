import { RAID_TYPES, type Range, type Targets } from '@raid/shared';

/** One raid as it is being typed. The id is missing until the raid is saved. */
export interface RaidDraft {
  key: string;
  id?: string;
  typeId: string;
  name: string;
  sheetLink: string;
  /** Missing follows the night's start. Empty means the field was cleared, or is half typed. */
  startTime?: string;
  targets?: Targets;
}

let made = 0;
export const newRaid = (typeId: string, name: string): RaidDraft => {
  made += 1;
  return { key: `new-${made}`, typeId, name, sheetLink: '' };
};

/** Date fields work in the visitor's own time zone. */
export const toLocalInput = (iso?: string) => {
  if (!iso) return '';
  const date = new Date(iso);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
export const fromLocalInput = (value: string) =>
  value ? new Date(value).toISOString() : undefined;

export function RangeFields(props: { label: string; value: Range; onChange: (r: Range) => void }) {
  const { label, value, onChange } = props;
  return (
    <div className="range">
      <span>{label}</span>
      <input
        type="number"
        min={0}
        max={40}
        aria-label={`${label}, at least`}
        value={value.min}
        onChange={(e) => onChange({ ...value, min: Number(e.target.value) })}
      />
      <span className="muted">to</span>
      <input
        type="number"
        min={0}
        max={40}
        aria-label={`${label}, at most`}
        placeholder="any"
        value={value.max ?? ''}
        onChange={(e) =>
          onChange({ ...value, max: e.target.value === '' ? null : Number(e.target.value) })
        }
      />
    </div>
  );
}

export function RaidsForm(props: {
  raids: RaidDraft[];
  onChange: (raids: RaidDraft[]) => void;
  /** Hides the sheet links when the planner makes the sheet. */
  noSheets?: boolean;
  /** When the night starts, if known. Raids start then unless an officer says otherwise. */
  startTime?: string;
}) {
  const { raids, onChange, noSheets, startTime } = props;
  const change = (key: string, patch: Partial<RaidDraft>) =>
    onChange(raids.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  return (
    <div className="stack">
      <p className="muted">
        Thursday continues Tuesday’s raid of the same name, with the same people. Other nights are
        separate, unless they use the same softres.it sheet.
      </p>
      {raids.map((raid) => {
        const targets = raid.targets;
        return (
          <fieldset key={raid.key} className="raid-form">
            <legend className="hidden">{raid.name || 'Raid'}</legend>
            <label>
              Name
              <input
                required
                maxLength={40}
                value={raid.name}
                onChange={(e) => change(raid.key, { name: e.target.value })}
              />
            </label>
            <label>
              Where
              <select
                value={raid.typeId}
                onChange={(e) => change(raid.key, { typeId: e.target.value, targets: undefined })}
              >
                {RAID_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.size})
                  </option>
                ))}
              </select>
            </label>
            {!noSheets && (
              <label>
                softres.it link
                <input
                  value={raid.sheetLink}
                  placeholder="Leave empty if there is none"
                  onChange={(e) => change(raid.key, { sheetLink: e.target.value })}
                />
              </label>
            )}
            <label>
              Starts (your time)
              <input
                type="datetime-local"
                value={toLocalInput(raid.startTime ?? startTime)}
                onChange={(e) =>
                  change(raid.key, { startTime: fromLocalInput(e.target.value) ?? '' })
                }
              />
            </label>
            {targets && (
              <div className="ranges">
                <RangeFields
                  label="Tanks"
                  value={targets.tanks}
                  onChange={(tanks) => change(raid.key, { targets: { ...targets, tanks } })}
                />
                <RangeFields
                  label="Healers"
                  value={targets.healers}
                  onChange={(healers) => change(raid.key, { targets: { ...targets, healers } })}
                />
              </div>
            )}
            {raids.length > 1 && (
              <button
                type="button"
                className="quiet remove"
                onClick={() => onChange(raids.filter((r) => r.key !== raid.key))}
              >
                Remove {raid.name || 'raid'}
              </button>
            )}
          </fieldset>
        );
      })}
      {raids.length < 8 && (
        <button
          type="button"
          className="quiet start"
          onClick={() => {
            const last = raids.at(-1);
            const raid = newRaid(last?.typeId ?? 'hyjal-summit', `Raid ${raids.length + 1}`);
            onChange([
              ...raids,
              {
                ...raid,
                sheetLink: last?.sheetLink ?? '',
                startTime: startTime ? undefined : last?.startTime,
              },
            ]);
          }}
        >
          Add a raid
        </button>
      )}
    </div>
  );
}

export const toRaidInput = ({ key: _, startTime, ...raid }: RaidDraft) => ({
  ...raid,
  startTime: startTime || undefined,
});
