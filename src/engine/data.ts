import {
  type Ability,
  type Cat,
  type EnemyPlanKind,
  type Progress,
} from "./model";
import { type EnemySpec } from "../expeditions";

export const strike: Ability = {
  id: "strike",
  name: "Claw strike",
  cost: 1,
  power: 4,
  target: "enemy",
};

export const CATS: Cat[] = [
  {
    id: "miso",
    name: "Miso",
    role: "Vanguard",
    color: "#f4ae68",
    hp: 40,
    initiative: 12,
    free: ["guard", "taunt"],
    abilities: [
      { ...strike, name: "Valiant slash", power: 5 },
      {
        id: "guard",
        name: "Nine lives",
        cost: 1,
        power: 8,
        target: "ally",
        effect: "guard",
      },
      {
        id: "taunt",
        name: "Stand behind me",
        cost: 2,
        power: 8,
        target: "self",
        effect: "taunt",
        turnLimit: 1,
      },
      {
        id: "wall",
        name: "Shield wall",
        cost: 2,
        power: 4,
        target: "all-allies",
        effect: "guard",
        turnLimit: 1,
      },
      {
        id: "counter",
        name: "Counter stance",
        cost: 1,
        power: 4,
        target: "self",
        effect: "counter",
        turnLimit: 1,
      },
      {
        id: "bash",
        name: "Shield bash",
        cost: 2,
        power: 8,
        target: "enemy",
        effect: "bash",
        turnLimit: 1,
      },
      {
        id: "rally",
        name: "Rallying cry",
        cost: 2,
        power: 2,
        target: "all-allies",
        effect: "rally",
        turnLimit: 1,
      },
    ],
  },
  {
    id: "luna",
    name: "Luna",
    role: "Mystic",
    color: "#a99bea",
    hp: 30,
    initiative: 15,
    free: ["fury", "mirage"],
    abilities: [
      { ...strike, name: "Moon bolt", power: 5 },
      {
        id: "fury",
        name: "Moon blessing",
        cost: 2,
        power: 2,
        target: "ally",
        effect: "fury",
        turnLimit: 1,
      },
      {
        id: "mirage",
        name: "Mirage",
        cost: 3,
        power: 0,
        target: "enemy",
        effect: "mirage",
        turnLimit: 1,
        cooldownTurns: 1,
      },
      {
        id: "surge",
        name: "Moonwell",
        cost: 1,
        power: 2,
        target: "ally",
        effect: "ap",
        roomLimit: 1,
        turnLimit: 1,
      },
      {
        id: "mark",
        name: "Lunar mark",
        cost: 1,
        power: 3,
        target: "enemy",
        effect: "mark",
        turnLimit: 1,
      },
      {
        id: "starfall",
        name: "Starfall",
        cost: 3,
        power: 5,
        target: "all-enemies",
        effect: "cleave",
        turnLimit: 1,
        cooldownTurns: 1,
      },
      {
        id: "mend",
        name: "Moon mend",
        cost: 1,
        power: 4,
        target: "ally",
        effect: "heal",
        turnLimit: 1,
      },
    ],
  },
  {
    id: "pip",
    name: "Pursian",
    role: "Scout",
    color: "#88ceb3",
    hp: 40,
    initiative: 20,
    free: ["line", "pierce"],
    abilities: [
      strike,
      {
        id: "line",
        name: "Dagger line",
        cost: 1,
        power: 5,
        target: "enemy",
        effect: "line",
        turnLimit: 1,
        cooldownTurns: 1,
        lifesteal: 30,
      },
      {
        id: "pierce",
        name: "Needle strike",
        cost: 2,
        power: 8,
        target: "enemy",
        effect: "pierce",
        turnLimit: 1,
        lifesteal: 30,
      },
      {
        id: "finish",
        name: "Finisher",
        cost: 2,
        power: 18,
        target: "enemy",
        effect: "finish",
        turnLimit: 1,
      },
      {
        id: "smoke",
        name: "Smoke bomb",
        cost: 2,
        power: 0,
        target: "ally",
        effect: "smoke",
        turnLimit: 1,
        cooldownTurns: 2,
      },
      {
        id: "dart",
        name: "Poison dart",
        cost: 2,
        power: 5,
        target: "enemy",
        effect: "burn",
        turnLimit: 1,
      },
      {
        id: "flurry",
        name: "Flurry",
        cost: 2,
        power: 4,
        target: "all-enemies",
        effect: "cleave",
        turnLimit: 1,
        cooldownTurns: 1,
      },
    ],
  },
  {
    id: "clover",
    name: "Mei",
    role: "Healer",
    color: "#d2d98d",
    hp: 36,
    initiative: 10,
    free: ["heal", "revive"],
    abilities: [
      { ...strike, name: "Thorn swipe" },
      {
        id: "heal",
        name: "Healing purr",
        cost: 2,
        power: 7,
        target: "ally",
        effect: "heal",
      },
      {
        id: "renewal",
        name: "Circle of renewal",
        cost: 3,
        power: 5,
        target: "all-allies",
        effect: "heal-all",
        turnLimit: 1,
      },
      {
        id: "revive",
        name: "Return to the hearth",
        cost: 3,
        power: 60,
        target: "fallen-ally",
        effect: "revive",
        turnLimit: 1,
        cooldownTurns: 2,
      },
      {
        id: "bramble",
        name: "Bramble ward",
        cost: 2,
        power: 4,
        target: "ally",
        effect: "ward",
        turnLimit: 1,
      },
      {
        id: "bloom",
        name: "Thorn bloom",
        cost: 2,
        power: 7,
        target: "enemy",
        effect: "bloom",
        turnLimit: 1,
      },
      {
        id: "charm",
        name: "Clover charm",
        cost: 1,
        power: 2,
        target: "ally",
        effect: "fury",
        turnLimit: 1,
      },
    ],
  },
  {
    id: "ember",
    name: "Tuntun",
    role: "Brawler",
    color: "#e98e91",
    hp: 42,
    initiative: 12,
    free: ["slam", "cleave"],
    abilities: [
      { ...strike, name: "Cinder jab", power: 5 },
      {
        id: "slam",
        name: "Flame paw",
        cost: 3,
        power: 24,
        target: "enemy",
        cooldownTurns: 1,
        lifesteal: 30,
      },
      {
        id: "cleave",
        name: "Sweeping embers",
        cost: 3,
        power: 8,
        target: "all-enemies",
        effect: "cleave",
        turnLimit: 1,
        cooldownTurns: 1,
        lifesteal: 30,
      },
      {
        id: "scorch",
        name: "Scorch",
        cost: 2,
        power: 6,
        target: "enemy",
        effect: "burn",
        turnLimit: 1,
      },
      {
        id: "roar",
        name: "War roar",
        cost: 2,
        power: 3,
        target: "self",
        effect: "roar",
        turnLimit: 1,
        cooldownTurns: 1,
      },
      {
        id: "dare",
        name: "Bonfire dare",
        cost: 2,
        power: 4,
        target: "self",
        effect: "taunt",
        turnLimit: 1,
      },
      {
        id: "brand",
        name: "Cinder brand",
        cost: 1,
        power: 3,
        target: "enemy",
        effect: "mark",
        turnLimit: 1,
      },
    ],
  },
];

