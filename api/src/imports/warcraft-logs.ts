import {
  type BuffChange,
  CONSUME_OF_SPELL,
  type FoundFight,
  type FoundLog,
  type FoundRaider,
  heldAt,
  LEFT_OUT,
  MANA_KIND_OF,
  type ManaUse,
  RAID_TYPES,
  WELL_FED,
  WELL_FED_NAME,
} from '@raid/shared';
import { z } from 'zod';
import { UserError } from '../errors.ts';
import { parse } from '../shapes.ts';

const TOKEN_URL = 'https://www.warcraftlogs.com/oauth/token';
/** WoW Forever's reports are on their own site. The main one is asked if it doesn't know a report. */
const SITES = ['forever', 'www'] as const;
type Site = (typeof SITES)[number];

const TIMEOUT_MS = 15_000;
/** Azure stops a call after 45 seconds, and a clear message is better than that. */
const TOTAL_MS = 35_000;
const MAX_BYTES = 8_000_000;
/** Far more than a raid night has. */
const MAX_FIGHTS = 120;

/** Asks Warcraft Logs with the server's key. Throws if no reply came back. */
export type WarcraftLogs = (
  site: Site,
  query: string,
  variables: Record<string, unknown>,
) => Promise<{ status: number; text: string }>;

const Token = z.object({ access_token: z.string().min(1), expires_in: z.number() });

export function connectWarcraftLogs(
  id: string | undefined,
  secret: string | undefined,
  send: typeof fetch = fetch,
): WarcraftLogs | null {
  const [user, password] = [id?.trim(), secret?.trim()];
  if (!user || !password) return null;
  let token: { text: string; until: number } | null = null;

  const post = (url: string, authorization: string, type: string, body: string) =>
    send(url, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { authorization, 'content-type': type, 'user-agent': 'guild-raid-planner' },
      body,
    });

  const signIn = async (): Promise<string> => {
    if (token && token.until > Date.now()) return token.text;
    const basic = Buffer.from(`${user}:${password}`).toString('base64');
    const reply = await post(
      TOKEN_URL,
      `Basic ${basic}`,
      'application/x-www-form-urlencoded',
      'grant_type=client_credentials',
    );
    const found = reply.ok ? parse(Token, await reply.text()) : null;
    if (!found) {
      throw new UserError(
        502,
        reply.status === 401 || reply.status === 400
          ? 'Warcraft Logs did not accept the key saved in Azure'
          : `Warcraft Logs answered with error ${reply.status}`,
      );
    }
    // A minute early, so it can't run out on the way.
    token = { text: found.access_token, until: Date.now() + (found.expires_in - 60) * 1000 };
    return token.text;
  };

  return async (site, query, variables) => {
    const ask = async () =>
      post(
        `https://${site}.warcraftlogs.com/api/v2/client`,
        `Bearer ${await signIn()}`,
        'application/json',
        JSON.stringify({ query, variables }),
      );
    let response = await ask();
    if (response.status === 401) {
      token = null;
      response = await ask();
    }
    const text = await response.text();
    if (text.length > MAX_BYTES) throw new UserError(502, 'Warcraft Logs sent too much data');
    return { status: response.status, text };
  };
}

/** The report's code from its link, or null if this isn't one. */
export function reportCode(link: string): string | null {
  const text = link.trim();
  if (!URL.canParse(text)) return null;
  const url = new URL(text);
  if (url.protocol !== 'https:' || !/^([a-z-]+\.)?warcraftlogs\.com$/.test(url.hostname)) {
    return null;
  }
  return url.pathname.match(/^\/reports\/((?:a:)?[A-Za-z0-9]{16})\/?$/)?.[1] ?? null;
}

export const reportLink = (code: string) => `https://forever.warcraftlogs.com/reports/${code}`;

