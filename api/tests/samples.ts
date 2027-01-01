import { UserError } from '../src/errors.ts';
import type { Services } from '../src/services.ts';
import { MemoryStore } from '../src/storage/memory.ts';

/** Everything here is made up. The shapes match what Raid-Helper and softres.it send. */
export const KEY = 'made-up-officer-key';
export const EVENT = '900000000000000001';
export const SERVER = '700000000000000001';
export const discordId = (n: number) => String(800000000000000000n + BigInt(n));

export interface FakeSignup {
  n: number;
  name: string;
  spec?: string;
  as?: string;
}

const ROLE_OF: Record<string, string> = {
  Protection: 'Tank',
  Protection1: 'Tank',
  Holy1: 'Healer',
  Restoration1: 'Healer',
  Fire: 'Ranged',
  Marksmanship: 'Ranged',
};

export const eventJson = (signups: FakeSignup[]) =>
  JSON.stringify({
    id: EVENT,
    title: 'Test Hyjal',
    channelId: EVENT,
    startTime: 1799197200,
    serverId: SERVER,
    leaderId: discordId(99),
    templateId: 'wowforever',
    signUps: signups.map((s, i) => ({
      id: i + 1,
      userId: discordId(s.n),
      name: s.name,
      className: s.as ?? ROLE_OF[s.spec ?? 'Fury'] ?? 'Melee',
      specName: s.spec ?? 'Fury',
      position: i + 1,
      status: 'primary',
    })),
  });

export const CSV_HEAD = 'Item,ItemId,From,Name,DiscordId,DiscordUsername,Class,Spec,Note,Date,Plus';

export const csv = (rows: { n?: number; name: string; item?: string; itemId?: number }[]) =>
  [
    CSV_HEAD,
    ...rows.map(
      (r) =>
        `"${r.item ?? 'Test Blade'}",${r.itemId ?? 101},"Test Boss",${r.name},` +
        `${r.n ? discordId(r.n) : ''},${r.n ? `secret_user_${r.n}` : ''},Warrior,Fury,"a ""note"", here",2027-01-05,0`,
    ),
  ].join('\n');

export interface World {
  services: Services;
  event: string;
  sheet: string;
  down: boolean;
  /** What the pretend Wowhead says about an item, by number. */
  items: Record<string, string>;
  reads: string[];
  clock: Date;
  /** What the pretend Google Sheet holds, by tab owner. */
  tabs: Map<string, { title: string; rows: (string | number)[][]; notes: Record<string, string> }>;
}

export function world(signups: FakeSignup[] = [], sheet = CSV_HEAD): World {
  const w: World = {
    event: eventJson(signups),
    sheet,
    down: false,
    items: {},
    reads: [],
    clock: new Date('2027-01-05T12:00:00Z'),
    tabs: new Map(),
    services: undefined as unknown as Services,
  };
  w.services = {
    store: new MemoryStore(),
    raidHelper: null,
    discord: null,
    warcraftLogs: null,
    discordBot: null,
    icons: async () => null,
    get: async (url) => {
      w.reads.push(url);
      if (w.down) throw new UserError(502, 'the site did not answer');
      if (url.includes('wowhead')) {
        const item = w.items[url.split('/').at(-1) ?? ''];
        if (!item) throw new UserError(404, 'Wowhead has nothing at that link');
        return item;
      }
      return url.includes('raid-helper') ? w.event : w.sheet;
    },
    google: {
      email: 'planner@example.com',
      name: async () => {
        if (w.down) throw new UserError(502, 'Google did not answer');
        return 'Test sheet';
      },
      readNotes: async (_, owner) => {
        if (w.down) throw new UserError(502, 'Google did not answer');
        return Object.entries(w.tabs.get(owner)?.notes ?? {}).map(([id, note]) => ({ id, note }));
      },
      writeTab: async (_, owner, title, rows, changes) => {
        if (w.down) throw new UserError(502, 'Google did not answer');
        const old = w.tabs.get(owner)?.notes ?? {};
        const people = rows.slice(1).map((r) => String(r.at(-1)));
        const notes = { ...old, ...Object.fromEntries(people.map((p) => [p, old[p] ?? ''])) };
        for (const [id, { seen, text }] of Object.entries(changes)) {
          if (id in notes && (!(id in old) || seen.includes(old[id] ?? ''))) notes[id] = text;
        }
        w.tabs.set(owner, { title, rows, notes });
      },
      writeList: async (_, owner, title, rows) => {
        if (w.down) throw new UserError(502, 'Google did not answer');
        w.tabs.set(owner, { title, rows, notes: {} });
      },
    },
    scheduleKey: undefined,
    now: () => w.clock,
    firstOfficerKey: KEY,
    log: (error) => {
      throw error;
    },
  };
  return w;
}
