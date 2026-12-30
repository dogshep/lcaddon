/** A recording of a raid night on YouTube. Only officers may ever receive it. */
export interface Vod {
  videoId: string;
  /** Null for someone who isn't on the night, such as a pug who filled in. */
  person: string | null;
  /** Who recorded it, as they were called when it was added. */
  name: string;
  at: string;
}

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com']);

/** The video a YouTube link opens, or null for anything else, such as a playlist or a channel. */
export function videoIn(link: string): string | null {
  const text = link.trim();
  const address = /^[a-z]+:/i.test(text) ? text : `https://${text}`;
  if (!URL.canParse(address)) return null;
  const { protocol, host, pathname, searchParams } = new URL(address);
  if (protocol !== 'https:' && protocol !== 'http:') return null;
  const [first = '', second = ''] = pathname.split('/').slice(1);
  let id = '';
  if (host === 'youtu.be') id = first;
  else if (HOSTS.has(host)) {
    if (first === 'watch') id = searchParams.get('v') ?? '';
    else if (first === 'live' || first === 'shorts') id = second;
  }
  return VIDEO_ID.test(id) ? id : null;
}

/** Built from the id alone, so nothing else that was pasted is ever shown. */
export const videoLink = (videoId: string) => `https://www.youtube.com/watch?v=${videoId}`;
