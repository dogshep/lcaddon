import { spellOf } from '../src/index.ts';

/** Lines in the form of the game's combat log file, with made-up people. */
const pad = (n: number, size = 2) => String(n).padStart(size, '0');
/** Written by a computer 5 hours behind UTC. */
const stamp = (at: number) => {
  const d = new Date(at - 5 * 3_600_000);
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${d.getUTCFullYear()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}.${pad(d.getUTCMilliseconds(), 3)}-5`;
};
export const line = (at: number, text: string) => `${stamp(at)}  ${text}`;
const who = (n: number, name: string) =>
  `Player-1-${pad(n, 8)},"${name}-Normal-US",0x512,0x80000000`;

export const FOOD_MARK = 1243969;

export const zone = (at: number, id: number, name: string) =>
  line(at, `ZONE_CHANGE,${id},"${name}",242`);
export const pulled = (at: number, boss: string, instance: number) =>
  line(at, `ENCOUNTER_START,3337,"${boss}",242,20,${instance}`);
export const ended = (at: number, boss: string, kill: boolean) =>
  line(at, `ENCOUNTER_END,3337,"${boss}",242,20,${kill ? 1 : 0},130916`);
export const person = (at: number, n: number, cls: number, buffs: number[], oils: number[] = []) =>
  line(
    at,
    `COMBATANT_INFO,Player-1-${pad(n, 8)},0,352,378,304,189,189,0,0,0,77,77,77,0,0,0,0,0,0,0,0,0,0,2310,${cls},[(104922,129582,5),(104924,129584,5)],(0,0,0,0),[(12587,63,(),(),()),${oils.map((x) => `(279910,62,(1896,${x},0),(),())`).join()}],[${buffs.map((x) => `Player-1-${pad(n, 8)},${x},1`).join()}],1,0,0,0`,
  );
export const buff = (
  at: number,
  change: 'APPLIED' | 'REFRESH' | 'REMOVED',
  n: number,
  name: string,
  spell: number,
) => line(at, `SPELL_AURA_${change},${who(n, name)},${who(n, name)},${spell},"Buff",0x1,BUFF`);
export const cast = (at: number, n: number, name: string, spell: number, spellName: string) =>
  line(
    at,
    `SPELL_CAST_SUCCESS,${who(n, name)},0000000000000000,nil,0x80000000,0x80000000,${spell},"${spellName}",0x1,Player-1-${pad(n, 8)},0000000000000000,989`,
  );

/** A warrior with everything he needs and a priest without a flask, on one boss. */
export function sampleFile(at: number): string {
  return [
    line(
      at - 9000,
      'COMBAT_LOG_VERSION,22,ADVANCED_LOG_ENABLED,1,BUILD_VERSION,1.60.1,PROJECT_ID,18',
    ),
    zone(at - 8000, 2981, 'Hyjal Summit'),
    buff(at - 7000, 'APPLIED', 2, 'Bree-Holy', spellOf("Greater Cleric's Elixir")),
    pulled(at, 'Bandalar, Test Guardian', 2981),
    person(
      at,
      1,
      1491,
      [spellOf('Flask of Natural Aggression'), spellOf('Elixir of the Mongoose'), FOOD_MARK],
      [1643],
    ),
    person(at, 2, 1487, [spellOf('Elixir of the Owl'), FOOD_MARK]),
    cast(at + 1000, 1, 'Aldo-Tankard', 23894, 'Bloodthirst'),
    cast(at + 1000, 2, 'Bree-Holy', 25315, 'Renew'),
    cast(at + 2000, 1, 'Aldo-Tankard', spellOf('Mighty Rage Potion'), 'Mighty Rage'),
    ended(at + 90_000, 'Bandalar, Test Guardian', true),
  ].join('\r\n');
}
