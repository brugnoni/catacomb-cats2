import { type EventResult, type Outcome } from "./events";
import { type Difficulty } from "../progression";
import { type MapNode, type MapStep, type RouteKind } from "./map";

export interface Ability {
  id: string;
  name: string;
  cost: number;
  power: number;
  target:
    "enemy" | "ally" | "self" | "all-allies" | "all-enemies" | "fallen-ally";
  effect?:
    | "guard"
    | "fury"
    | "heal"
    | "taunt"
    | "counter"
    | "ap"
    | "heal-all"
    | "cleave"
    | "pierce"
    | "line"
    | "revive"
    | "burn"
    | "roar"
    | "mirage"
    | "mark"
    | "finish"
    | "smoke"
    | "ward"
    | "bash"
    | "rally"
    | "bloom";
  turnLimit?: number;
  roomLimit?: number;
  cooldownTurns?: number;
  cooldownGroup?: string;
  /** Damage shares of a line, when it is not Dagger line's. */
  falloff?: readonly number[];
  /** Turns a shield lasts, when it is not the usual. */
  duration?: number;
  /** Percent of the HP damage this skill deals that heals the caster. */
  lifesteal?: number;
  /** Healing beyond the target's missing HP becomes its shield. */
  overflowShield?: boolean;
}

/** Attacks that hurt enemies: every skill without a support effect. */
export const isDamaging = (ability: Ability): boolean =>
  !ability.effect ||
  ability.effect === "pierce" ||
  ability.effect === "cleave" ||
  ability.effect === "line" ||
  ability.effect === "finish" ||
  ability.effect === "bash" ||
  ability.effect === "bloom";

/** Damage shares of Dagger line: the target, the enemy behind it, and the next one. */
export const LINE_FALLOFF = [1, 0.5, 0.35] as const;

export interface Cat {
  id: string;
  name: string;
  role: string;
  color: string;
  hp: number;
  initiative: number;
  /** The basic attack first, then the skill pool. */
  abilities: Ability[];
  /** The two skills of the pool owned from the start. */
  free: readonly string[];
}

export interface Progress {
  version: 8;
  fishbones: number;
  /** Gear added to the loot pool beyond the starter set. */
  unlockedGear: string[];
  /** Locked Relics added to the loot pools (offers and Vendors). */
  unlockedRelics: string[];
  /** Camp services bought: "fortune" and "satchel". */
  services: string[];
  /** The owned Common Gear the Packed satchel starts each Run with. */
  satchelGear?: string;
  claimedRuns: string[];
  /** Victories per Expedition id; unlocks read this. */
  expeditionWins: Record<string, number>;
  /** Chosen Skin per Companion id: 1 or 2; a missing id wears the original. */
  skins: Record<string, number>;
  /** Skins bought or already worn, as "catId:n"; the original look is always free. */
  unlockedSkins: string[];
  /** Camp decorations bought. */
  decorations: string[];
  /** Bought decorations currently shown in the camp. */
  decorationsOn: string[];
  /** Achievements the player has seen unlocked (the earned ones are computed, see `src/achievements.ts`). */
  achievements: string[];
  /** Locked skills bought with Fishbones. */
  boughtSkills: string[];
  /** Equipped pair per Companion id; a missing id has the free pair. */
  skills: Record<string, string[]>;
  /** Times the Burrow lantern easter egg has paid out. */
  lampBoosts: number;
  /** Index in DIFFICULTIES of the hardest one the player may choose (0 is Normal). */
  unlockedDifficulty: number;
  /** Per Expedition, what fixes its Relic offers and drops until a Run is won or lost. */
  lootSeeds?: Record<string, number>;
}

