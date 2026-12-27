import { z } from 'zod';
import type { DiscordSetup } from '../auth/officer.ts';
import { loadSettings } from '../auth/officer.ts';
import { UserError } from '../errors.ts';
import { eventIdFrom } from '../imports/raid-helper.ts';
import { check, type Job } from '../nights.ts';
import { update } from '../storage/store.ts';

const SetupShape = z.object({
  eventLink: z.string().max(200),
  channelLink: z.string().max(200),
  siteUrl: z.string().regex(/^https?:\/\/[a-z0-9.:-]+$/i),
});
const EventShape = z.object({
  serverId: z.string().regex(/^\d{17,20}$/),
  leaderId: z.string().regex(/^\d{17,20}$/),
  templateId: z.string().regex(/^[\w-]{1,40}$/),
});

export function channelFrom(link: string): { serverId: string; channelId: string } {
  const [, serverId, channelId] =
    link
      .trim()
      .match(
        /^https:\/\/(?:(?:ptb|canary)\.)?discord\.com\/channels\/(\d{17,20})\/(\d{17,20})\/?$/,
      ) ?? [];
  if (!serverId || !channelId) throw new UserError(400, 'That is not a link to a Discord channel');
  return { serverId, channelId };
}

/** Copies the server, signup template and leader from a signup the guild already made. */
export async function saveDiscord(s: Job, body: unknown) {
  const input = check(SetupShape, body);
  const channel = channelFrom(input.channelLink);
  const text = await s.get(`https://raid-helper.xyz/api/v4/events/${eventIdFrom(input.eventLink)}`);
  let event: z.infer<typeof EventShape>;
  try {
    event = EventShape.parse(JSON.parse(text));
  } catch {
    throw new UserError(502, 'Raid-Helper sent data this tool does not understand');
  }
  if (channel.serverId !== event.serverId) {
    throw new UserError(400, 'The channel and the signup are in different Discord servers');
  }
  const discord: DiscordSetup = { ...event, channelId: channel.channelId, siteUrl: input.siteUrl };
  const { value } = await loadSettings(s.store);
  await update(s.store, 'settings', 'guild', value, (saved) => ({ ...saved, discord }));
  s.did('changed where signups are posted in Discord');
}
