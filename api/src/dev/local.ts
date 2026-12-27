import type { IncomingMessage, ServerResponse } from 'node:http';
import { fetchText } from '../imports/fetch.ts';
import type { Services } from '../nights.ts';
import { handle } from '../router.ts';
import { connectRaidHelper } from '../setup/raid-helper-api.ts';
import { AzureStore } from '../storage/azure.ts';
import { MemoryStore } from '../storage/memory.ts';
import { readSample, sampleRaidHelper } from './sample.ts';

const { STORAGE_CONNECTION, OFFICER_KEY = 'local', SAMPLE } = process.env;

const services: Services = {
  store: STORAGE_CONNECTION ? AzureStore.connect(STORAGE_CONNECTION) : new MemoryStore(),
  get: SAMPLE ? readSample : fetchText,
  raidHelper: SAMPLE ? sampleRaidHelper : connectRaidHelper(process.env.RAID_HELPER_KEY),
  now: () => new Date(),
  firstOfficerKey: OFFICER_KEY,
  log: (error) => console.error(error),
};

/** Answers /api calls while working on the page. Azure runs `src/index.ts` instead. */
export async function answer(request: IncomingMessage, response: ServerResponse) {
  const pieces: Buffer[] = [];
  for await (const piece of request) pieces.push(piece as Buffer);
  const text = Buffer.concat(pieces).toString();
  const reply = await handle(services, {
    method: request.method ?? 'GET',
    path: (request.url ?? '/').split('?')[0]?.replace(/^\/(api\/)?/, '') ?? '',
    key: request.headers['x-officer-key']?.toString() ?? null,
    body: text ? JSON.parse(text) : undefined,
  });
  response.writeHead(reply.status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(reply.body));
}
