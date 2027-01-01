import { expect, it } from 'vitest';
import {
  attendance,
  type DiscordPicks,
  discordNames,
  type NightRecord,
  type ServerMember,
  type Signup,
} from '../src/index.ts';

const person = (id: string, name: string, more: Partial<Signup> = {}): Signup => ({
  id,
  name,
  className: 'Warrior',
  spec: 'Fury',
  role: 'melee',
  status: 'going',
  order: 1,
  ...more,
});

const record = (day: number, signups: Signup[]): NightRecord => ({
  night: {
    id: `n${day}`,
    title: `Night ${day}`,
    startTime: `2027-01-0${day}T01:00:00.000Z`,
    status: 'finished',
    raids: [{ id: 'r1', typeId: 'hyjal-summit', name: 'Raid 1', size: 20 }],
    raided: { r1: signups.map((p) => p.id) },
  } as unknown as NightRecord['night'],
  signups,
  rosters: { slots: {}, benched: [] },
  known: [],
  filledIn: [],
  lockedSignups: [],
  sheets: [],
});

const member = (code: string, name: string, also: string[] = []): ServerMember => ({
  code,
  name,
  also,
});

const ORLA = person('aaaa', 'Orla');
const HAND = person('m111', 'Pike Reed', { manual: true });
const MEMBERS = [member('aaaa', 'Orla B'), member('bbbb', 'Pike', ['pikey'])];
const rows = (records: NightRecord[], picks: DiscordPicks = {}, members = MEMBERS) =>
  discordNames(records, [], {}, {}, picks, members);

it('matches signups exactly and offers a likely member for the rest', () => {
  const view = rows([record(1, [ORLA, HAND])]);
  expect(view.people).toMatchObject([
    { id: 'm111', state: 'unset', likely: { code: 'bbbb' }, automatic: false },
    { id: 'aaaa', state: 'exact', member: { name: 'Orla B' }, automatic: true },
  ]);
  expect(view.members).toMatchObject([
    { code: 'aaaa', taken: true },
    { code: 'bbbb', taken: false },
  ]);
});

it('offers nobody when two members could be meant', () => {
  const view = rows([record(1, [HAND])], {}, [member('b1', 'Pike'), member('b2', 'Pike')]);
  expect(view.people[0]?.likely).toBeNull();
});

it('keeps picks, and says who is not in the server now', () => {
  const night = record(1, [ORLA, HAND]);
  expect(rows([night], { m111: 'bbbb' }).people).toMatchObject([
    { state: 'exact' },
    { state: 'set', member: { name: 'Pike' } },
  ]);
  expect(rows([night], { m111: null }).people.map((p) => p.state)).toEqual(['exact', 'outside']);
  expect(rows([night], { m111: 'gone' }, []).people.map((p) => p.state)).toEqual(['left', 'left']);
});

it('lets a pick override an automatic match', () => {
  expect(rows([record(1, [ORLA])], { aaaa: 'bbbb' }).people).toMatchObject([
    { state: 'set', member: { name: 'Pike' }, automatic: true },
  ]);
  const both = [record(1, [ORLA]), record(2, [person('cccc', 'Wrong')])];
  expect(attendance(both, {}, null, { cccc: 'aaaa' }).players).toHaveLength(1);
});

it('gives one Attendance row to someone set to a member who also signed up', () => {
  const records = [record(1, [ORLA]), record(2, [HAND])];
  expect(attendance(records, {}, null).players).toHaveLength(2);
  const joined = attendance(records, {}, null, { m111: 'aaaa' }).players;
  expect(joined).toHaveLength(1);
  expect(Object.keys(joined[0]?.nights ?? {})).toHaveLength(2);
  expect(rows(records, { m111: 'aaaa' }).people).toHaveLength(1);
});
