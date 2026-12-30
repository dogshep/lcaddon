import { expect, it } from 'vitest';
import { videoIn, videoLink } from '../src/index.ts';

const ID = 'aB3-dE5_gH7';

it.each([
  `https://www.youtube.com/watch?v=${ID}`,
  `https://youtube.com/watch?list=PL123&v=${ID}&t=90s`,
  `http://m.youtube.com/watch?v=${ID}`,
  `https://youtu.be/${ID}?si=share&t=12`,
  `https://www.youtube.com/live/${ID}?feature=share`,
  `https://www.youtube.com/shorts/${ID}/`,
  `  youtu.be/${ID} `,
])('finds the video in %s', (link) => {
  expect(videoIn(link)).toBe(ID);
  expect(videoLink(ID)).toBe(`https://www.youtube.com/watch?v=${ID}`);
});

it.each([
  '',
  ID,
  'my vod',
  'https://www.youtube.com/playlist?list=PL123',
  'https://www.youtube.com/@someone',
  'https://www.youtube.com/watch?v=short',
  `https://www.youtube.com/watch?v=${ID}"><script>`,
  `https://www.youtube.com.example.com/watch?v=${ID}`,
  `https://youtu.be@example.com/${ID}`,
  `https://example.com/watch?v=${ID}`,
  `https://www.twitch.tv/videos/${ID}`,
  `javascript:youtu.be/${ID}`,
])('refuses %s', (link) => {
  expect(videoIn(link)).toBeNull();
});
