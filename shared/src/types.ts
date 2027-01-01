export type Role = 'tank' | 'healer' | 'melee' | 'ranged';
export type SignupStatus = 'going' | 'late' | 'tentative' | 'bench' | 'absent';
export type ClassName =
  'Druid' | 'Hunter' | 'Mage' | 'Paladin' | 'Priest' | 'Rogue' | 'Shaman' | 'Warlock' | 'Warrior';

/** A person who signed up. `id` is a one-way code, never a Discord ID. */
export interface Signup {
  id: string;
  name: string;
  className: ClassName | null;
  spec: string | null;
  role: Role | null;
  status: SignupStatus;
  order: number;
  manual?: boolean;
  /** What an officer typed, when the matched character's name is shown instead. Never saved. */
  addedAs?: string;
  /** Mains get spots before alts. */
  alt?: boolean;
  /** A healer who can also play damage. Only known while a night is split, never saved or sent. */
  damageToo?: true;
  /** Got no 10-player spot last week. Only known while a night is split, never saved. */
  missed?: true;
  /** The main signup of the same player, for an alt added by an officer. */
  altOf?: string;
}

export interface Reserve {
  character: string;
  /** Same one-way code as `Signup.id`, when softres.it knows the Discord user. */
  playerId: string | null;
  className: string;
  spec: string;
  itemId: number;
  item: string;
  boss: string;
}

export interface Sheet {
  id: string;
  reserves: Reserve[];
  refreshedAt: string | null;
  source: 'auto' | 'pasted' | null;
  error: string | null;
}

/** `max: null` means there is no upper limit. */
export interface Range {
  min: number;
  max: number | null;
}

export interface Targets {
  tanks: Range;
  healers: Range;
  /** Ids from the buff list. */
  buffs: string[];
}

export interface Raid {
  id: string;
  typeId: string;
  name: string;
  size: number;
  startTime: string;
  sheetId: string | null;
  /** The sheet it had before the night went to MS > OS, for switching back. */
  sheetAside?: string;
  targets: Targets;
}

export type NightStatus = 'open' | 'locked' | 'finished';

export interface Night {
  id: string;
  title: string;
  startTime: string;
  eventId: string | null;
  status: NightStatus;
  raids: Raid[];
  /** Who raided in each raid, once officers finish the night. */
  raided?: Record<string, string[]>;
  /** The signup was posted, but its softres.it sheet was not made. */
  sheetMissing?: boolean;
  /** Loot goes by main spec over off-spec rolls. Without it, soft reserves decide. */
  msOs?: true;
  /** The signup in Discord may still name the loot rule from before. */
  signupBehind?: true;
  /** Not a raid night: it only holds the loot of a raid nobody planned. */
  lootOnly?: true;
}

/** Ties a character to a raid until the weekly reset. */
export interface SaveEntry {
  id: string;
  className: ClassName | null;
  typeId: string;
  raid: string;
  nightId: string;
}

export interface Placed {
  id: string;
  /** A pinned person stays in this raid when the night is split again. */
  pinned: boolean;
}

/** One entry per spot, in groups of five. `null` is an open pug spot. */
export type Slots = (Placed | null)[];

export interface Rosters {
  slots: Record<string, Slots>;
  /** People an officer has chosen to sit out. */
  benched: string[];
}

export interface Pair {
  a: string;
  b: string;
  kind: 'together' | 'apart';
}

export interface SplitRules {
  /** Text to look for in item names, such as "of the Sentinel". */
  importantItems: string[];
  pairs: Pair[];
  /** People who help carry a raid, to spread evenly. */
  anchors: string[];
}

/** Signups that belong to one player, who can only be in one place at a time. */
export const playerOf = (signup: Signup) => signup.altOf ?? signup.id;

export interface Person extends Signup {
  character: string | null;
  reserves: Reserve[];
}

/** `id` is an officer's or reviewer's id, `shared` for the shared link or `schedule` for automatic posts. */
export interface Who {
  id: string;
  name: string;
}

export interface OfficerInfo extends Who {
  createdAt: string;
  /** Eastern date the link was last used, or null if it never was. */
  lastUsed: string | null;
}

export interface OfficersView {
  you: string;
  officers: OfficerInfo[];
  /** People with a view-only link. */
  reviewers: OfficerInfo[];
  sharedLink: boolean;
}

/** One change. `text` continues the name, as in "moved Moro from Raid 1 to Raid 2". */
export interface ActivityEntry {
  id: string;
  at: string;
  who: Who;
  text: string;
  night: { id: string; title: string } | null;
}

export interface ActivityView {
  entries: ActivityEntry[];
  /** Where to continue, or null at the end. */
  after: string | null;
}
