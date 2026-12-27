import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename } from 'node:path';
import {
  CLASS_COLORS,
  type JobsPost,
  type PostedPerson,
  type RosterPost,
  type SpecIcon,
  withoutReservesIn,
} from '@raid/shared';
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import satori, { type Font } from 'satori';
import files from '../../picture-files.json' with { type: 'json' };

/** Gets a spec icon as a PNG, or null if it cannot be read. */
export type IconReader = (icon: SpecIcon) => Promise<Uint8Array | null>;

const ICON_TIMEOUT_MS = 5_000;

/** Reads each icon from Discord once and keeps it. */
export function connectIcons(send: typeof fetch = fetch): IconReader {
  const kept = new Map<string, Uint8Array>();
  return async ({ id }) => {
    const known = kept.get(id);
    if (known) return known;
    try {
      const response = await send(`https://cdn.discordapp.com/emojis/${id}.png?size=64`, {
        signal: AbortSignal.timeout(ICON_TIMEOUT_MS),
      });
      if (!response.ok) return null;
      const icon = new Uint8Array(await response.arrayBuffer());
      kept.set(id, icon);
      return icon;
    } catch {
      return null;
    }
  };
}

/** Discord shows a picture about 550 wide, so everything here appears at roughly half this size. */
const WIDTH = 1000;
const EDGE = 24;
const GAP = 12;
const COLUMNS = 4;
const COLUMN = (WIDTH - 2 * EDGE - (COLUMNS - 1) * GAP) / COLUMNS;

/** The colors of the guild's sign, as on the site. */
const LOOK = {
  ground: '#0c090a',
  panel: '#191314',
  line: '#463638',
  text: '#f6f1ea',
  muted: '#b9aaa6',
  faint: '#8b7f7d',
  neon: '#ff5a64',
  accent: '#ffd75e',
};

type Child = Element | string;
interface Element {
  type: string;
  key: null;
  props: Record<string, unknown>;
}

const box = (style: Record<string, unknown>, ...children: Child[]): Element => ({
  type: 'div',
  key: null,
  props: { style: { display: 'flex', ...style }, children },
});

const oneLine = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };

/** The fonts have no emoji, which would show as empty boxes. */
const readable = (name: string) =>
  name.replace(/\p{Extended_Pictographic}|\u200d|\ufe0f/gu, '').trim() || '?';

function iconOf({ spec, className }: PostedPerson, picture: string | undefined): Element {
  const size = { width: 30, height: 30, borderRadius: 5, flexShrink: 0 };
  if (picture) {
    return { type: 'img', key: null, props: { src: picture, width: 30, height: 30, style: size } };
  }
  return box(
    {
      ...size,
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: 20,
      color: LOOK.ground,
      background: className ? CLASS_COLORS[className] : LOOK.muted,
    },
    spec?.[0] ?? '?',
  );
}

/** Drawn, because the fonts have no such sign. */
const cross = (): Element => ({
  type: 'svg',
  key: null,
  props: {
    width: 20,
    height: 20,
    viewBox: '0 0 20 20',
    style: { flexShrink: 0 },
    children: [
      {
        type: 'path',
        key: null,
        props: { d: 'M3 3L17 17M17 3L3 17', stroke: LOOK.neon, strokeWidth: 4 },
      },
    ],
  },
});

const spot = (color: string, background: string, ...children: Child[]) =>
  box(
    {
      height: 42,
      marginTop: 4,
      padding: '0 8px',
      alignItems: 'center',
      gap: 8,
      borderLeft: `4px solid ${color}`,
      borderRadius: 4,
      background,
      color,
      fontSize: 24,
    },
    ...children,
  );

function raidBox(raid: RosterPost['raids'][number], pictures: Map<string, string>) {
  // At least two wide, so there is room for the raid's name.
  const columns = Math.min(COLUMNS, Math.max(2, raid.groups.length));
  return box(
    { flexDirection: 'column', width: columns * COLUMN + (columns - 1) * GAP },
    box(
      { alignItems: 'baseline', gap: 14 },
      box({ fontFamily: 'Tilt Neon', fontSize: 38, color: LOOK.neon }, readable(raid.name)),
      box({ fontSize: 22, color: LOOK.muted, ...oneLine }, raid.about),
    ),
    ...(raid.pugs
      ? [box({ fontSize: 22, color: LOOK.accent }, `Open for pugs: ${raid.pugs}`)]
      : []),
    box(
      { flexWrap: 'wrap', gap: GAP, marginTop: 8 },
      ...raid.groups.map((group) =>
        box(
          { flexDirection: 'column', width: COLUMN },
          box({ fontSize: 20, color: LOOK.muted }, group.name),
          ...group.people.map((p) => {
            const color = p.className ? CLASS_COLORS[p.className] : LOOK.text;
            return spot(
              color,
              `${color}26`,
              iconOf(p, pictures.get(p.icon?.id ?? '')),
              box({ ...oneLine, display: 'block', flexGrow: 1, flexBasis: 0 }, readable(p.name)),
              ...(p.reserved ? [] : [cross()]),
            );
          }),
          ...Array.from({ length: group.open }, () =>
            spot(LOOK.line, LOOK.panel, box({ color: LOOK.faint }, 'Open')),
          ),
        ),
      ),
    ),
  );
}

let ready: Promise<Font[]> | undefined;