const Named = z.object({ name: z.string() }).nullish();
const Fight = z.object({
  id: z.number(),
  encounterID: z.number(),
  name: z.string(),
  kill: z.boolean().nullish(),
  inProgress: z.boolean().nullish(),
  startTime: z.number(),
  endTime: z.number(),
  gameZone: Named,
  friendlyPlayers: z.array(z.number().nullable()).nullish(),
  friendlySpecs: z.array(z.unknown()).nullish().catch(null),
});
const Report = z.object({
  title: z.string(),
  startTime: z.number(),
  endTime: z.number(),
  zone: Named,
  fights: z.array(Fight.nullable()).nullish(),
  masterData: z
    .object({
      actors: z
        .array(
          z.object({ id: z.number(), name: z.string(), subType: z.string().nullish() }).nullable(),
        )
        .nullish(),
    })
    .nullish(),
});
const Problems = z.array(z.object({ message: z.string() })).nullish();
const answer = <T extends z.ZodType>(report: T) =>
  z.object({
    errors: Problems,
    data: z.object({ reportData: z.object({ report: report.nullish() }).nullish() }).nullish(),
  });

const FIGHTS = `query ($code: String!) { reportData { report(code: $code) {
  title startTime endTime zone { name }
  fights { id encounterID name kill inProgress startTime endTime gameZone { name } friendlyPlayers friendlySpecs }
  masterData { actors(type: "Player") { id name subType } }
} } }`;

const KINDS = ['CombatantInfo', 'Buffs', 'Casts'] as const;
type Kind = (typeof KINDS)[number];

const EVENTS = `query ($code: String!, $fights: [Int], $start: Float, $end: Float, $filter: String) {
  reportData { report(code: $code) {
    events(dataType: KIND, fightIDs: $fights, startTime: $start, endTime: $end, filterExpression: $filter, limit: 10000) {
      data nextPageTimestamp
    }
  } }
}`;

const Events = z.object({
  events: z
    .object({ data: z.array(z.unknown()), nextPageTimestamp: z.number().nullish() })
    .nullish(),
});

const Event = z.object({
  type: z.string(),
  timestamp: z.number(),
  fight: z.number().nullish(),
  sourceID: z.number().optional(),
  targetID: z.number().optional(),
  abilityGameID: z.number().optional(),
  ability: z.object({ guid: z.number().optional(), name: z.string().optional() }).optional(),
  auras: z
    .array(z.object({ ability: z.number(), name: z.string().nullish() }))
    .optional()
    .catch(undefined),
  gear: z
    .array(z.object({ temporaryEnchant: z.number().nullish() }))
    .optional()
    .catch(undefined),
});
type Event = z.infer<typeof Event>;

const LISTED = [...CONSUME_OF_SPELL.keys()].filter((x) => x !== WELL_FED);
const FILTERS: Record<Kind, string | null> = {
  // These events hold every buff and all gear, and there is one per raider and fight.
  CombatantInfo: null,
  Buffs: `ability.name = "${WELL_FED_NAME}" or ability.id in (${LISTED.join(', ')})`,
  Casts: `ability.id in (${LISTED.join(', ')})`,
};

const MANA_FILTER = `ability.id in (${[...MANA_KIND_OF.keys()].join(', ')})`;
const LEFT_OUT_FILTER = `ability.id in (${[...LEFT_OUT.keys()].join(', ')})`;

export interface ReadReport {
  log: FoundLog;
  start: string;
  uploading: boolean;
}

function refused(status: number, problems: string[]): UserError | null {
  const said = problems.join(' ');
  if (status === 429) {
    return new UserError(502, 'Warcraft Logs is getting too many requests. Try again in an hour');
  }
  if (/permission|private/i.test(said)) {
    return new UserError(
      400,
      'That report is private. On Warcraft Logs, set it to Public or Unlisted, then try again',
    );
  }
  if (/archived/i.test(said)) {
    return new UserError(400, 'Warcraft Logs has archived that report, so it can’t be read');
  }
  if (/exist|not found/i.test(said)) return null;
  if (status !== 200) {
    return new UserError(502, `Warcraft Logs answered with error ${status}`);
  }
  return new UserError(502, `Warcraft Logs refused: ${said.slice(0, 200) || 'no reason given'}`);
}

