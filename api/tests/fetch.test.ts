import { afterEach, expect, it, vi } from 'vitest';
import { fetchText } from '../src/imports/fetch.ts';

const PAGE = 'https://softres.it/api/raid/Ab12Cd34/csv';

const answer = (reply: () => Promise<Response>) => {
  const send = vi.fn((_url: string, _init: RequestInit) => reply());
  vi.stubGlobal('fetch', send);
  return send;
};
afterEach(() => vi.unstubAllGlobals());

it('reads a page without following it to another site', async () => {
  const send = answer(async () => new Response('Item,ItemId'));
  expect(await fetchText(PAGE)).toBe('Item,ItemId');
  expect(send.mock.calls[0]?.[1]).toMatchObject({ redirect: 'error' });
});

it('says which site failed, and how', async () => {
  answer(() => Promise.reject(new Error('cut off')));
  await expect(fetchText(PAGE)).rejects.toThrow('softres.it did not answer');
  answer(async () => new Response('', { status: 404 }));
  await expect(fetchText(PAGE)).rejects.toMatchObject({
    status: 404,
    message: 'softres.it has nothing at that link',
  });
  answer(async () => new Response('', { status: 503 }));
  await expect(fetchText(PAGE)).rejects.toThrow('softres.it answered with error 503');
});

it('refuses a page that is far too large', async () => {
  answer(async () => new Response('x'.repeat(2_000_001)));
  await expect(fetchText(PAGE)).rejects.toThrow('softres.it sent too much data');
});
