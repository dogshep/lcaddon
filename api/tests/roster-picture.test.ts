import { expect, it, vi } from 'vitest';
import { connectIcons, drawJobs, drawRosters } from '../src/setup/roster-picture.ts';

const raid = (people: { name: string; icon: { id: string } | null }[]) => ({
  title: 'Test',
  status: '',
  sheets: [],
  raids: [
    {
      name: 'Raid 1',
      about: '8:00 PM Eastern, 1 of 20',
      pugs: null,
      groups: [
        {
          name: 'Group 1',
          people: people.map((p) => ({ ...p, className: null, spec: null, reserved: false })),
          open: 5 - people.length,
        },
      ],
    },
  ],
});
const width = (png: Uint8Array) => Buffer.from(png).readUInt32BE(16);

it('draws names of any length and alphabet, even when no icon loads', async () => {
  const names = ['w'.repeat(40), 'Ælfwynn', 'Иван', '\u{1f43a}', '王'];
  const people = names.map((name) => ({ name, icon: { id: '1' } }));
  expect(width(await drawRosters(raid(people), async () => null))).toBe(1000);
});

it('draws a raid without anyone in it', async () => {
  const empty = raid([]);
  empty.raids = empty.raids.map((r) => ({ ...r, groups: [] }));
  expect(width(await drawRosters(empty, async () => null))).toBe(1000);
});

it('draws many long jobs, with open places and without a tip', async () => {
  const long = 'w'.repeat(60);
  const person = { name: long, className: null, spec: null, icon: null };
  const job = { name: long, tip: `${long} `.repeat(5), inOrder: true, people: [person, null] };
  const bosses = Array.from({ length: 12 }, () => ({
    name: long,
    jobs: [job, { ...job, tip: '', inOrder: false }],
  }));
  const png = await drawJobs({ title: '', raids: [{ name: long, bosses }] }, async () => null);
  expect(width(png)).toBe(1000);
});

it('reads each icon once, and tries again after a failure', async () => {
  const replies = [new Response('', { status: 500 }), new Response(new Uint8Array([7]))];
  const send = vi.fn<typeof fetch>(async () => replies.shift() ?? new Response(''));
  const read = connectIcons(send);
  expect(await read({ id: '1' })).toBeNull();
  expect(await read({ id: '1' })).toEqual(new Uint8Array([7]));
  expect(await read({ id: '1' })).toEqual(new Uint8Array([7]));
  expect(send).toHaveBeenCalledTimes(2);
});
