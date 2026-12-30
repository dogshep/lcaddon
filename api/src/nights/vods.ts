import { type Vod, videoIn } from '@raid/shared';
import { z } from 'zod';
import { UserError } from '../errors.ts';
import type { Job } from '../services.ts';
import { check } from '../shapes.ts';
import { update } from '../storage/store.ts';
import { getRaidNight } from './records.ts';
import { view } from './view.ts';

export interface VodsRecord {
  vods: Vod[];
}

const MAX_VODS = 100;

const VodShape = z.object({
  link: z.string().max(500),
  /** Someone on the night, or null with a typed name. */
  person: z.string().max(64).nullable(),
  name: z.string().trim().max(40),
});

/** The link stays out of the activity log, so removing a VOD leaves it nowhere. */
export async function addVod(s: Job, id: string, body: unknown) {
  const input = check(VodShape, body);
  const { value: night } = await getRaidNight(s, id);
  const videoId = videoIn(input.link);
  if (!videoId) {
    throw new UserError(
      400,
      'Paste the link of one YouTube video, such as https://youtu.be/… or https://www.youtube.com/watch?v=…',
    );
  }
  const name = input.person === null ? input.name : await nameOf(s, id, input.person);
  if (!name) throw new UserError(400, 'Say whose VOD it is');
  const vod: Vod = { videoId, person: input.person, name, at: s.now().toISOString() };
  await update<VodsRecord>(s.store, 'vods', id, { vods: [] }, ({ vods }) => {
    const same = vods.find((v) => v.videoId === videoId);
    if (same) throw new UserError(400, `That video is already listed under ${same.name}`);
    if (vods.length >= MAX_VODS) {
      throw new UserError(400, `A night holds up to ${MAX_VODS} VODs. Remove one first`);
    }
    return { vods: [...vods, vod] };
  });
  s.did(`added a VOD of ${name}`, night);
}

async function nameOf(s: Job, id: string, person: string) {
  const { signups, gone, filledIn } = await view(s, id, false);
  const found = [...signups, ...gone, ...(filledIn ?? [])].find((p) => p.id === person);
  if (!found) throw new UserError(404, 'That person is no longer on this night');
  return found.name;
}

export async function removeVod(s: Job, id: string, videoId: string) {
  const { value: night } = await getRaidNight(s, id);
  let name = '';
  await update<VodsRecord>(s.store, 'vods', id, { vods: [] }, ({ vods }) => {
    const gone = vods.find((v) => v.videoId === videoId);
    if (!gone) throw new UserError(404, 'That VOD is already gone');
    name = gone.name;
    return { vods: vods.filter((v) => v !== gone) };
  });
  s.did(`removed a VOD of ${name}`, night);
}