export interface Unit {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  initiative: number;
  abilities: Ability[];
  guard: number;
  guardTurns: number;
  fury: number;
  furyTurns: number;
  curse: number;
  curseTurns: number;
  armor: number;
  reflect: number;
  reflectTurns: number;
  /** Damage taken at the start of each of its next turns, and how many remain. */
  burn: number;
  burnTurns: number;
  /** Cat only: like burn, from a Warrens Spore imp. */
  poison: number;
  poisonTurns: number;
  /** Smoke bomb: the next attack against this unit misses. */
  smoke?: true;
  /** Recoveries still to come from Bramble ward. */
  wardTurns: number;
  /** Cat only: energy left this turn; refilled when its turn begins, lost when it ends. */
  energy: number;
  /** Cat only: extra energy waiting for its next turn (Moonwell). */
  bonusEnergy: number;
  color: string;
  cooldowns: Record<string, number>;
  /** From the Gear worn; 0 without any (see GearBonus). */
  lowHpAttack: number;
  thorns: number;
  roomHeal: number;
  critBonus: number;
  gearArmor: number;
  healPower: number;
  guardPower: number;
  firstHit: number;
  damageBonus: number;
  lifestealGear: number;
  energyBonus: number;
  roomGuard: number;
  cooldownCut: number;
  /** Enemy only: Lunar mark, +3 damage per hit until the round ends. */
  marked?: boolean;
  /** Enemy only: what it declared for this round; gone once it has acted. */
  plan?: EnemyPlan;
  /** Cat a wound-up heavy blow is aimed at, until it lands. */
  mark?: string;
  /** Enemy only: its second phase has begun. */
  phase2?: boolean;
  /** Enemy only: the next plan is the warned blow. */
  blowDue?: boolean;
}

/** What just happened in the last action; the interface replays these. */
export type CombatEvent = (
  | {
      type: "avoid";
      targetId: string;
      kind: "miss" | "evade";
      crit?: undefined;
    }
  | { type: "ready"; targetId: string; name: string; crit?: undefined }
  /** An enemy turn with no hit or heal (a curse, a blessing...), so it still gets its own step. */
  | { type: "act"; targetId: string; crit?: undefined }
  | {
      type: "hit";
      targetId: string;
      damage: number;
      absorbed: number;
      crit?: boolean;
    }
  | { type: "heal"; targetId: string; amount: number; crit?: boolean }
) & {
  /** The enemy whose turn caused this event, with the round it acted in. */
  actorId?: string;
  round?: number;
  /** The log lines of that enemy turn, on its first event only. */
  lines?: string[];
};

/** One thing a Vendor sells. `id` is a Gear, Relic or Boon name, or "heal" for the service. */
export interface VendorItem {
  /** Position in the stock; kept when a reroll redraws the item. */
  slot: number;
  kind: "gear" | "relic" | "boon" | "heal";
  id: string;
  price: number;
  sold: boolean;
}

export interface Shop {
  items: VendorItem[];
  /** Rerolls used at this visit; each costs more than the last. */
  rerolls: number;
}

