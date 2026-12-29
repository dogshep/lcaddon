import { expect, it, vi } from 'vitest';
import { OPEN } from '../src/router.ts';

type Reply = { status: number };
type Handler = (request: object) => Promise<Reply>;

const azure = vi.hoisted(() => ({ handler: null as unknown }));
vi.mock('@azure/functions', () => ({
  app: {
    http: (_name: string, options: { handler: unknown }) => {
      azure.handler = options.handler;
    },
  },
}));

it('opens only these calls to people without an officer link', () => {
  // A new entry here is readable or usable by everyone on the internet.
  expect(OPEN.map((r) => `${r.method} ${r.path.source}`)).toEqual([
    'GET ^home$',
    'GET ^nights\\/([A-Za-z0-9_-]{1,64})$',
    'POST ^nights\\/([A-Za-z0-9_-]{1,64})\\/refresh$',
    // Shep wants everyone to see all loot. It must not give away links to raid nights.
    'GET ^loot$',
    // Shep wants everyone to see consumes too. Not the report links, or links to raid nights.
    'GET ^consumes$',
    'GET ^consumes\\/([A-Za-z0-9_-]{1,64})$',
    // Checks the schedule key itself.
    'POST ^schedule\\/run$',
  ]);
});

it('refuses very large requests before reading or parsing them', async () => {
  vi.stubEnv('STORAGE_CONNECTION', 'UseDevelopmentStorage=true');
  await import('../src/index.ts');
  const send = (headers: Record<string, string>, text: () => Promise<string>) =>
    (azure.handler as Handler)({
      method: 'POST',
      params: { path: 'nights' },
      query: new URLSearchParams(),
      headers: new Headers(headers),
      text,
    });

  const read = vi.fn(async () => '{}');
  expect((await send({ 'content-length': '2000001' }, read)).status).toBe(413);
  expect(read).not.toHaveBeenCalled();
  // The length can be missing from the request.
  expect((await send({}, async () => 'x'.repeat(2_000_001))).status).toBe(413);
  expect((await send({}, async () => 'not json')).status).toBe(400);
  vi.unstubAllEnvs();
});
