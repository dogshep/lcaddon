import {
  type Consume,
  consumesFor,
  itemName,
  RAID_HELPER_SPECS,
  spellOf,
  WEAPON_ENCHANTS,
  WELL_FED_NAME,
} from '@raid/shared';
import type { Fetcher } from '../imports/fetch.ts';
import type { WarcraftLogs } from '../imports/warcraft-logs.ts';
import type { DiscordBot } from '../setup/discord-bot.ts';
import type { DiscordWebhook } from '../setup/discord-webhook.ts';
import type { RaidHelper } from '../setup/raid-helper-api.ts';

/** Made-up people in the formats the two sites send, for trying the page without real data. */
const NAMES =
  'Aldo Bree Cato Dune Esme Finn Gwen Hugo Iris Jude Kira Liam Mona Nico Opal Pia Quin Rhea Seth Tess Uma Vito Wren Xena Yuri Zara Bram Cleo'.split(
    ' ',
  );
const SPECS =
  'Protection Protection1 Guardian Protection Holy Holy1 Restoration Restoration1 Discipline Holy1 Restoration1 Holy Fury Arms Combat Combat Enhancement Feral Retribution Fury Fire Frost Affliction Destruction Marksmanship Beastmastery Shadow Balance'.split(
    ' ',
  );
const ITEMS = [
  'Helm of the Test Tier',
  'Gloves of the Test Tier',
  'Practice Sword',
  'Cloak of Examples',
  'Sample Band',
  'Placeholder Trinket',
  'Demo Leggings',
];
const ROLE_CLASS = { tank: 'Tank', healer: 'Healer', melee: 'Melee', ranged: 'Ranged' };

const discordId = (i: number) => String(800000000000000000n + BigInt(i));

/** What pretend signups say in Discord, by event. */
const posted = new Map<string, { description: string; softresId?: string }>();

/** The last digits of the event ID add days, so `…03` is three days after `…00`. */
const event = (url: string) =>
  JSON.stringify({
    ...posted.get(url.split('/').at(-1) ?? ''),
    title: 'Hyjal Summit (made-up people)',
    channelId: '710000000000000009',
    serverId: '700000000000000001',
    templateId: 'wowforever',
    leaderId: discordId(0),
    startTime: Math.floor(Date.UTC(2027, 0, 6 + Number(url.slice(-2)), 1) / 1000),
    signUps: NAMES.map((name, i) => {
      const spec = SPECS[i] ?? '';
      const role = RAID_HELPER_SPECS[spec]?.role ?? 'melee';
      return {
        userId: discordId(i),
        name,
        className: i === 19 ? 'Tentative' : i === 23 ? 'Late' : ROLE_CLASS[role],
        specName: spec,
        position: i + 1,
        status: 'primary',
      };
    }),
  });

const sheet = () => {
  const rows = NAMES.flatMap((name, i) => {
    if (i === 9 || i === 20) return [];
    const info = RAID_HELPER_SPECS[SPECS[i] ?? ''];
    // One person reserved without Discord under a different name, so an officer has to match them.
    const id = i === 5 ? '' : discordId(i);
    const character = i === 5 ? 'Finnabar' : name;
    return [i % ITEMS.length, (i + 1 + (i % 3)) % ITEMS.length].map(
      (item) =>
        `"${ITEMS[item]}",${900 + item},"Test Boss",${character},${id},,${info?.className},${info?.spec},,2027-01-04,0`,
    );
  });
  return [
    'Item,ItemId,From,Name,DiscordId,DiscordUsername,Class,Spec,Note,Date,Plus',
    ...rows,
  ].join('\n');
};

/** Items from 910 on are in no list, so only Wowhead knows their names. */
const item = (id: number) =>
  JSON.stringify({
    name: ITEMS[id - 900] ?? (itemName(id) || `Looked-up Item ${id}`),
    quality: id % 2 === 0 ? 4 : 3,
    icon: 'inv_misc_questionmark',
  });

export const readSample: Fetcher = async (url) =>
  url.includes('raid-helper')
    ? event(url)
    : url.startsWith('https://nether.wowhead.com/')
      ? item(Number(url.split('/').at(-1)))
      : sheet();

/** Pretends to post a signup. Nothing leaves your computer. */
export const sampleRaidHelper: RaidHelper = async (method, path, options) => {
  if (method === 'GET') return { status: 200, text: '{"postedEvents":[]}' };
  const id =
    method === 'PATCH'
      ? (path.split('/').at(-1) ?? '')
      : String(900000000000001000n + BigInt(posted.size * 100));
  const { description, softres } = (options?.body ?? {}) as {
    description?: string;
    softres?: object;
  };
  const event = {
    ...(posted.get(id) ?? { description: '' }),
    ...(description !== undefined && { description }),
    ...(softres && { softresId: 'Ab12Cd34' }),
  };
  posted.set(id, event);
  return { status: 200, text: JSON.stringify({ status: 'success', event: { id, ...event } }) };
};

/** Pretends to post rosters. Nothing leaves your computer. */
export const sampleDiscord: DiscordWebhook = {
  id: '720000000000000001',
  call: async (method) => ({
    status: 200,
    text: JSON.stringify(
      method === 'GET'
        ? { channel_id: '710000000000000001', guild_id: '700000000000000001' }
        : { id: '730000000000000001', channel_id: '710000000000000009' },
    ),
  }),
};

