import { UserError } from './errors.ts';
import type { Services } from './nights.ts';
import * as nights from './nights.ts';
import { saveDiscord } from './setup/discord.ts';
import { postNight } from './setup/post-night.ts';
import * as schedule from './setup/schedule.ts';
import { VersionConflict } from './storage/store.ts';

export interface ApiRequest {
  method: string;
  /** Without the leading "/api/". */
  path: string;
  key: string | null;
  /** Sent only by the automatic check. */
  scheduleKey?: string | null;
  body: unknown;
}

export interface ApiResponse {
  status: number;
  body: unknown;
}

type Handler = (s: Services, r: ApiRequest, args: string[]) => Promise<unknown>;

interface Route {
  method: string;
  path: RegExp;
  officer: boolean;
  run: Handler;
}

const route = (method: string, path: string, officer: boolean, run: Handler): Route => ({
  method,
  path: new RegExp(`^${path.replace(/\{id\}/g, '([A-Za-z0-9_-]{1,64})')}$`),
  officer,
  run,
});

const ROUTES: Route[] = [
  route('GET', 'nights/{id}', false, (s, r, [id = '']) => nights.view(s, id, r.key)),
  route('POST', 'nights/{id}/refresh', false, async (s, r, [id = '']) => {
    await nights.refresh(s, id);
    return nights.view(s, id, r.key);
  }),
  route('GET', 'nights', true, (s) => nights.list(s)),
  route('POST', 'nights', true, (s, r) => nights.create(s, r.body)),
  route('POST', 'nights/post', true, (s, r) => postNight(s, r.body)),
  route('PATCH', 'nights/{id}', true, async (s, r, [id = '']) => {
    await nights.change(s, id, r.body);
    return nights.view(s, id, r.key);
  }),
  route('DELETE', 'nights/{id}', true, (s, _r, [id = '']) => nights.remove(s, id)),
  route('POST', 'nights/{id}/finish', true, async (s, r, [id = '']) => {
    await nights.finish(s, id, r.body);
    return nights.view(s, id, r.key);
  }),
  route('POST', 'nights/{id}/google-sheet', true, async (s, r, [id = '']) => {
    await nights.writeTab(s, id, true);
    return nights.view(s, id, r.key);
  }),
  route('POST', 'nights/{id}/signups', true, async (s, r, [id = '']) => {
    await nights.addSignup(s, id, r.body);
    return nights.view(s, id, r.key);
  }),
  route('PATCH', 'nights/{id}/signups/{id}', true, async (s, r, [id = '', person = '']) => {
    await nights.correctSignup(s, id, person, r.body);
    return nights.view(s, id, r.key);
  }),
  route('PUT', 'nights/{id}/notes/{id}', true, async (s, r, [id = '', person = '']) => {
    await nights.saveNote(s, id, person, r.body);
    return nights.view(s, id, r.key);
  }),
  route('POST', 'nights/{id}/split', true, (s, r, [id = '']) => nights.split(s, id, r.body)),
  route('PUT', 'nights/{id}/rosters', true, async (s, r, [id = '']) => {
    await nights.saveRosters(s, id, r.body);
    return nights.view(s, id, r.key);
  }),
  route('POST', 'sheets/{id}/paste', true, (s, r, [id = '']) => nights.pasteSheet(s, id, r.body)),
  route('PUT', 'matches', true, (s, r) => nights.saveMatch(s, r.body)),
  route('GET', 'settings', true, (s) => nights.getSettings(s)),
  route('PATCH', 'settings', true, (s, r) => nights.changeSettings(s, r.body)),
  route('POST', 'settings/discord', true, async (s, r) => {
    await saveDiscord(s, r.body);
    return nights.getSettings(s);
  }),
  route('GET', 'schedule', true, (s) => schedule.view(s)),
  route('PUT', 'schedule/raids/{id}', true, (s, r, [id = '']) => schedule.save(s, id, r.body)),
  route('DELETE', 'schedule/raids/{id}', true, (s, _r, [id = '']) => schedule.remove(s, id)),
  route('POST', 'schedule/raids/{id}/dates/{id}', true, (s, r, [id = '', date = '']) =>
    schedule.changeDate(s, id, date, r.body),
  ),
  route('POST', 'schedule/run', false, async (s, r) => {
    const automatic = schedule.isAutomaticCheck(s, r.scheduleKey ?? null);
    if (!automatic && !(await nights.checkOfficer(s, r.key))) {
      throw new UserError(401, 'You need the officer link to do that');
    }
    const result = await schedule.run(s, automatic);
    // Posting a raid takes a while, so the last call of the check does this.
    if (automatic && !result.more) await nights.refreshUpcoming(s);
    return result;
  }),
  route('POST', 'settings/officer-link', true, (s) => nights.replaceOfficerKey(s)),
];

export async function handle(s: Services, request: ApiRequest): Promise<ApiResponse> {
  const matching = ROUTES.filter((r) => r.path.test(request.path));
  const found = matching.find((r) => r.method === request.method);
  try {
    if (!found) throw new UserError(matching.length ? 405 : 404, 'There is nothing here');
    if (found.officer && !(await nights.checkOfficer(s, request.key))) {
      throw new UserError(401, 'You need the officer link to do that');
    }
    const args = (request.path.match(found.path) ?? []).slice(1);
    return { status: 200, body: (await found.run(s, request, args)) ?? {} };
  } catch (error) {
    if (error instanceof UserError) return { status: error.status, body: { error: error.message } };
    if (error instanceof VersionConflict) {
      return { status: 409, body: { error: 'Another officer saved a change first' } };
    }
    s.log(error);
    return { status: 500, body: { error: 'Something went wrong. Please try again.' } };
  }
}
