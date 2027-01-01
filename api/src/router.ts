import type { Who } from '@raid/shared';
import * as activity from './activity.ts';
import { type Caller, reviewerWith, whoIs } from './auth/officer.ts';
import * as officers from './auth/officers.ts';
import { UserError } from './errors.ts';
import { homeView } from './home.ts';
import * as jobLists from './job-lists.ts';
import { attendanceView, knownPeople } from './nights/attendance.ts';
import * as consumes from './nights/consumes.ts';
import * as discordNames from './nights/discord-names.ts';
import { saveExcuse } from './nights/excuses.ts';
import * as googleTab from './nights/google-tab.ts';
import { saveJobs } from './nights/jobs.ts';
import * as lifecycle from './nights/lifecycle.ts';
import * as loot from './nights/loot.ts';
import * as lootRule from './nights/loot-rule.ts';
import { saveUnlisted, tagsFor } from './nights/missing.ts';
import * as people from './nights/people.ts';
import { pasteSheet, refresh, refreshUpcoming } from './nights/refresh.ts';
import * as rosters from './nights/rosters.ts';
import * as nights from './nights/view.ts';
import { addVod, removeVod } from './nights/vods.ts';
import type { Job, Services } from './services.ts';
import * as settings from './settings.ts';
import { saveDiscord } from './setup/discord.ts';
import { postNight } from './setup/post-night.ts';
import { earlierRosters, postRosters, previewRosters, updatePosts } from './setup/post-rosters.ts';
import * as reminder from './setup/reminder.ts';
import * as schedule from './setup/schedule.ts';
import { VersionConflict } from './storage/store.ts';
import { loadTrophies, saveTrophies } from './trophies.ts';

export interface ApiRequest {
  method: string;
  /** Without the leading "/api/". */
  path: string;
  key: string | null;
  /** Sent only by the automatic check. */
  scheduleKey?: string | null;
  /** What follows the ? in the address. */
  query?: Record<string, string>;
  body: unknown;
}

/** `who` is null for anyone without an officer link, and `reviewer` without a reviewer link. */
type Known = ApiRequest & { who: Who | null; reviewer: Who | null };
type FromOfficer = Known & { who: Who };

export interface ApiResponse {
  status: number;
  body: unknown;
}

type Handler<R> = (s: Job, r: R, args: string[]) => Promise<unknown>;

interface Route {
  method: string;
  path: RegExp;
  run: Handler<Known>;
  /** Works without an officer link. */
  open: boolean;
}

const pattern = (path: string) =>
  new RegExp(`^${path.replace(/\{id\}/g, '([A-Za-z0-9_-]{1,64})')}$`);

const anyone = (method: string, path: string, run: Handler<Known>): Route => ({
  method,
  path: pattern(path),
  run,
  open: true,
});

const officer = (method: string, path: string, run: Handler<FromOfficer>): Route => ({
  method,
  path: pattern(path),
  run: async (s, r, args) => {
    if (!r.who) throw new UserError(401, 'You need an officer link to do that');
    return run(s, { ...r, who: r.who }, args);
  },
  open: false,
});

/** A look that reviewers get too. Never for a change. */
const reviewers = (method: 'GET', path: string, run: Handler<Known>): Route => ({
  method,
  path: pattern(path),
  run: async (s, r, args) => {
    if (!r.who && !r.reviewer) throw new UserError(401, 'You need an officer link to do that');
    return run(s, r, args);
  },
  open: false,
});

/** The night as much as this person may see of it. */
const nightFor = (s: Job, r: Known, id: string) => {
  if (r.who) return nights.view(s, id, true);
  return r.reviewer ? nights.reviewerView(s, id) : nights.publicView(s, id);
};

