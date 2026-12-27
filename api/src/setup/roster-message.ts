import { jobsPost, type NightView, type RosterPostState, rosterPost } from '@raid/shared';
import { hash } from '../auth/officer.ts';
import type { Services } from '../services.ts';
import { jobsMessageFor, messageFor } from './discord-webhook.ts';

/** Where a night's rosters are in Discord. */
export interface PostRecord {
  sent: {
    /** Only the webhook that posted a message can change it. */
    webhookId: string;
    messageId: string;
    /** Set when the message is in a thread. */
    threadId: string | null;
    link: string;
    at: string;
    /** Stands for what the message says and shows. */
    print: string;
    siteUrl: string;
    /** The message with the boss jobs, if there is one. */
    jobs?: { messageId: string; print: string } | null;
  } | null;
  /** Someone is posting until this time. */
  busyUntil: string | null;
  /** When the post was last found to need no change before the raid. */
  checkedAt?: string | null;
}

export function messageOf(data: NightView, siteUrl: string) {
  const post = rosterPost(data);
  const message = messageFor(post, `${siteUrl}/night/${data.night.id}`);
  return { post, message, print: hash(JSON.stringify([message, post])) };
}

/** The message with the boss jobs, or null while nobody has one. */
export function jobsMessageOf(data: NightView, siteUrl: string) {
  const post = jobsPost(data);
  if (!post) return null;
  const message = jobsMessageFor(post, `${siteUrl}/night/${data.night.id}`);
  return { post, message, print: hash(JSON.stringify([message, post])) };
}

/** What officers see about the post. */
export async function postState(s: Services, data: NightView): Promise<RosterPostState> {
  const sent = (await s.store.get<PostRecord>('roster-post', data.night.id))?.value.sent;
  return {
    ready: s.discord !== null,
    sent:
      sent && sent.webhookId === s.discord?.id
        ? {
            at: sent.at,
            link: sent.link,
            changed:
              messageOf(data, sent.siteUrl).print !== sent.print ||
              (!data.jobsFailed && jobsMessageOf(data, sent.siteUrl)?.print !== sent.jobs?.print),
          }
        : null,
  };
}
