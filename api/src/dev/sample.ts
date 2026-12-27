import { RAID_HELPER_SPECS } from '@raid/shared';
import type { Fetcher } from '../imports/fetch.ts';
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

/** The last digits of the event ID add days, so `…03` is three days after `…00`. */
const event = (url: string) =>
  JSON.stringify({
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

export const readSample: Fetcher = async (url) =>
  url.includes('raid-helper') ? event(url) : sheet();

/** Pretends to post a signup. Nothing leaves your computer. */
export const sampleRaidHelper: RaidHelper = async (method) => ({
  status: 200,
  text: JSON.stringify(
    method === 'POST'
      ? { status: 'success', event: { id: '900000000000000000', softresId: 'Ab12Cd34' } }
      : { postedEvents: [] },
  ),
});

/** Pretends to post rosters. Nothing leaves your computer. */
export const sampleDiscord: DiscordWebhook = {
  id: '720000000000000001',
  call: async (method, _path, body) => ({
    status: 200,
    text: JSON.stringify(
      method === 'GET'
        ? { channel_id: '710000000000000001', guild_id: '700000000000000001' }
        : { ...(body as object), id: '730000000000000001', channel_id: '710000000000000009' },
    ),
  }),
};