export interface Run {
  id: string;
  /** State of the seeded random generator used for enemy targets. */
  rng: number;
  events: CombatEvent[];
  /** Increases on every state transition so the interface can restart animations. */
  eventId: number;
  party: Unit[];
  enemies: Unit[];
  order: string[];
  turn: number;
  round: number;
  room: number;
  /** Chosen difficulty of this Run. */
  difficulty: Difficulty;
  /** For each Room finished: the node kind taken to reach it, and the rounds it took (the local Run record). */
  route: RouteKind[];
  rounds: number[];
  /** Id of the Expedition this Run belongs to. */
  expedition: string;
  /** "map": a node must be chosen; "relic": a Relic must be picked (see relicSource). */
  status:
    | "map"
    | "campfire"
    | "event"
    | "vendor"
    | "relic"
    | "combat"
    | "boon"
    | "reward"
    | "victory"
    | "defeat";
  /** What the Run chose at each Campfire it reached, in order (the local Run record). */
  camps: ("rest" | "study")[];
  /** Set while a Boon offer comes from studying at a Campfire. */
  boonFrom?: "campfire" | "event";
  /** The Event on screen: its id, the result once a choice is made, and what starts after it. */
  scene?: { id: string; result?: EventResult; next?: Outcome };
  /** Events met in this Run, as "event:choice" (the local Run record). */
  tales: string[];
  /** A Companion has fallen at some point in this Run (the local Run record). */
  fell?: true;
  /** Curses this Run carries, by name. */
  curses: string[];
  /** Separate generator for which Event comes and how rolls fall. */
  eventRng: number;
  /** An Event fight is under way; the Room's own fight follows it. */
  extra?: true;
  /** The Run map, fixed when the Run starts; empty when this Run has none. */
  map: MapStep[];
  /** The node the current Room was reached through. */
  node?: MapNode;
  /** Where the Relic offer on screen comes from. */
  relicSource?: "start" | "treasure" | "elite" | "event";
  /** Relics held in this Run, and the ones on offer. */
  relics: string[];
  offer: string[];
  /** Relics are offered in this Run. */
  useRelics: boolean;
  /** Separate generator for Relic offers. */
  relicRng: number;
  log: string[];
  /** Fishbones the Run carries: Rooms, Elites and Events. Paid by `runPayout`, claimed once. */
  fishbones: number;
  /** The part of `fishbones` kept on defeat: Elites won and Event gifts. */
  keptFishbones: number;
  /** The Vendor on screen: its stock and rerolls used. */
  shop?: Shop;
  /** Seeds every Vendor's stock, apart from every other stream. */
  vendorSeed: number;
  /** Gold the Run carries, spent at Vendors. It is never paid into the save and ends with the Run. */
  gold: number;
  /** The Run bag: every Gear found in this Run, worn or not. It never outlives the Run. */
  gear: string[];
  /** Gear worn per Companion id, one entry per slot ("" when empty). */
  worn: Record<string, string[]>;
  /** What the last cleared room dropped, a Gear name, if anything. */
  drop?: string;
  /** The bonus Gear of the Treasure stop being visited, shown with its Relic pick. */
  treasureGear?: string;
  /** Gear that may drop in this Run: the starter set and what the save unlocked. */
  gearPool: string[];
  /** Relics that may be offered in this Run: the free ones and what the save unlocked. */
  relicPool: string[];
  /** The Fortune reading is owned, and whether this Run has spent it. */
  fortune: boolean;
  fortuneUsed: boolean;
  /** Separate generator for Gear drops. */
  dropRng: number;
  /** Boons held in this Run, and the ones on offer after a won fight. */
  boons: string[];
  boonOffer: string[];
  /** Boons are offered after won fights in this Run. */
  useBoons: boolean;
  /** Separate generator for Boon offers. */
  boonRng: number;
  uses: Record<string, number>;
  roomUses: Record<string, number>;
  tauntId?: string;
  /** Damage every enemy deals less until the round ends (War roar). */
  roar?: number;
  /** Percent chance that a cat's hit or heal is critical. */
  critChance: number;
  /** Percent chance that an enemy's hit or heal is critical. */
  enemyCritChance: number;
  /** Separate generator for critical rolls, so marks never depend on them. */
  critRng: number;
  /** Misses and evasion are active (they share the critical-hit option). */
  luck: boolean;
}

export interface RunOptions {
  /** Offers the starting Relic, and Relics at Elites and Treasure stops; off by default. */
  relics?: boolean;
  /** Offers 1 of 3 Boons after each won fight that is not the boss; off by default. */
  boons?: boolean;
  /** Gear already in the Run bag (browser tests); unknown ids are ignored. */
  gear?: string[];
  /** Gold at the start (browser tests); a bad value is ignored. */
  gold?: number;
  /** Gives the Run a Run map (a node choice before Room 1 and Room 2); off by default. */
  map?: boolean;
  /** Seeds the Run map, Relic offers and drops apart from the combat seed. */
  lootSeed?: number;
  /** "off" (default) disables critical hits; "on" uses the base chance; a number fixes the chance. */
  crit?: "off" | "on" | number;
  /** Defaults to Normal; a locked one is refused. */
  difficulty?: Difficulty;
  /** Expedition id; defaults to the first one. */
  expedition?: string;
}

export interface DamagePreview {
  power: number;
  armor: number;
  blocked: number;
  damage: number;
  remainingHp: number;
}

export type EnemyPlanKind =
  | "attack"
  | "curse"
  | "poison"
  | "heal"
  | "inspire"
  | "ward"
  | "mirror"
  | "rally"
  | "charge"
  | "slam"
  | "shatter"
  | "reassemble"
  | "raise"
  | "summon"
  | "blow";

export interface EnemyPlan {
  kind: EnemyPlanKind;
  /** Cat to be attacked or cursed. */
  targetId?: string;
  /** Friendly target of a support action. */
  allyId?: string;
  /** A blow to the whole team follows next round. */
  warns?: boolean;
  /** Taunt moved this attack onto its target. */
  redirected?: boolean;
  /** Mirage sent this attack to that enemy instead of a cat. */
  mirageId?: string;
  /** A blow to the whole team, which Mirage cannot bend. */
  wide?: boolean;
}

/** A plan as shown to the player; targetId is undefined once that cat has fallen. */
export interface EnemyIntent extends EnemyPlan {
  label: string;
}
