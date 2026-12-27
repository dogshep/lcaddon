import { RAID_HELPER_SPECS, type Signup, type SignupStatus } from '@raid/shared';
import { z } from 'zod';
import { UserError } from '../errors.ts';
import { parse } from '../shapes.ts';
import type { Fetcher } from './fetch.ts';

export const RAID_HELPER_API = 'https://raid-helper.xyz/api/v4';

/** Where anyone can read one signup. `eventId` must be checked first. */
export const eventAddress = (eventId: string) => `${RAID_HELPER_API}/events/${eventId}`;

const EventShape = z.object({
  title: z.string().catch(''),
  startTime: z.number(),
  signUps: z.array(
    z.object({
      userId: z.string(),
      name: z.string(),
      className: z.string(),
      specName: z.string().nullish(),
      position: z.number().catch(0),
      status: z.string().catch('primary'),
    }),
  ),
});

const STATUSES: Record<string, SignupStatus> = {
  Late: 'late',
  Tentative: 'tentative',
  Bench: 'bench',
  Absence: 'absent',
};

/** Accepts an event link, or just its ID. */
export function eventIdFrom(link: string): string {
  const id = link
    .trim()
    .match(
      /^(?:https?:\/\/(?:www\.)?raid-helper\.(?:xyz|dev)\/(?:[a-z]+\/)*)?(\d{17,20})\/?$/,
    )?.[1];
  if (!id) throw new UserError(400, 'That is not a Raid-Helper event link');
  return id;
}

export interface RaidHelperEvent {
  title: string;
  startTime: string;
  signups: Signup[];
}

export function parseEvent(text: string, toId: (discordId: string) => string): RaidHelperEvent {
  const event = parse(EventShape, text);
  if (!event) throw new UserError(502, 'Raid-Helper sent data this tool does not understand');
  const seen = new Map<string, Signup>();
  for (const s of event.signUps) {
    // Raid-Helper adds "-2" and so on to the ID when one person signs up twice.
    const id = toId(s.userId.split('-')[0] ?? s.userId);
    const spec = RAID_HELPER_SPECS[s.specName ?? ''];
    const status = STATUSES[s.className] ?? (s.status === 'primary' ? 'going' : 'bench');
    const signup: Signup = {
      id,
      name: s.name,
      className: spec?.className ?? null,
      spec: spec?.spec ?? s.specName ?? null,
      role: spec?.role ?? null,
      status,
      order: s.position,
    };
    const earlier = seen.get(id);
    if (!earlier || (earlier.status !== 'going' && status === 'going')) seen.set(id, signup);
  }
  return {
    title: event.title,
    startTime: new Date(event.startTime * 1000).toISOString(),
    signups: [...seen.values()].sort((a, b) => a.order - b.order),
  };
}

export async function readEvent(
  get: Fetcher,
  eventId: string,
  toId: (discordId: string) => string,
): Promise<RaidHelperEvent> {
  return parseEvent(await get(eventAddress(eventId)), toId);
}