/** Fishbones to unlock a skill of a pool. */
export const SKILL_PRICE = 120;

/** What a piece of Gear adds to the cat wearing it; a missing field adds nothing. */
export interface GearBonus {
  /** Attack while below half HP. */
  lowHpAttack?: number;
  /** Damage returned to an attacker. */
  thorns?: number;
  /** HP restored at the start of each room. */
  roomHeal?: number;
  /** Extra turns on the shields the wearer casts. */
  guardTurns?: number;
  /** Percent added to the wearer's critical chance. */
  critChance?: number;
  /** Armor the wearer carries. */
  armor?: number;
  /** Extra HP on the heals the wearer casts. */
  healPower?: number;
  /** Extra strength on the shields the wearer casts. */
  guardPower?: number;
  /** Extra damage on the first damaging skill the wearer casts each turn. */
  firstHit?: number;
  /** Extra damage on every damaging skill the wearer casts. */
  damage?: number;
  /** Percent of the damage the wearer deals that comes back as HP. */
  lifesteal?: number;
  /** Extra energy at the start of each of the wearer's turns. */
  energy?: number;
  /** Shield the wearer opens each room with. */
  roomGuard?: number;
  /** Turns off the cooldowns of the wearer's skills. */
  cooldownCut?: number;
}

export type GearRarity = "common" | "rare" | "mythic";

