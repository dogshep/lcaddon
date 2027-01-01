import type { IncomingMessage, ServerResponse } from 'node:http';
import { connectGoogle, type GoogleSheets } from '../google-sheet.ts';
import { fetchText } from '../imports/fetch.ts';
import { connectWarcraftLogs } from '../imports/warcraft-logs.ts';
import { handle } from '../router.ts';
import type { Services } from '../services.ts';
import { connectDiscordBot } from '../setup/discord-bot.ts';
import { connectDiscordWebhook } from '../setup/discord-webhook.ts';
import { connectRaidHelper } from '../setup/raid-helper-api.ts';
import { connectIcons } from '../setup/roster-picture.ts';
import { AzureStore } from '../storage/azure.ts';
import { MemoryStore } from '../storage/memory.ts';
import {
  readSample,
  sampleDiscord,
  sampleDiscordBot,
  sampleRaidHelper,
  sampleWarcraftLogs,
} from './sample.ts';

const { STORAGE_CONNECTION, OFFICER_KEY = 'local', SAMPLE, GOOGLE_KEY } = process.env;

/** Accepts every sheet and writes nothing. */
const pretendGoogle: GoogleSheets = {
  email: 'planner@example.com',
  name: async () => 'Made-up sheet',
  readNotes: async () => [],
  writeTab: async () => {},
  writeList: async () => {},
};

const services: Services = {
  store: STORAGE_CONNECTION ? AzureStore.connect(STORAGE_CONNECTION) : new MemoryStore(),
  get: SAMPLE ? readSample : fetchText,
  raidHelper: SAMPLE ? sampleRaidHelper : connectRaidHelper(process.env.RAID_HELPER_KEY),
  discord: SAMPLE ? sampleDiscord : connectDiscordWebhook(process.env.DISCORD_WEBHOOK),
  discordBot: SAMPLE ? sampleDiscordBot() : connectDiscordBot(process.env.DISCORD_BOT_TOKEN),
  icons: SAMPLE ? async () => null : connectIcons(),
  google: SAMPLE ? pretendGoogle : connectGoogle(GOOGLE_KEY, () => new Date()),
  warcraftLogs: SAMPLE
    ? sampleWarcraftLogs
    : connectWarcraftLogs(process.env.WARCRAFT_LOGS_ID, process.env.WARCRAFT_LOGS_SECRET),
  scheduleKey: process.env.SCHEDULE_KEY,
  now: () => new Date(),
  firstOfficerKey: OFFICER_KEY,
  log: (error) => console.error(error),
};

/** Answers /api calls while working on the page. Azure runs `src/index.ts` instead. */
export async function answer(request: IncomingMessage, response: ServerResponse) {
  const pieces: Buffer[] = [];
  for await (const piece of request) pieces.push(piece as Buffer);
  const text = Buffer.concat(pieces).toString();
  const url = new URL(request.url ?? '/', 'http://localhost');
  const reply = await handle(services, {
    method: request.method ?? 'GET',
    path: url.pathname.replace(/^\/(api\/)?/, ''),
    query: Object.fromEntries(url.searchParams),
    key: request.headers['x-officer-key']?.toString() ?? null,
    scheduleKey: request.headers['x-schedule-key']?.toString() ?? null,
    body: text ? JSON.parse(text) : undefined,
  });
  response.writeHead(reply.status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(reply.body));
}