const ROUTES: Route[] = [
  anyone('GET', 'home', (s) => homeView(s)),
  anyone('GET', 'nights/{id}', (s, r, [id = '']) => nightFor(s, r, id)),
  anyone('POST', 'nights/{id}/refresh', async (s, r, [id = '']) => {
    await refresh(s, id);
    return nightFor(s, r, id);
  }),
  reviewers('GET', 'nights', async (s, r) => {
    const all = await nights.list(s);
    // Loot-only records have nothing to review.
    return r.who ? all : all.filter((n) => !n.lootOnly);
  }),
  officer('POST', 'nights', (s, r) => lifecycle.create(s, r.body)),
  officer('POST', 'nights/post', (s, r) => postNight(s, r.body)),
  officer('PATCH', 'nights/{id}', async (s, r, [id = '']) => {
    await lifecycle.change(s, id, r.body);
    return nights.view(s, id, true);
  }),
  officer('DELETE', 'nights/{id}', (s, _r, [id = '']) => lifecycle.remove(s, id)),
  officer('POST', 'nights/{id}/finish', async (s, r, [id = '']) => {
    await lifecycle.finish(s, id, r.body);
    return nights.view(s, id, true);
  }),
  officer('GET', 'nights/{id}/loot-rule', (s, _r, [id = '']) => lootRule.options(s, id)),
  officer('PUT', 'nights/{id}/loot-rule', async (s, r, [id = '']) => {
    await lootRule.switchRule(s, id, r.body);
    return nights.view(s, id, true);
  }),
  officer('POST', 'nights/{id}/loot-rule/signup', async (s, _r, [id = '']) => {
    await lootRule.retrySignup(s, id);
    return nights.view(s, id, true);
  }),
  officer('POST', 'nights/{id}/google-sheet', async (s, _r, [id = '']) => {
    await loot.retryGoogle(s, id);
    return nights.view(s, id, true);
  }),
  officer('POST', 'nights/{id}/signups', async (s, r, [id = '']) => {
    await people.addSignup(s, id, r.body);
    return nights.view(s, id, true);
  }),
  officer('POST', 'nights/{id}/signups/reserves', async (s, _r, [id = '']) => {
    await people.addReservers(s, id);
    return nights.view(s, id, true);
  }),
  officer('PATCH', 'nights/{id}/signups/{id}', async (s, r, [id = '', person = '']) => {
    await people.correctSignup(s, id, person, r.body);
    return nights.view(s, id, true);
  }),
  officer('PUT', 'nights/{id}/notes/{id}', async (s, r, [id = '', person = '']) => {
    await googleTab.saveNote(s, id, person, r.body);
    return nights.view(s, id, true);
  }),
  officer('PUT', 'nights/{id}/excuses', async (s, r, [id = '']) => {
    await saveExcuse(s, id, r.body);
    return nights.view(s, id, true);
  }),
  officer('GET', 'nights/{id}/tags', (s, r, [id = '']) => tagsFor(s, id, r.query ?? {})),
  officer('PUT', 'nights/{id}/unlisted', async (s, r, [id = '']) => {
    await saveUnlisted(s, id, r.body);
    return nights.view(s, id, true);
  }),
  officer('POST', 'nights/{id}/split', (s, r, [id = '']) => rosters.split(s, id, r.body)),
  officer('PUT', 'nights/{id}/rosters', async (s, r, [id = '']) => {
    await rosters.saveRosters(s, id, r.body);
    return nights.view(s, id, true);
  }),
  officer('GET', 'nights/{id}/rosters/picture', (s, _r, [id = '']) => previewRosters(s, id)),
  officer('GET', 'nights/{id}/earlier', (s, _r, [id = '']) => earlierRosters(s, id)),
  officer('POST', 'nights/{id}/rosters/post', async (s, r, [id = '']) => {
    await postRosters(s, id, r.body);
    return nights.view(s, id, true);
  }),
  officer('PUT', 'nights/{id}/loot', async (s, r, [id = '']) => {
    await loot.saveLoot(s, id, r.body);
    return nights.view(s, id, true);
  }),
  officer('POST', 'nights/{id}/vods', async (s, r, [id = '']) => {
    await addVod(s, id, r.body);
    return nights.view(s, id, true);
  }),
  officer('DELETE', 'nights/{id}/vods/{id}', async (s, _r, [id = '', video = '']) => {
    await removeVod(s, id, video);
    return nights.view(s, id, true);
  }),
  officer('POST', 'loot', (s, r) => loot.recordLootOnly(s, r.body)),
  anyone('GET', 'loot', (s, r) => loot.lootView(s, r.who !== null || r.reviewer !== null)),
  officer('PUT', 'consumes/{id}', (s, r, [id = '']) => consumes.saveLogs(s, id, r.body)),
  officer('POST', 'consumes', (s, r) => consumes.saveOwn(s, r.body)),
  officer('POST', 'consumes/{id}/move', (s, r, [id = '']) => consumes.moveOwn(s, id, r.body)),
  officer('DELETE', 'consumes/{id}', (s, _r, [id = '']) => consumes.removeOwn(s, id)),
  anyone('GET', 'consumes', (s, r) => consumes.listNights(s, r.who !== null)),
  anyone('GET', 'consumes/{id}', (s, r, [id = '']) =>
    consumes.view(s, id, r.who !== null, r.reviewer !== null),
  ),
  officer('PUT', 'nights/{id}/jobs', async (s, r, [id = '']) => {
    await saveJobs(s, id, r.body);
    return nights.view(s, id, true);
  }),
  officer('GET', 'attendance', (s, r) => attendanceView(s, r.query ?? {})),
  officer('GET', 'people', (s) => knownPeople(s)),
  officer('GET', 'discord-names', (s) => discordNames.view(s)),
  officer('PUT', 'discord-names/{id}', async (s, r, [id = '']) => {
    await discordNames.savePick(s, id, r.body);
    return discordNames.view(s);
  }),
  officer('GET', 'jobs', (s) => jobLists.view(s)),
  officer('PUT', 'jobs/{id}', (s, r, [id = '']) => jobLists.save(s, id, r.body)),
  officer('POST', 'sheets/{id}/paste', (s, r, [id = '']) => pasteSheet(s, id, r.body)),
  officer('PUT', 'matches', (s, r) => people.saveMatch(s, r.body)),
  officer('PUT', 'characters', (s, r) => people.saveCharacter(s, r.body)),
  officer('PUT', 'backups', (s, r) => people.saveBackups(s, r.body)),
  officer('PUT', 'anchors', (s, r) => people.saveAnchor(s, r.body)),
  officer('GET', 'trophies', (s) => loadTrophies(s)),
  officer('PUT', 'trophies', (s, r) => saveTrophies(s, r.body)),
  officer('GET', 'settings', (s) => settings.getSettings(s)),
  officer('PATCH', 'settings', (s, r) => settings.changeSettings(s, r.body)),
  officer('POST', 'settings/discord', async (s, r) => {
    await saveDiscord(s, r.body);
    return settings.getSettings(s);
  }),
  officer('GET', 'reminder', (s) => reminder.preview(s)),
  officer('GET', 'reminder/roles', (s) => reminder.reminderRoles(s)),
  officer('PUT', 'reminder', (s, r) => reminder.saveReminder(s, r.body)),
  officer('GET', 'schedule', (s) => schedule.view(s)),
  officer('PUT', 'schedule/ping', (s, r) => schedule.savePing(s, r.body)),
  officer('PUT', 'schedule/raids/{id}', (s, r, [id = '']) => schedule.save(s, id, r.body)),
  officer('DELETE', 'schedule/raids/{id}', (s, _r, [id = '']) => schedule.remove(s, id)),
  officer('POST', 'schedule/raids/{id}/dates/{id}', (s, r, [id = '', date = '']) =>
    schedule.changeDate(s, id, date, r.body),
  ),
  anyone('POST', 'schedule/run', async (s, r) => {
    const automatic = schedule.isAutomaticCheck(s, r.scheduleKey ?? null);
    if (!automatic && !r.who) throw new UserError(401, 'You need an officer link to do that');
    const result = await schedule.run(s, automatic);
    // Posting a raid takes a while, so the last call of the check does this.
    if (automatic && !result.more) {
      await updatePosts(s);
      await refreshUpcoming(s);
      // A problem here must not make the check look broken. The next one tries again.
      await reminder.sendReminders(s).catch(s.log);
    }
    return result;
  }),
  officer('GET', 'officers', (s, r) => officers.view(s, r.who)),
  officer('POST', 'officers', (s, r) => officers.add(s, 'officers', r.body)),
  officer('POST', 'officers/shared-off', (s, r) => officers.turnOffShared(s, r.who)),
  officer('POST', 'officers/{id}/replace', (s, _r, [id = '']) =>
    officers.replace(s, 'officers', id),
  ),
  officer('DELETE', 'officers/{id}', (s, _r, [id = '']) => officers.remove(s, 'officers', id)),
  officer('POST', 'reviewers', (s, r) => officers.add(s, 'reviewers', r.body)),
  officer('POST', 'reviewers/{id}/replace', (s, _r, [id = '']) =>
    officers.replace(s, 'reviewers', id),
  ),
  officer('DELETE', 'reviewers/{id}', (s, _r, [id = '']) => officers.remove(s, 'reviewers', id)),
  officer('GET', 'activity', (s, r) => activity.list(s, r.query ?? {})),
];