export interface GearDef {
  rarity: GearRarity;
  /** Expedition whose loot pool holds it. */
  expedition: string;
  /** In the loot pool from the first Run; the rest are unlocked later. */
  starter: boolean;
  bonus: GearBonus;
  /** Companions it suits best (a hint only: any cat may wear any Gear). */
  suits: string[];
}

/** Slots each Companion has for Gear. */
export const GEAR_SLOTS = 2;
/** Weights of what a won Elite drops; a rarity with no Gear left is skipped. */
export const ELITE_GEAR_WEIGHTS: Record<GearRarity, number> = {
  common: 0,
  rare: 75,
  mythic: 25,
};

/** A won normal fight drops Gear this often (percent), then rolls rarity by these weights. */
export const FIGHT_GEAR_CHANCE = 30;
export const FIGHT_GEAR_WEIGHTS: Record<GearRarity, number> = {
  common: 70,
  rare: 27,
  mythic: 3,
};
/** The bonus Gear of a Treasure stop is always Rare, Mythic this often (percent). */
export const TREASURE_MYTHIC_CHANCE = 15;
export const TREASURE_GEAR_WEIGHTS: Record<GearRarity, number> = {
  common: 0,
  rare: 100 - TREASURE_MYTHIC_CHANCE,
  mythic: TREASURE_MYTHIC_CHANCE,
};

const piece =
  (rarity: GearRarity, starter: boolean, expedition = "catacombs") =>
  (suits: string[], bonus: GearBonus): GearDef => ({
    rarity,
    expedition,
    starter,
    bonus,
    suits,
  });
/** In the loot pool from the first Run. */
const COMMON = piece("common", true);
const RARE = piece("rare", true);
const MYTHIC = piece("mythic", true);
/** Unlocked in the camp shop with Fishbones. */
const LOCKED = {
  common: piece("common", false),
  rare: piece("rare", false),
  mythic: piece("mythic", false),
};

/** Found only in Moss Warrens, from the first Run there. */
const WARRENS = {
  common: piece("common", true, "warrens"),
  rare: piece("rare", true, "warrens"),
  mythic: piece("mythic", true, "warrens"),
};

/** Found only in Bone Vault (and not in the Catacombs or the Warrens), from the first Run there. */
const VAULT = {
  common: piece("common", true, "vault"),
  rare: piece("rare", true, "vault"),
  mythic: piece("mythic", true, "vault"),
};

/** Fishbones price of unlocking a locked Gear, by rarity. */
export const GEAR_UNLOCK_PRICE: Record<GearRarity, number> = {
  common: 60,
  rare: 120,
  mythic: 200,
};

/**
 * The Catacombs pool: 8 Common, 6 Rare, 4 Mythic; 10 start in it, 8 are locked.
 * Moss Warrens adds 2 of each rarity of its own, and Bone Vault 2 more of each.
 * Saves hold these names, so never rename or remove one. The first four were the Trinkets.
 */
