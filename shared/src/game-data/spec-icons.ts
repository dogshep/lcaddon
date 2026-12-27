import { RAID_HELPER_SPECS } from './classes.ts';

/**
 * The Discord emoji Raid-Helper shows for each spec of its WoW Forever template. They are in every
 * event it returns, under `classes`, so new specs can be copied from there.
 */
const EMOJI: Record<string, string> = {
  Protection: '637564444834136065',
  Protection1: '637564297647489034',
  Guardian: '637564171696734209',
  Arms: '637564445031399474',
  Fury: '637564445215948810',
  Retribution: '637564297953673216',
  Feral: '597939529592078336',
  Assassination: '637564351707873324',
  Combat: '637564352333086720',
  Subtlety: '637564352169508892',
  Survival: '1563746629343912049',
  Enhancement: '637564379772223489',
  Arcane: '637564231545389056',
  Fire: '637564231239073802',
  Frost: '637564231469891594',
  Affliction: '637564406984867861',
  Demonology: '637564407001513984',
  Destruction: '637564406682877964',
  Beastmastery: '1563746599866335233',
  Marksmanship: '1563746687288082544',
  Balance: '637564171994529798',
  Shadow: '637564323291725825',
  Smite: '887257034066653184',
  Elemental: '637564379595931649',
  Discipline: '1563746785044988016',
  Holy: '637564323530539019',
  Holy1: '637564297622454272',
  Restoration: '637564172007112723',
  Restoration1: '637564379847458846',
};

export interface SpecIcon {
  /** Discord shows this instead of the picture when it may not use the emoji. */
  name: string;
  id: string;
}

export function specIcon(className: string | null, spec: string | null): SpecIcon | null {
  const [key] =
    Object.entries(RAID_HELPER_SPECS).find(
      ([, info]) => info.className === className && info.spec === spec,
    ) ?? [];
  const id = key && EMOJI[key];
  return id ? { name: `${className}${spec}`.replace(/\W/g, ''), id } : null;
}

export const iconUrl = ({ id }: SpecIcon) => `https://cdn.discordapp.com/emojis/${id}.webp?size=48`;