export const ALL = ROUTES;

/** Every call open to anyone, for the test that keeps this list short. */
export const OPEN = ROUTES.filter((r) => r.open);

/** Every call that is more than a look, for the test that each one is in the activity log. */
export const CHANGES = ROUTES.filter((r) => r.method !== 'GET');

async function noteLink(s: Services, caller: Caller | null) {
  if (!caller?.firstToday) return;
  // A moment earlier, so that a change made by the same request is listed above it.
  const at = new Date(s.now().getTime() - 1);
  await activity.record(s, caller.who, [{ text: 'used their link', night: null }], at);
}

export async function handle(s: Services, request: ApiRequest): Promise<ApiResponse> {
  const matching = ROUTES.filter((r) => r.path.test(request.path));
  const found = matching.find((r) => r.method === request.method);
  const changes: activity.NewEntry[] = [];
  const job: Job = {
    ...s,
    did: (text, night) =>
      changes.push({ text, night: night ? { id: night.id, title: night.title } : null }),
  };
  let who: Who | null = null;
  try {
    if (!found) throw new UserError(matching.length ? 405 : 404, 'There is nothing here');
    const officerLink = await whoIs(s.store, s.firstOfficerKey, request.key, s.now());
    who = officerLink?.who ?? null;
    const reviewerLink = who ? null : await reviewerWith(s.store, request.key, s.now());
    await noteLink(s, officerLink ?? reviewerLink);
    const args = (request.path.match(found.path) ?? []).slice(1);
    return {
      status: 200,
      body:
        (await found.run(job, { ...request, who, reviewer: reviewerLink?.who ?? null }, args)) ??
        {},
    };
  } catch (error) {
    if (error instanceof UserError) return { status: error.status, body: { error: error.message } };
    if (error instanceof VersionConflict) {
      return { status: 409, body: { error: 'Another officer saved a change first' } };
    }
    s.log(error);
    return { status: 500, body: { error: 'Something went wrong. Please try again.' } };
  } finally {
    // Also after an error, because part of the work may already be saved.
    const automatic = request.path === 'schedule/run';
    await activity.record(s, automatic || !who ? activity.SCHEDULE : who, changes);
  }
}