export const GEAR: Record<string, GearDef> = {
  "Thorn ring": COMMON(["miso"], { thorns: 1 }),
  "Pocket lantern": COMMON(["miso"], { guardTurns: 1 }),
  "Snack bag": COMMON(["clover", "pip"], { roomHeal: 4 }),
  "Brave bell": COMMON(["ember", "pip"], { lowHpAttack: 1 }),
  "Padded collar": COMMON(["miso", "clover"], { armor: 1 }),
  "Lucky coin": COMMON(["luna", "pip"], { critChance: 5 }),
  "Warm scarf": LOCKED.common(["miso", "ember"], { roomGuard: 3 }),
  "Fishbone charm": LOCKED.common(["luna", "pip"], { firstHit: 1 }),
  "Spiked bracers": RARE(["miso", "ember"], { thorns: 3 }),
  "Healer's satchel": RARE(["clover"], { healPower: 3 }),
  "Opening claw": RARE(["pip", "luna"], { firstHit: 4 }),
  "Iron paws": LOCKED.rare(["miso", "ember"], { armor: 1, thorns: 2 }),
  "Hunter's eye": LOCKED.rare(["luna", "pip"], { critChance: 20 }),
  "Stonebrow band": LOCKED.rare(["miso"], { guardPower: 3 }),
  "Crown of claws": LOCKED.mythic(["luna", "pip", "ember"], { damage: 1 }),
  "Hearthfire amulet": LOCKED.mythic(["clover", "luna"], { energy: 1 }),
  "Vampire fang": LOCKED.mythic(["ember", "pip"], { lifesteal: 25 }),
  "Pocket hourglass": MYTHIC(["pip", "ember"], { cooldownCut: 1 }),
  "Mossy cloak": WARRENS.common(["miso", "ember"], {
    roomGuard: 2,
    roomHeal: 2,
  }),
  "Toadstool cap": WARRENS.common(["clover", "miso"], {
    healPower: 1,
    guardPower: 1,
  }),
  "Snail shell": WARRENS.rare(["miso"], { armor: 1, guardTurns: 1 }),
  "Bramble claws": WARRENS.rare(["ember", "pip"], { thorns: 2, firstHit: 2 }),
  "Pond pearl": WARRENS.mythic(["luna", "pip"], {
    lifesteal: 15,
    critChance: 10,
  }),
  "Royal jelly": WARRENS.mythic(["clover", "luna"], {
    healPower: 2,
    roomHeal: 6,
  }),
  "Bone whistle": VAULT.common(["pip", "luna"], { critChance: 5, firstHit: 1 }),
  "Rib plate": VAULT.common(["miso", "ember"], { armor: 1, roomGuard: 2 }),
  "Femur club": VAULT.rare(["ember", "pip"], { firstHit: 3, lifesteal: 10 }),
  "Lantern charm": VAULT.rare(["clover", "luna"], {
    healPower: 2,
    guardPower: 2,
  }),
  "Captain's crest": VAULT.mythic(["miso", "clover"], {
    guardPower: 2,
    guardTurns: 1,
    roomGuard: 2,
  }),
  // cooldownCut with crit made it win 70% in the exploit run; this pair stays level with the rest.
  "Vault key": VAULT.mythic(["luna", "pip"], { critChance: 10, firstHit: 2 }),
};
export const GEAR_IDS = Object.keys(GEAR);

/**
 * Names of the extra Skins of each Companion; Skin 0 is the original. Skins 1 and 2 are
 * bought in the camp; Skin 3 is the Gilded one, free for finishing The Final Hall (see `skinOwned`).
 */
export const SKINS: Record<string, [string, string, string]> = {
  miso: ["Iron Warden", "Golden Aegis", "Gilded Knight"],
  luna: ["Nightshade", "Light Moon", "Gilded Witch"],
  pip: ["Night Owl", "Muad'Dib", "Gilded Rogue"],
  clover: ["Frost Healer", "Field Medic", "Gilded Healer"],
  ember: ["Karate Master", "Shaolin Monk", "Gilded Brawler"],
};
/** The Skin a finished Final Hall unlocks for every Companion. */
export const GOLDEN_SKIN = 3;

export function initialProgress(): Progress {
  return {
    version: 8,
    fishbones: 30,
    unlockedGear: [],
    unlockedRelics: [],
    services: [],
    claimedRuns: [],
    expeditionWins: {},
    skins: {},
    unlockedSkins: [],
    decorations: [],
    decorationsOn: [],
    achievements: [],
    boughtSkills: [],
    skills: {},
    lampBoosts: 0,
    unlockedDifficulty: 0,
  };
}

