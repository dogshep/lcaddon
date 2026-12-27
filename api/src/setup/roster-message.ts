import { type NightView, type RosterPostState, rosterPost } from '@raid/shared';
import { hash } from '../auth/officer.ts';
import type { Services } from '../services.ts';
import { messageFor } from './discord-webhook.ts';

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
    /** Stands for what the message says. */
    print: string;
    siteUrl: string;
    /** Discord showed names instead of icons. */
    noIcons?: boolean;
  } | null;
  /** An officer is posting until this time. */
  busyUntil: string | null;
}

export const messageOf = (data: NightView, siteUrl: string) =>
  messageFor(rosterPost(data), `${siteUrl}/night/${data.night.id}`);

export const printOf = (message: unknown) => hash(JSON.stringify(message));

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
            noIcons: sent.noIcons ?? false,
            changed: printOf(messageOf(data, sent.siteUrl)) !== sent.print,
          }
        : null,
  };
}