export const REMINDER_ROLE = '750000000000000001';

/** A made-up server. Aldo answers every signup, and the other two with the role never do. */
export function sampleDiscordBot(): DiscordBot {
  const member = (i: number, name: string, roles = [REMINDER_ROLE]) => ({
    user: { id: discordId(i), username: name },
    roles,
  });
  const members = [
    member(0, 'Aldo'),
    member(90, 'Newby'),
    member(91, 'Shy'),
    member(92, 'Visitor', []),
  ];
  const roles = [
    { id: REMINDER_ROLE, name: 'ForeverRaider', position: 1 },
    { id: '700000000000000001', name: '@everyone', position: 0 },
  ];
  const reply = (body: unknown) => ({ status: 200, text: JSON.stringify(body) });
  return {
    call: async (method, path) => {
      if (method === 'POST') return reply({ id: '760000000000000001' });
      return reply(path.endsWith('/roles') ? roles : members);
    },
  };
}

const BOSSES = ['First Test Boss', 'Second Test Boss', 'Third Test Boss'];
/** The third try at the second boss was the kill. */
const PULLS = [0, 1, 1, 1, 2].map((boss, i, all) => ({ boss, kill: all[i + 1] !== boss }));
const RAIDERS = NAMES.slice(0, 20).map((name, i) => {
  const info = RAID_HELPER_SPECS[SPECS[i] ?? ''];
  return { id: i + 1, name, className: info?.className ?? '', spec: info?.spec ?? '' };
});

/** What each made-up raider brought. A few forgot something. */
function brought({ id, className, spec }: (typeof RAIDERS)[number], pull: number) {
  const list = consumesFor(className, spec);
  const firsts = (list?.elixirs ?? []).flatMap((g) => g.any.slice(0, 1));
  const flask: Consume[] = id === 13 ? [] : id === 15 ? ['Flask of Chromatic Resistance'] : [];
  if (flask.length === 0 && id !== 13) flask.push(list?.flask[0] ?? 'Flask of the Titans');
  const lostFlask = id === 9 && pull > 1;
  const oil = Object.entries(WEAPON_ENCHANTS).find(([, name]) => name === list?.weapon[0])?.[0];
  return {
    auras: [
      ...[...(lostFlask ? [] : flask), ...(id === 14 ? [] : firsts)].map((name) => ({
        ability: spellOf(name),
        name,
      })),
      ...(id === 7 ? [] : [{ ability: 990001, name: WELL_FED_NAME }]),
      { ability: 990002, name: 'A class buff' },
    ],
    gear: [{ temporaryEnchant: id % 4 === 0 ? 0 : Number(oil ?? 0) }],
    potion: id % 5 === 0 ? null : (list?.potion[0] ?? null),
  };
}

/** A made-up report of the first of the sample nights, in the form Warcraft Logs answers. */
export const sampleWarcraftLogs: WarcraftLogs = async (_site, query, variables) => {
  const span = 300_000;
  const events = (each: (r: (typeof RAIDERS)[number], pull: number) => object | null) =>
    PULLS.flatMap((_, pull) =>
      RAIDERS.flatMap((r) => {
        const event = each(r, pull);
        return event ? [{ timestamp: pull * span, fight: pull + 1, sourceID: r.id, ...event }] : [];
      }),
    );
  const eventsOf = () => {
    if (query.includes('dataType: CombatantInfo')) {
      return events((r, pull) => {
        const { auras, gear } = brought(r, pull);
        return { type: 'combatantinfo', auras, gear };
      });
    }
    if (query.includes('dataType: Buffs')) return [];
    // Without fights it asks for the mana potions and runes of the whole raid.
    if (variables.fights === null) {
      const drunk = (sourceID: number, spell: number, timestamp: number) => ({
        type: 'cast',
        sourceID,
        abilityGameID: spell,
        timestamp,
      });
      const [potion, rune] = [spellOf('Major Mana Potion'), spellOf('Dark Rune')];
      return RAIDERS.filter((r) => r.className === 'Priest').flatMap((r) => [
        drunk(r.id, potion, 10_000),
        drunk(r.id, rune, span + 10_000),
        drunk(r.id, potion, span - 10_000),
      ]);
    }
    return events((r, pull) => {
      const { potion } = brought(r, pull);
      return potion && { type: 'cast', abilityGameID: spellOf(potion) };
    });
  };
  const report = query.includes('events(')
    ? { events: { data: eventsOf(), nextPageTimestamp: null } }
    : {
        title: 'Hyjal Summit (made-up report)',
        startTime: Date.UTC(2027, 0, 6, 1),
        endTime: Date.UTC(2027, 0, 6, 1) + PULLS.length * span,
        zone: { name: 'Hyjal Summit' },
        fights: PULLS.map(({ boss, kill }, i) => ({
          id: i + 1,
          encounterID: 100 + boss,
          name: BOSSES[boss],
          kill,
          inProgress: false,
          startTime: i * span,
          endTime: i * span + 200_000,
          gameZone: { name: 'Hyjal Summit' },
          friendlyPlayers: RAIDERS.map((r) => r.id),
          friendlySpecs: RAIDERS.map((r) => r.spec),
        })),
        masterData: {
          actors: RAIDERS.map((r) => ({ id: r.id, name: r.name, subType: r.className })),
        },
      };
  return { status: 200, text: JSON.stringify({ data: { reportData: { report } } }) };
};
