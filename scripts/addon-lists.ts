// Writes the consume lists into the addon, so the ready check and the site ask for the same things.
// Run `npm run addon:lists` after changing shared/src/game-data/consumes.ts.
import { writeFileSync } from 'node:fs';
import { CONSUME_LISTS, LEFT_OUT, spellOf } from '../shared/src/game-data/consumes.ts';

export const ADDON_LISTS = 'addon/LastCallRaids/Consumes.lua';

const quoted = (text: string) => `"${text.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;

export function consumesLua(): string {
  const flasks = new Set<number>();
  const groups = new Map<string, string>();
  const specs: string[] = [];
  for (const [className, bySpec] of Object.entries(CONSUME_LISTS)) {
    specs.push(`  [${quoted(className)}] = {`);
    for (const [spec, list] of Object.entries(bySpec)) {
      for (const flask of list.flask) flasks.add(spellOf(flask));
      const names = list.elixirs.map((group) => {
        const spells = group.any.map(spellOf);
        // The game leaves some out of what a log sees at the pull, and maybe out of this check too.
        const hidden = spells.some((x) => LEFT_OUT.get(x)?.until === Number.POSITIVE_INFINITY);
        const [first = '', ...rest] = group.any.length > 1 ? group.name : (group.any[0] ?? '');
        const label = (group.any.length > 1 ? first.toLowerCase() : first) + rest.join('');
        const key = `g${[...groups.keys()].indexOf(label) + 1 || groups.size + 1}`;
        groups.set(
          label,
          `local ${key} = { name = ${quoted(label)}, hidden = ${hidden}, spells = { ${spells.join(', ')} } }`,
        );
        return key;
      });
      specs.push(`    [${quoted(spec)}] = { ${names.join(', ')} },`);
    }
    specs.push('  },');
  }
  // Every flask a list names. Any of them counts as having one.
  return [
    "-- Written by `npm run addon:lists` from the planner's game data. Do not edit it here.",
    'local _, LC = ...',
    '',
    ...groups.values(),
    '',
    'LC.Consumes = {}',
    '',
    `LC.Consumes.flasks = { ${[...flasks].sort((a, b) => a - b).join(', ')} }`,
    '',
    '-- The elixirs each spec needs, by class and spec.',
    'LC.Consumes.elixirs = {',
    ...specs,
    '}',
    '',
  ].join('\n');
}

if (import.meta.main) writeFileSync(ADDON_LISTS, consumesLua());
