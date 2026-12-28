import type { Person } from '@raid/shared';
import { afterEach, expect, test, vi } from 'vitest';
import { findYou, readYou, saveYou } from '../src/you.ts';

const person = (id: string, name: string, character: string | null = null) =>
  ({ id, name, character }) as Person;
const aldo = { id: 'a', name: 'Aldo' };

afterEach(() => vi.unstubAllGlobals());

test('a browser remembers who it belongs to until told otherwise', () => {
  const kept = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => kept.set(key, value),
    removeItem: (key: string) => kept.delete(key),
  });
  expect(readYou()).toBeNull();
  saveYou(aldo);
  expect(readYou()).toEqual(aldo);
  saveYou(null);
  expect(readYou()).toBeNull();
  kept.set('you', 'not what we saved');
  expect(readYou()).toBeNull();
});

test('a browser that cannot remember still works', () => {
  const refuse = () => {
    throw new Error('blocked');
  };
  vi.stubGlobal('localStorage', { getItem: refuse, setItem: refuse, removeItem: refuse });
  expect(readYou()).toBeNull();
  expect(() => saveYou(aldo)).not.toThrow();
});

test('someone is found by id, or by name on a night where they have another id', () => {
  expect(findYou(aldo, [person('b', 'Aldo'), person('a', 'Aldo the Brave')])).toHaveLength(1);
  expect(findYou(aldo, [person('b', 'aldo')])[0]?.id).toBe('b');
  expect(findYou(aldo, [person('b', 'Al', 'Aldo'), person('c', 'Aldo')])).toHaveLength(2);
  expect(findYou(aldo, [person('b', 'Aldous')])).toEqual([]);
});