/** Reads which consumes each raider had on each boss. */
export async function readReport(
  call: WarcraftLogs,
  code: string,
  now: () => Date,
): Promise<ReadReport> {
  const end = Date.now() + TOTAL_MS;
  /** Null if this site doesn't know the report. */
  const ask = async <T extends z.ZodType>(
    site: Site,
    shape: T,
    query: string,
    variables: object,
  ): Promise<z.infer<T> | null> => {
    if (Date.now() > end) {
      throw new UserError(504, 'Warcraft Logs is slow right now. Try again in a few minutes');
    }
    let reply: Awaited<ReturnType<WarcraftLogs>>;
    try {
      reply = await call(site, query, { code, ...variables });
    } catch (error) {
      if (error instanceof UserError) throw error;
      throw new UserError(502, 'Warcraft Logs did not answer. Try again in a few minutes');
    }
    const found = parse(answer(shape), reply.text);
    const problems = found?.errors?.map((x) => x.message) ?? [];
    if (reply.status !== 200 || problems.length > 0) {
      const problem = refused(reply.status, problems);
      if (problem) throw problem;
      return null;
    }
    if (!found) throw new UserError(502, 'Warcraft Logs sent something this site can’t read');
    return (found.data?.reportData?.report as z.infer<T> | null | undefined) ?? null;
  };

  let site: Site = 'forever';
  let report: z.infer<typeof Report> | null = null;
  for (site of SITES) {
    report = await ask(site, Report, FIGHTS, {});
    if (report) break;
  }
  if (!report) {
    throw new UserError(404, 'Warcraft Logs has no report at that link. It may have been deleted');
  }

  const bosses = (report.fights ?? [])
    .flatMap((f) => (f && f.encounterID > 0 && !f.inProgress ? [f] : []))
    .slice(0, MAX_FIGHTS);
  const uploading =
    (report.fights ?? []).some((f) => f?.inProgress) ||
    now().getTime() - report.endTime < 10 * 60_000;
  const start = new Date(report.startTime).toISOString();
  const actors = new Map((report.masterData?.actors ?? []).flatMap((a) => (a ? [[a.id, a]] : [])));
  if (bosses.length === 0) {
    throw new UserError(400, 'That report has no bosses in it yet');
  }

  const last = Math.max(...bosses.map((f) => f.endTime));
  const eventsOf = async (
    kind: Kind,
    fights: number[] | null = bosses.map((f) => f.id),
    filter: string | null = FILTERS[kind],
    until = last,
  ): Promise<Event[]> => {
    const events: Event[] = [];
    let from: number | null = fights ? Math.min(...bosses.map((f) => f.startTime)) : 0;
    while (from !== null) {
      const page: z.infer<typeof Events> | null = await ask(
        site,
        Events,
        EVENTS.replace('KIND', kind),
        { fights, start: from, end: until, filter },
      );
      for (const raw of page?.events?.data ?? []) {
        const event = Event.safeParse(raw);
        if (event.success) events.push(event.data);
      }
      const next: number | null = page?.events?.nextPageTimestamp ?? null;
      // A page that doesn't move on would never end.
      from = next !== null && next > from ? next : null;
    }
    return events;
  };
  const [info, buffs, casts, mana, between] = await Promise.all([
    eventsOf('CombatantInfo'),
    eventsOf('Buffs'),
    eventsOf('Casts'),
    // Trash too, and what was used between fights. The rest of a report is worth having without it.
    eventsOf('Casts', null, MANA_FILTER, report.endTime - report.startTime).catch(() => null),
    // The game leaves some consumes out of its list at the pull, so look for when they were drunk.
    // Without this answer they show as not in the log, which is no reason to fail.
    eventsOf('Buffs', null, LEFT_OUT_FILTER).catch((): Event[] => []),
  ]);

  const raiders: FoundLog['raiders'] = [];
  const places = new Map<number, number>();
  const placeOf = (actor: number): number | null => {
    const known = places.get(actor);
    if (known !== undefined) return known;
    const player = actors.get(actor);
    if (!player) return null;
    places.set(actor, raiders.length);
    raiders.push({ name: player.name, className: player.subType ?? '' });
    return raiders.length - 1;
  };
  const byFight = (events: Event[], who: 'sourceID' | 'targetID') => {
    const groups = new Map<string, Event[]>();
    for (const e of events) {
      const key = `${e.fight}/${e[who]}`;
      const group = groups.get(key);
      if (group) group.push(e);
      else groups.set(key, [e]);
    }
    return groups;
  };
  const [infoOf, buffsOf, castsOf] = [
    byFight(info, 'sourceID'),
    byFight(buffs, 'targetID'),
    byFight(casts, 'sourceID'),
  ];

  const changesOf = new Map<number, BuffChange[]>();
  for (const e of between) {
    const spell = e.abilityGameID ?? e.ability?.guid;
    if (e.targetID === undefined || spell === undefined || !LEFT_OUT.has(spell)) continue;
    const changes = changesOf.get(e.targetID) ?? [];
    changes.push({ spell, at: e.timestamp, on: e.type !== 'removebuff' });
    changesOf.set(e.targetID, changes);
  }

  const fights = bosses.map((f): FoundFight => {
    const zone = f.gameZone?.name ?? report.zone?.name;
    return {
      boss: f.name,
      at: Math.round(report.startTime + f.startTime),
      kill: f.kill === true,
      typeId: RAID_TYPES.find((t) => t.name === zone)?.id ?? null,
      raiders: (f.friendlyPlayers ?? []).flatMap((actor, i): FoundRaider[] => {
        const who = actor === null ? null : placeOf(actor);
        if (who === null) return [];
        const key = `${f.id}/${actor}`;
        const spec = f.friendlySpecs?.[i];
        const held = heldAt(changesOf.get(actor as number) ?? [], f.startTime);
        return [
          {
            who,
            spec: typeof spec === 'string' ? spec : null,
            ...foundOn(infoOf.get(key)?.[0], buffsOf.get(key) ?? [], castsOf.get(key) ?? [], held),
          },
        ];
      }),
    };
  });
  const uses = mana?.flatMap((e): ManaUse[] => {
    const spell = e.abilityGameID ?? e.ability?.guid;
    if (e.type !== 'cast' || e.sourceID === undefined || !spell || !MANA_KIND_OF.has(spell)) {
      return [];
    }
    const who = placeOf(e.sourceID);
    if (who === null) return [];
    const boss = bosses.some((f) => f.startTime <= e.timestamp && e.timestamp <= f.endTime);
    return [{ who, spell, at: Math.round(report.startTime + e.timestamp), boss }];
  });
  return {
    log: { title: report.title.slice(0, 100), raiders, fights, ...(uses && { mana: uses }) },
    start,
    uploading,
  };
}

