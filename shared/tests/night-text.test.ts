import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { inGameName, type Night, nightText, type Signup } from '../src/index.ts';
import { reserve, START } from './people.ts';

const signup = (id: string, className: Signup['className'], spec: string, role: Signup['role']) =>
  ({ id, name: id, className, spec, role, status: 'going', order: 0 }) satisfies Signup;

const raid = (id: string, name: string) => ({
  id,
  typeId: 'hyjal-summit',
  name,
  size: 20,
  startTime: START,
  sheetId: 'abc123',
  targets: { tanks: { min: 2, max: 3 }, healers: { min: 4, max: 5 }, buffs: [] },
});

const night: Night = {
  id: 'n-123',
  title: 'Hyjal Summit',
  startTime: START,
  eventId: null,
  status: 'open',
  raids: [raid('a', 'Raid; 1'), raid('b', 'Raid 2')],
};
const at = (id: string) => ({ id, pinned: false });
const by = (itemId: number, character: string, playerId: string | null = null) => ({
  ...reserve(itemId),
  character,
  playerId,
});
const view = {
  night,
  signups: [
    signup('moro', 'Druid', 'Guardian', 'tank'),
    signup('sela', 'Priest', 'Holy', 'healer'),
    signup('Kev', 'Mage', 'Frost', 'ranged'),
    signup('tarn', 'Warrior', 'Protection', 'tank'),
    signup('wisp', 'Mage', 'Fire', 'ranged'),
    { ...signup('gone', 'Rogue', 'Combat', 'melee'), status: 'absent' as const },
  ],
  gone: [],
  rosters: {
    slots: { a: [at('moro'), null, at('sela'), null, null, at('Kev')], b: [at('tarn')] },
    benched: ['wisp'],
  },
  sheets: [
    {
      id: 'abc123',
      reserves: [
        by(278932, 'Moro Dawnhoof', 'moro'),
        by(278932, 'Tarn Oxblood', 'tarn'),
        by(278992, 'Élan Brightmane'),
      ],
      refreshedAt: '2027-01-05T23:12:00.000Z',
      source: 'auto' as const,
      error: null,
    },
  ],
  matches: {},
  jobs: {
    a: {
      version: 1,
      jobs: [
        {
          id: 'kick',
          boss: 'Kathris',
          name: 'Interrupt; Shriek',
          need: 'interrupt',
          prefer: null,
          count: 3,
          inOrder: true,
          mark: 'Skull' as const,
          tip: 'Call your turn',
        },
        {
          id: 'pull',
          boss: '',
          name: 'Pull trash',
          need: null,
          prefer: null,
          count: 1,
          inOrder: false,
          mark: null,
          tip: '',
        },
      ],
      // Tarn moved to the other raid after the jobs were saved.
      people: { kick: ['Kev', 'tarn', 'sela'], pull: ['moro'] },
    },
  },
};
const names = { sela: 'Sela Ashwind', wisp: 'Wisp Emberfall' };

describe('text for the addon', () => {
  it('matches the sample that the addon is tested with', () => {
    const sample = readFileSync(new URL('./night-sample.txt', import.meta.url), 'utf8');
    expect(nightText(view, names, new Date('2027-01-05T23:15:00.000Z'))).toBe(sample);
  });

  it('prefers the name an officer entered, and wants both names from softres.it', () => {
    const person = { ...signup('x', 'Mage', 'Fire', 'ranged'), reserves: [] };
    expect(inGameName({ ...person, character: 'Xan Reed' }, { x: 'Xan Reeds' })).toBe('Xan Reeds');
    expect(inGameName({ ...person, character: ' Xan  Reed ' }, {})).toBe('Xan Reed');
    expect(inGameName({ ...person, character: 'Xan' }, {})).toBeNull();
    expect(inGameName({ ...person, character: null }, {})).toBeNull();
  });
});
