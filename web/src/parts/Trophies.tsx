import { byGame, GAMES, type TrophiesView } from '@raid/shared';
import { useEffect, useState } from 'react';
import { ApiError, api, messageOf } from '../api.ts';
import { type Field, ListEditor } from './ListEditor.tsx';

const FIELDS: Field[] = [
  { key: 'game', label: 'Game', options: GAMES },
  {
    key: 'title',
    label: 'What the guild did',
    hint: 'Such as Molten Core speed run',
    maxLength: 80,
  },
  { key: 'result', label: 'Time or rank', hint: 'Such as 45:06 or World 43', maxLength: 20 },
  {
    key: 'detail',
    label: 'More (optional)',
    hint: 'Such as Realm 4',
    maxLength: 80,
    optional: true,
  },
  { key: 'month', label: 'Month (optional)', hint: '2024-06', type: 'month', optional: true },
  {
    key: 'url',
    label: 'Log link (optional)',
    hint: 'https://…',
    maxLength: 300,
    type: 'url',
    optional: true,
  },
];

const gameName = (id: string | undefined) => GAMES.find((g) => g.id === id)?.name ?? '';

/** Fills the trophy case on the home page. */
export function Trophies() {
  const [view, setView] = useState<TrophiesView | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api<TrophiesView>('GET', 'trophies').then(setView, (e) => setError(messageOf(e)));
  }, []);

  return (
    <section className="panel stack" aria-label="Trophy case">
      <h2>Trophy case</h2>
      <p className="muted">Speed runs and ranks for the home page, grouped by game.</p>
      {error && <p role="alert">{error}</p>}
      {view && (
        <ListEditor
          items={byGame(view.trophies)
            .flatMap((g) => g.trophies)
            .map((t) => ({
              ...t,
              detail: t.detail ?? '',
              month: t.month ?? '',
              url: t.url ?? '',
            }))}
          fields={FIELDS}
          one="trophy"
          max={60}
          nameOf={(t) => `${t.title}, ${t.result} (${gameName(t.game)})`}
          groupOf={(t) => t.game ?? ''}
          onSave={async (items) => {
            const trophies = items.map((t) => ({
              ...t,
              detail: t.detail || null,
              month: t.month || null,
              url: t.url || null,
            }));
            try {
              setView(
                await api<TrophiesView>('PUT', 'trophies', { version: view.version, trophies }),
              );
            } catch (problem) {
              if (problem instanceof ApiError && problem.status === 409) {
                setView(await api<TrophiesView>('GET', 'trophies'));
                throw new Error(
                  'Another officer just changed the trophies. Check them and try again.',
                );
              }
              throw problem;
            }
          }}
        />
      )}
    </section>
  );
}
