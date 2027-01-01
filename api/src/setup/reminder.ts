import {
  type DiscordPicks,
  easternDate,
  isReminderTime,
  type Night,
  type ReminderPreview,
  type ReminderRoles,
  reminderNights,
  reminderText,
  type SettingsView,
  shortDate,
  type WeeklyRaid,
} from '@raid/shared';
import { z } from 'zod';
import { loadSettings, playerId, type Settings } from '../auth/officer.ts';
import { UserError } from '../errors.ts';
import { eventAddress, parseEvent } from '../imports/raid-helper.ts';
import type { SignupsRecord } from '../nights/records.ts';
import type { Job, Services } from '../services.ts';
import { getSettings } from '../settings.ts';
import { check, DiscordId, parse } from '../shapes.ts';
import { update } from '../storage/store.ts';
import { type DiscordBot, type Member, membersWith, roles, sendDm } from './discord-bot.ts';

/** Sent by one check. The request must finish in time, and Discord must not think it is spam. */
const AT_ONCE = 15;

/** This Sunday's progress. */
interface Progress {
  date: string;
  /** People not to try again, by the planner's one-way code. Never a Discord ID. */
  done: string[];
  /** The names of those messaged. */
  reached: string[];
  /** The names of those the bot couldn't reach. */
  failed: string[];
  finished: boolean;
}

async function setupOf(s: Services) {
  const settings = (await loadSettings(s.store)).value;
  if (!s.discordBot) throw new UserError(409, 'The bot key is not saved in Azure yet');
  if (!settings.discord) throw new UserError(409, 'Set up posting signups to Discord first');
  return { settings, bot: s.discordBot, serverId: settings.discord.serverId };
}

interface Due {
  member: Member;
  person: string;
  signups: { night: Night; link: string }[];
}

const Place = z.object({ channelId: DiscordId });

/** Who has the role and hasn't answered, read fresh. Throws if either site can't be read. */
async function whoIsDue(
  s: Services,
  { settings, bot, serverId }: { settings: Settings; bot: DiscordBot; serverId: string },
  roleId: string,
) {
  const [all, schedule] = await Promise.all([
    s.store.list<Night>('night'),
    s.store.get<{ raids: WeeklyRaid[] }>('schedule', 'guild'),
  ]);
  const nights = reminderNights(
    all.map((n) => n.value),
    schedule?.value.raids ?? [],
    s.now().toISOString(),
  );
  // A signup also answers for the member an officer set it to, such as one added by hand.
  const picks = (await s.store.get<DiscordPicks>('discord-links', 'guild'))?.value ?? {};
  const signups = await Promise.all(
    nights.map(async (night) => {
      const eventId = night.eventId ?? '';
      const text = await s.get(eventAddress(eventId));
      const place = parse(Place, text);
      if (!place) throw new UserError(502, 'Raid-Helper did not say where the signup is');
      const answered = parseEvent(text, (id) => playerId(settings.salt, id)).signups;
      const byHand = (await s.store.get<SignupsRecord>('signups', night.id))?.value.manual ?? [];
      return {
        night,
        link: `https://discord.com/channels/${serverId}/${place.channelId}/${eventId}`,
        answered: new Set([
          ...answered.map((p) => p.id),
          ...[...answered, ...byHand].flatMap((p) => picks[p.id] ?? []),
        ]),
      };
    }),
  );
  const members = nights.length > 0 ? await membersWith(bot, serverId, roleId) : [];
  const due: Due[] = members.flatMap((member) => {
    const person = playerId(settings.salt, member.id);
    const open = signups.filter((x) => !x.answered.has(person));
    return open.length > 0 ? [{ member, person, signups: open }] : [];
  });
  return { nights, due };
}

