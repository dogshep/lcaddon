import { MS_OS_LINE, type Night, sheetLinks } from '@raid/shared';
import { sheetIds } from '../nights/records.ts';

export const RESERVE = 'Reserve your loot: ';

/** What a night's signup in Discord says about loot, or null if there is nothing to say. */
export function lootLine(night: Night): string | null {
  if (night.msOs) return MS_OS_LINE;
  const links = sheetLinks({ night, sheets: sheetIds(night).map((id) => ({ id })) });
  if (links.length === 0) return null;
  return RESERVE + links.map(({ url, raids }) => (raids ? `${url} (${raids})` : url)).join(', ');
}

/** Whether the planner posted this signup for the night. */
export const isOurs = (description: string, night: Night) =>
  description.includes(`/night/${night.id}`);

/** The same text with only its loot line changed. A missing one goes above the page's link. */
export function withLootLine(description: string, night: Night): string {
  const line = lootLine(night);
  if (!line) return description;
  const lines = description.split('\n');
  const old = lines.findLastIndex((x) => x.startsWith(RESERVE) || x.trim() === MS_OS_LINE);
  const link = lines.findLastIndex((x) => isOurs(x, night));
  if (old >= 0) lines[old] = line;
  else lines.splice(link < 0 ? lines.length : link, 0, line);
  return lines.join('\n');
}
