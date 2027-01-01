import { type Pair, RAID_TYPES, type SettingsView, type Targets } from '@raid/shared';
import { z } from 'zod';
import { loadSettings, type Settings } from './auth/officer.ts';
import { UserError } from './errors.ts';
import { spreadsheetIdFrom, spreadsheetLink } from './google-sheet.ts';
import { namesOf } from './nights/people.ts';
import { TargetsShape } from './nights/raids.ts';
import type { Job, Services } from './services.ts';
import { channelLink } from './setup/raid-helper-api.ts';
import { check, listChanges, WebLink } from './shapes.ts';

function settingsView(s: Services, value: Settings, version: string): SettingsView {
  const targets: Record<string, Targets> = {};
  for (const type of RAID_TYPES) targets[type.id] = value.targets[type.id] ?? type.targets;
  return {
    version,
    importantItems: value.importantItems,
    pairs: value.pairs,
    targets,
    links: value.links ?? [],
    hasRaidHelperKey: s.raidHelper !== null,
    hasDiscordWebhook: s.discord !== null,
    discord: value.discord ? { channelLink: channelLink(value.discord) } : null,
    hasDiscordBot: s.discordBot !== null,
    reminder: value.reminder ?? null,
    google: {
      email: s.google?.email ?? null,
      link: value.spreadsheetId ? spreadsheetLink(value.spreadsheetId) : null,
    },
  };
}

export async function getSettings(s: Services): Promise<SettingsView> {
  const { value, version } = await loadSettings(s.store);
  return settingsView(s, value, version);
}

const SettingsShape = z.object({
  version: z.string(),
  importantItems: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
  pairs: z
    .array(z.object({ a: z.string(), b: z.string(), kind: z.enum(['together', 'apart']) }))
    .max(100)
    .optional(),
  targets: z.record(z.string(), TargetsShape).optional(),
  links: z
    .array(z.object({ name: z.string().trim().min(1).max(30), url: WebLink }))
    .max(12)
    .optional(),
  googleLink: z.string().max(300).optional(),
});

async function settingsChanges(s: Services, before: Settings, after: Settings) {
  const parts: string[] = [];
  const differs = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);
  for (const type of RAID_TYPES) {
    const of = (x: Settings) => x.targets[type.id] ?? type.targets;
    if (differs(of(before), of(after))) {
      parts.push(`changed the needed roles and buffs for ${type.name}`);
    }
  }
  if (differs(before.importantItems, after.importantItems)) {
    parts.push('changed the loot to spread first');
  }
  if ((before.spreadsheetId ?? null) !== (after.spreadsheetId ?? null)) {
    parts.push(after.spreadsheetId ? 'connected a Google Sheet' : 'disconnected the Google Sheet');
  }
  if (differs(before.pairs, after.pairs)) {
    const nameOf = await namesOf(s);
    const missingFrom = (list: Pair[]) => (p: Pair) => !list.some((x) => !differs(x, p));
    const say = ({ a, b, kind }: Pair) => `keep ${nameOf(a)} and ${nameOf(b)} ${kind}`;
    for (const p of after.pairs.filter(missingFrom(before.pairs))) {
      parts.push(`asked to ${say(p)}`);
    }
    for (const p of before.pairs.filter(missingFrom(after.pairs))) {
      parts.push(`no longer asks to ${say(p)}`);
    }
  }
  parts.push(...listChanges(before.links ?? [], after.links ?? [], (x) => x.name, 'link', 'links'));
  return parts;
}

export async function changeSettings(s: Job, body: unknown): Promise<SettingsView> {
  const { version, googleLink, ...changes } = check(SettingsShape, body);
  const { value } = await loadSettings(s.store);
  const next: Settings = { ...value, ...changes };
  if (googleLink !== undefined) {
    next.spreadsheetId = googleLink.trim() ? spreadsheetIdFrom(googleLink) : null;
    if (next.spreadsheetId && !s.google) {
      throw new UserError(400, 'Save the Google key in Azure first');
    }
    // Opening it now shows a sharing problem here, not on raid night.
    if (next.spreadsheetId) await s.google?.name(next.spreadsheetId);
  }
  const parts = await settingsChanges(s, value, next);
  const saved = await s.store.put('settings', 'guild', next, version);
  if (parts.length > 0) s.did(parts.join('; '));
  return settingsView(s, next, saved);
}
