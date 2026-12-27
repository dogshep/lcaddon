/** The versions of the game a trophy can come from, in the order the home page shows them. */
export const GAMES = [
  { id: 'forever', name: 'Forever' },
  { id: 'sod', name: 'Season of Discovery' },
  { id: 'mop', name: 'Mists of Pandaria Classic' },
  { id: 'cata', name: 'Cataclysm Classic' },
  { id: 'wrath', name: 'Wrath of the Lich King Classic' },
  { id: 'tbc', name: 'Burning Crusade Classic' },
  { id: 'classic', name: 'Classic' },
] as const;

export type GameId = (typeof GAMES)[number]['id'];
