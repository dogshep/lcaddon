import type { NightView, SeenAtKills } from '@raid/shared';
import { useState } from 'react';
import { messageOf } from '../api.ts';
import { plural } from '../format.ts';

/** What the addon saw in one raid. */
export interface Seen extends SeenAtKills {
  bosses: string[];
}

/** Takes the text of Copy loot and says what it changed in the ticks below it. */
export function FromAddon(props: {
  raids: NightView['night']['raids'];
  seen: Map<string, Seen>;
  nameOf: (id: string) => string;
  /** Throws what is wrong with the text. */
  onText: (text: string) => void;
}) {
  const { raids, seen, nameOf } = props;
  const [text, setText] = useState('');
  const [problem, setProblem] = useState('');
  const list = (ids: string[]) => ids.map(nameOf).join(', ');
  return (
    <details>
      <summary>Fill in from the addon</summary>
      <div className="stack">
        <p>
          In the game, type <strong>/lc loot copy</strong> and copy all of the text. It is the same
          text as for the loot. Everyone the addon saw at a boss kill gets a tick. Check the names
          before you save. Each raid has its own text, so paste them one after the other.
        </p>
        <label>
          Text from the addon
          <textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        {problem && (
          <p className="problem" role="alert">
            {problem}
          </p>
        )}
        <div className="row">
          <button
            type="button"
            disabled={!text.trim()}
            onClick={() => {
              try {
                props.onText(text);
                setProblem('');
                setText('');
              } catch (error) {
                setProblem(messageOf(error));
              }
            }}
          >
            Tick who was there
          </button>
        </div>
        {raids.map((r) => {
          const s = seen.get(r.id);
          if (!s) return null;
          return (
            <div key={r.id} role="status">
              <p>
                <strong>{r.name}:</strong>{' '}
                {plural(s.came.length + s.strangers.length, 'person', 'people')} seen at{' '}
                {s.bosses.join(', ')}.
              </p>
              <ul>
                {s.missed.length > 0 && <li>Not seen, so cleared: {list(s.missed)}</li>}
                {s.strangers.length > 0 && (
                  <li>
                    Not known here: {s.strangers.join(', ')}. Pick them under Someone filled in, if
                    they are listed.
                  </li>
                )}
                {s.unsure.length > 0 && (
                  <li>
                    Left as they were, because their in-game name isn’t known: {list(s.unsure)}
                  </li>
                )}
              </ul>
            </div>
          );
        })}
      </div>
    </details>
  );
}