const spellIn = (id: number | undefined, name: string | null | undefined): number | null => {
  if (name === WELL_FED_NAME) return WELL_FED;
  return id !== undefined && id !== WELL_FED && CONSUME_OF_SPELL.has(id) ? id : null;
};

function foundOn(
  info: Event | undefined,
  buffs: Event[],
  casts: Event[],
  held: number[],
): Pick<FoundRaider, 'pull' | 'later' | 'listed' | 'weapon'> {
  const pull = new Set([
    ...(info?.auras ?? []).flatMap((a) => spellIn(a.ability, a.name) ?? []),
    ...held,
  ]);
  const later = new Set<number>();
  for (const e of buffs) {
    const known = spellIn(e.abilityGameID ?? e.ability?.guid, e.ability?.name);
    // Only food is asked for by its name, so what isn't on the lists must be food.
    const spell = known ?? WELL_FED;
    if (pull.has(spell) || later.has(spell)) continue;
    // A buff that ends or is renewed before it ever starts was there at the pull.
    if (e.type === 'applybuff') later.add(spell);
    else pull.add(spell);
  }
  for (const e of casts) {
    const spell = spellIn(e.abilityGameID ?? e.ability?.guid, null);
    if (e.type === 'cast' && spell !== null && !pull.has(spell)) later.add(spell);
  }
  return {
    pull: [...pull],
    later: [...later],
    listed: (info?.auras ?? []).length > 0,
    weapon: info?.gear
      ? [...new Set(info.gear.flatMap((g) => (g.temporaryEnchant ? [g.temporaryEnchant] : [])))]
      : null,
  };
}
