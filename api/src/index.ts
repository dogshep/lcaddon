import { app } from '@azure/functions';
import { connectGoogle } from './google-sheet.ts';
import { fetchText } from './imports/fetch.ts';
import { connectWarcraftLogs } from './imports/warcraft-logs.ts';
import { handle } from './router.ts';
import type { Services } from './services.ts';
import { connectDiscordBot } from './setup/discord-bot.ts';
import { connectDiscordWebhook } from './setup/discord-webhook.ts';
import { connectRaidHelper } from './setup/raid-helper-api.ts';
import { connectIcons } from './setup/roster-picture.ts';
import { AzureStore } from './storage/azure.ts';

/** Room for the longest softres.it export an officer can paste. */
const MAX_BODY = 2_000_000;
const TOO_LARGE = { status: 413, jsonBody: { error: 'That is too much data at once' } };

let services: Services | null = null;

function start(): Services {
  const connection = process.env.STORAGE_CONNECTION;
  if (!connection) throw new Error('STORAGE_CONNECTION is not set');
  return {
    store: AzureStore.connect(connection),
    get: fetchText,
    raidHelper: connectRaidHelper(process.env.RAID_HELPER_KEY),
    discord: connectDiscordWebhook(process.env.DISCORD_WEBHOOK),
    discordBot: connectDiscordBot(process.env.DISCORD_BOT_TOKEN),
    icons: connectIcons(),
    google: connectGoogle(process.env.GOOGLE_KEY, () => new Date()),
    warcraftLogs: connectWarcraftLogs(
      process.env.WARCRAFT_LOGS_ID,
      process.env.WARCRAFT_LOGS_SECRET,
    ),
    scheduleKey: process.env.SCHEDULE_KEY,
    now: () => new Date(),
    firstOfficerKey: process.env.OFFICER_KEY,
    log: (error) => console.error(error),
  };
}

app.http('api', {
  route: '{*path}',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  authLevel: 'anonymous',
  handler: async (request) => {
    // Checked before anything else, because anyone can send a request here.
    if (Number(request.headers.get('content-length')) > MAX_BODY) return TOO_LARGE;
    services ??= start();
    const text = request.method === 'GET' ? '' : await request.text();
    if (text.length > MAX_BODY) return TOO_LARGE;
    let body: unknown;
    try {
      body = text ? JSON.parse(text) : undefined;
    } catch {
      return { status: 400, jsonBody: { error: 'That request is not valid' } };
    }
    const reply = await handle(services, {
      method: request.method,
      path: request.params.path ?? '',
      key: request.headers.get('x-officer-key'),
      scheduleKey: request.headers.get('x-schedule-key'),
      query: Object.fromEntries(request.query),
      body,
    });
    return {
      status: reply.status,
      jsonBody: reply.body,
      headers: { 'cache-control': 'no-store' },
    };
  },
});
