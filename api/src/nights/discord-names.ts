import {
  addedByHand,
  type CharacterNames,
  type DiscordNamesView,
  type DiscordPicks,
  discordNames,
  type Matches,
  type Night,
  type ServerMember,
  type Sheet,
} from '@raid/shared';
import { z } from 'zod';
import { loadSettings, playerId } from '../auth/officer.ts';
import { UserError } from '../errors.ts';
import type { Job, Services } from '../services.ts';
import { allMembers } from '../setup/discord-bot.ts';
import { check } from '../shapes.ts';
import { update } from '../storage/store.ts';
import { nightRecords } from './attendance.ts';
import { namesOf } from './people.ts';

/** Read fresh each time, and only ever passed on as one-way codes. */
async function serverMembers(s: Services): Promise<ServerMember[]> {
  const { salt, discord } = (await loadSettings(s.store)).value;
  if (!s.discordBot) throw new UserError(409, 'The bot key is not saved in Azure yet');
  if (!discord) throw new UserError(409, 'Set up posting signups to Discord first');
  const members = await allMembers(s.discordBot, discord.serverId);
  return members.map(({ id, name, also }) => ({ code: playerId(salt, id), name, also }));
}

/** Only for officers. The people are still listed when Discord can't be read. */
export async function view(s: Services): Promise<DiscordNamesView> {
  let error: string | null = null;
  const [nights, sheets, characters, matches, picks, members] = await Promise.all([
    s.store.list<Night>('night'),
    s.store.list<Sheet>('sheet'),
    s.store.get<CharacterNames>('characters', 'guild'),
    s.store.get<Matches>('matches', 'guild'),
    s.store.get<DiscordPicks>('discord-links', 'guild'),
    serverMembers(s).catch((problem) => {
      if (!(problem instanceof UserError)) throw problem;
      error = problem.message;
      return null;
    }),
  ]);
  const records = await nightRecords(
    s,
    nights.map((n) => n.value).filter((n) => !n.lootOnly),
  );
  const reserves = [
    ...sheets.flatMap((x) => x.value.reserves),
    ...records.flatMap((r) => r.sheets.flatMap((x) => x.reserves)),
  ];
  return {
    ...discordNames(
      records,
      reserves,
      characters?.value ?? {},
      matches?.value ?? {},
      picks?.value ?? {},
      members,
    ),
    error,
  };
}

const Pick = z.union([
  z.strictObject({ member: z.string().max(64).nullable() }),
  z.strictObject({ outside: z.literal(true) }),
]);

/** Sets who someone added by hand is in Discord. A null member removes what was set. */
export async function savePick(s: Job, person: string, body: unknown) {
  const input = check(Pick, body);
  if (!addedByHand(person)) {
    throw new UserError(
      400,
      'Their Discord account is already known from Raid-Helper or softres.it',
    );
  }
  const name = (await namesOf(s))(person);
  if ('member' in input && input.member) {
    const members = await serverMembers(s);
    if (!members.some((m) => m.code === input.member)) {
      throw new UserError(400, 'They are not in the Discord server now. Reload the page');
    }
  }
  await update<DiscordPicks>(s.store, 'discord-links', 'guild', {}, (saved) => {
    const { [person]: _was, ...others } = saved;
    if ('outside' in input) return { ...others, [person]: null };
    return input.member ? { ...others, [person]: input.member } : others;
  });
  // Without the Discord name, which the planner never saves.
  if ('outside' in input) s.did(`marked ${name} as not in our Discord`);
  else if (input.member) s.did(`set who ${name} is in Discord`);
  else s.did(`removed the Discord setting of ${name}`);
}