/** What sets an enemy apart, keyed by its name. Enemies not listed just attack. */
export interface EnemyTraits {
  /** Plan for the rounds whose number modulo 3 is the key; it falls back to an attack when it has no one to act on. */
  cycle?: Partial<Record<0 | 1 | 2, EnemyPlanKind>>;
  /** Replaces `cycle` in one Expedition, by its id. */
  expeditionCycle?: Record<string, EnemyTraits["cycle"]>;
  /** In one Expedition, by its id: calls `foe` once per Room at share `at` of max HP or below. */
  summon?: Record<string, { at: number; foe: EnemySpec }>;
  /** In one Expedition's boss Room, by its id: once per Room at share `at` of max HP or below, raises every fallen ally at half its HP. */
  reassemble?: Record<string, { at: number }>;
  armor?: number;
  /** Guard shield (lasting 2 turns) each room opens with. */
  openingGuard?: number;
  /** Curse power (1 when missing). */
  curse?: number;
  /** Support enemies plan this cycle instead on Hard and Nightmare: they act more often. */
  hardCycle?: Partial<Record<0 | 1 | 2, EnemyPlanKind>>;
  /** The second phase starts at this share on Nightmare. */
  nightmarePhaseAt?: number;
  /** Share of max HP at or below which the second phase starts. */
  phaseAt?: number;
  /** Power of the second-phase blow to every living cat. */
  blow?: number;
  /** Name of the whole-team blow on the intent label (default "Blow to the whole team"). */
  blowLabel?: string;
  /** A boss is never raised again by a Bone caller. */
  boss?: boolean;
  /** Heal an ally plans: HP restored (default 6) and uses per Room (default 2). */
  healPower?: number;
  healLimit?: number;
  /** Raise: HP the fallen ally returns with (default RAISE_HP) and uses per Room (default RAISE_LIMIT). */
  raiseHp?: number;
  raiseLimit?: number;
  /** Fury granted by inspire (default 2), Guard by ward (default 5), reflect by mirror (default 2), fury by rally (default 2). */
  inspirePower?: number;
  wardPower?: number;
  mirrorPower?: number;
  rallyPower?: number;
}

/** Default raise: once per Room, at this many HP. Enemies override it with `raiseLimit` and `raiseHp`. */
export const RAISE_LIMIT = 1;
export const RAISE_HP = 12;

export const ENEMY_TRAITS: Record<string, EnemyTraits> = {
  "Royal wisp": {
    cycle: { 1: "heal" },
    hardCycle: { 0: "heal", 1: "heal" },
    summon: { warrens: { at: 0.5, foe: ["Moss slime", 67, 7, 11] } },
  },
  "Moss slime": {
    cycle: { 1: "inspire" },
    hardCycle: { 0: "inspire", 1: "inspire" },
  },
  "Spore imp": {
    cycle: { 0: "mirror", 1: "curse", 2: "ward" },
    expeditionCycle: { warrens: { 0: "mirror", 1: "poison", 2: "ward" } },
  },
  "The Hollow King": {
    cycle: { 1: "curse" },
    armor: 1,
    curse: 2,
    boss: true,
    phaseAt: 0.5,
    nightmarePhaseAt: 0.75,
    blow: 16,
  },
  // M7 (#166): the Final Hall's boss. Phase two at half HP (three quarters on Nightmare)
  // curses a cat, warns, then lands the Cold shower; once, in phase two, he calls a Rubber
  // duck and reassembles it if it falls.
  "Dr. Soggybottom": {
    cycle: { 1: "curse" },
    armor: 1,
    curse: 2,
    boss: true,
    phaseAt: 0.5,
    nightmarePhaseAt: 0.75,
    blow: 16,
    blowLabel: "Cold shower",
    summon: { hall: { at: 0.5, foe: ["Rubber duck", 30, 9, 10] } },
    reassemble: { hall: { at: 0.5 } },
  },
  "Bone squire": {
    cycle: { 1: "rally" },
    hardCycle: { 0: "rally", 1: "rally" },
    armor: 2,
    openingGuard: 6,
  },
  "Bone sentry": {
    armor: 2,
    openingGuard: 6,
    // M6 (#138): in the Vault the sentry breaks a cat's Guard before it strikes.
    expeditionCycle: { vault: { 2: "shatter" } },
    // M6 (#139): the Vault's boss Room sentry, its captain, reassembles its fallen guard.
    reassemble: { vault: { at: 0.5 } },
  },
  "Grave charger": { cycle: { 1: "charge", 2: "slam" } },
  "Bone caller": { armor: 2, cycle: { 0: "raise", 1: "raise", 2: "raise" } },
};

/** The traits of an enemy by name; an enemy not listed just attacks. */
export function traitsOf(name: string): EnemyTraits {
  return ENEMY_TRAITS[name] ?? {};
}