/** For officers: who would get a DM if it were Sunday. Sends nothing. */
export async function preview(s: Services): Promise<ReminderPreview> {
  const setup = await setupOf(s);
  const role = setup.settings.reminder;
  if (!role) throw new UserError(409, 'Choose a role and save first');
  const { nights, due } = await whoIsDue(s, setup, role.roleId);
  return {
    nights: nights.map((n) => n.title),
    people: due
      .map((d) => ({
        name: d.member.name,
        nights: d.signups.map((x) => x.night.title),
      }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export async function reminderRoles(s: Services): Promise<ReminderRoles> {
  const { bot, serverId } = await setupOf(s);
  return { roles: await roles(bot, serverId) };
}

const Choice = z.object({ roleId: DiscordId, on: z.boolean() });

export async function saveReminder(s: Job, body: unknown): Promise<SettingsView> {
  const { roleId, on } = check(Choice, body);
  const role = (await reminderRoles(s)).roles.find((r) => r.id === roleId);
  if (!role) throw new UserError(400, 'That role is not in your Discord server');
  const { value } = await loadSettings(s.store);
  const reminder = { roleId, roleName: role.name, on };
  await update(s.store, 'settings', 'guild', value, (saved) => ({
    ...saved,
    reminder,
  }));
  s.did(`turned the Sunday reminder ${on ? 'on' : 'off'} for the ${role.name} role`);
  return getSettings(s);
}

/** Part of the automatic check. Each person is DMed at most once a Sunday. */
export async function sendReminders(s: Job) {
  const now = s.now().toISOString();
  const role = (await loadSettings(s.store)).value.reminder;
  if (!s.discordBot || !role?.on || !isReminderTime(now)) return;
  const date = easternDate(now);
  const fresh: Progress = {
    date,
    done: [],
    reached: [],
    failed: [],
    finished: false,
  };
  const today = (saved: Progress) => (saved.date === date ? saved : fresh);
  const change = (to: (progress: Progress) => Progress) =>
    update(s.store, 'reminder', 'guild', fresh, (saved) => to(today(saved)));

  const before = today((await s.store.get<Progress>('reminder', 'guild'))?.value ?? fresh);
  if (before.finished) return;
  const setup = await setupOf(s);
  const { nights, due } = await whoIsDue(s, setup, role.roleId);
  // The signups may still be posted today.
  if (nights.length === 0) return;

  const waiting = due.filter((d) => !before.done.includes(d.person));
  let tried = 0;
  for (const { member, person, signups } of waiting.slice(0, AT_ONCE)) {
    // Saved before sending, so that two checks at once, or a crash, can't send it twice.
    let mine = false;
    await change((p) => {
      mine = !p.done.includes(person);
      return mine ? { ...p, done: [...p.done, person] } : p;
    });
    if (!mine) continue;
    const text = reminderText(
      signups.map(({ night, link }) => ({
        title: night.title,
        startTime: night.startTime,
        link,
      })),
    );
    const result = await sendDm(setup.bot, member.id, text);
    if (result === 'later') {
      await change((p) => ({ ...p, done: p.done.filter((x) => x !== person) }));
      return;
    }
    tried++;
    await change((p) =>
      result === 'sent'
        ? { ...p, reached: [...p.reached, member.name] }
        : { ...p, failed: [...p.failed, member.name] },
    );
  }
  if (tried < waiting.length) return;

  let total = fresh;
  let first = false;
  await change((p) => {
    first = !p.finished;
    total = { ...p, finished: true };
    return total;
  });
  if (!first) return;
  const parts = [
    `sent the Sunday reminder for ${shortDate(nights[0]?.startTime ?? now)} to ${total.reached.length} ${total.reached.length === 1 ? 'person' : 'people'}`,
    total.reached.length > 0 &&
      `messaged: ${[...total.reached].sort((a, b) => a.localeCompare(b)).join(', ')}`,
    total.failed.length > 0 && `could not reach: ${total.failed.join(', ')}`,
  ];
  s.did(parts.filter(Boolean).join('; '));
}