/** Loads the fonts and the drawing program, once and only when a picture is needed. */
async function start(): Promise<Font[]> {
  const packages = createRequire(import.meta.url);
  const [program, neon, ...sans] = files.map((file) => {
    // In a release the files are beside the bundle, because there are no packages.
    const beside = new URL(`./assets/${basename(file)}`, import.meta.url);
    return readFileSync(existsSync(beside) ? beside : packages.resolve(file));
  });
  if (!program || !neon) throw new Error('The files for drawing pictures are missing');
  await initWasm(program);
  return [
    ...sans.map((data, i) => ({ name: `Sans ${i}`, data, weight: 600 as const })),
    { name: 'Tilt Neon', data: neon, weight: 400 as const },
  ];
}

const JOB_COLUMN = (WIDTH - 2 * EDGE - GAP) / 2;

/** A person with a job, beside others who share it. */
function chip(person: PostedPerson | null, turn: number | null, pictures: Map<string, string>) {
  const color = person ? (person.className ? CLASS_COLORS[person.className] : LOOK.text) : null;
  return box(
    { alignItems: 'center', gap: 8, maxWidth: '100%', fontSize: 24, color: color ?? LOOK.accent },
    ...(turn ? [box({ color: LOOK.muted, flexShrink: 0 }, `${turn}.`)] : []),
    ...(person ? [iconOf(person, pictures.get(person.icon?.id ?? ''))] : []),
    box({ ...oneLine, display: 'block' }, person ? readable(person.name) : 'Open'),
  );
}

function jobsBox(raid: JobsPost['raids'][number], pictures: Map<string, string>) {
  return box(
    { flexDirection: 'column', width: WIDTH - 2 * EDGE },
    box({ fontFamily: 'Tilt Neon', fontSize: 38, color: LOOK.neon }, readable(raid.name)),
    box(
      { flexWrap: 'wrap', gap: GAP, marginTop: 8 },
      ...raid.bosses.map((boss) =>
        box(
          {
            flexDirection: 'column',
            gap: 12,
            width: raid.bosses.length === 1 ? WIDTH - 2 * EDGE : JOB_COLUMN,
            boxSizing: 'border-box',
            padding: '12px 16px 16px',
            borderRadius: 8,
            background: LOOK.panel,
          },
          box({ fontSize: 28 }, readable(boss.name)),
          ...boss.jobs.map((job) =>
            box(
              { flexDirection: 'column', gap: 4 },
              box({ fontSize: 22, color: LOOK.muted }, readable(job.name)),
              ...(job.tip ? [box({ fontSize: 20, color: LOOK.faint }, readable(job.tip))] : []),
              box(
                { flexWrap: 'wrap', columnGap: 24, rowGap: 6 },
                ...job.people.map((p, i) => chip(p, job.inOrder ? i + 1 : null, pictures)),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

/** Draws a page as a PNG. The people are only needed for their icons. */
async function draw(
  people: PostedPerson[],
  readIcon: IconReader,
  content: (pictures: Map<string, string>) => Element[],
): Promise<Uint8Array> {
  ready ??= start();
  const fonts = await ready.catch((error) => {
    ready = undefined;
    throw error;
  });
  const icons = new Map(people.flatMap((p) => p.icon ?? []).map((icon) => [icon.id, icon]));
  const pictures = new Map<string, string>();
  await Promise.all(
    [...icons.values()].map(async (icon) => {
      const png = await readIcon(icon);
      if (png) {
        pictures.set(icon.id, `data:image/png;base64,${Buffer.from(png).toString('base64')}`);
      }
    }),
  );
  const page = box(
    {
      width: WIDTH,
      padding: EDGE,
      flexWrap: 'wrap',
      columnGap: GAP,
      rowGap: 22,
      background: LOOK.ground,
      color: LOOK.text,
      fontFamily: fonts
        .map((f) => f.name)
        .filter((name) => name.startsWith('Sans'))
        .join(', '),
      fontWeight: 600,
    },
    ...content(pictures),
  );
  const svg = await satori(page, { width: WIDTH, fonts });
  const drawing = new Resvg(svg);
  const image = drawing.render();
  const png = image.asPng();
  // This memory is outside JavaScript's own, so nothing else frees it.
  image.free();
  drawing.free();
  return png;
}

/** Draws the rosters as a PNG. */
export const drawRosters = (post: RosterPost, readIcon: IconReader) =>
  draw(
    post.raids.flatMap((raid) => raid.groups.flatMap((g) => g.people)),
    readIcon,
    (pictures) => [
      ...post.raids.map((raid) => raidBox(raid, pictures)),
      ...(post.raids.some((raid) => withoutReservesIn(raid).length > 0)
        ? [
            box(
              { width: '100%', alignItems: 'center', gap: 10, fontSize: 22, color: LOOK.muted },
              cross(),
              'No soft reserves when this was posted',
            ),
          ]
        : []),
    ],
  );

/** Draws the boss jobs as a PNG. */
export const drawJobs = (post: JobsPost, readIcon: IconReader) =>
  draw(
    post.raids.flatMap((raid) =>
      raid.bosses.flatMap((b) => b.jobs.flatMap((j) => j.people.flatMap((p) => p ?? []))),
    ),
    readIcon,
    (pictures) => post.raids.map((raid) => jobsBox(raid, pictures)),
  );
