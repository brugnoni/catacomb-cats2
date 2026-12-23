import {
  DIFFICULTY_FISHBONES,
  DIFFICULTY_GOLD,
  type Difficulty,
} from "./progression";

/** What a stop can be. */
export type StopKind = "treasure" | "campfire" | "event" | "vendor";

/** A stop kind with its weight in the draw of a step's stop. */
export interface StopWeight {
  kind: StopKind;
  weight: number;
}

/** A foe in a room: name, HP, initiative and attack power. */
export type EnemySpec = readonly [
  name: string,
  hp: number,
  initiative: number,
  power: number,
];

export interface Expedition {
  id: string;
  name: string;
  theme: string;
  /** Multiplies the Fishbones of every room. */
  rewardMultiplier: number;
  /** Winning this Expedition ends the game's story: it shows the ending screen and pays this once, on the first win. */
  ending?: { fishbones: number };
  /** Victories in another Expedition needed to open this one. */
  unlock?: { from: string; wins: number };
  /** Enemy teams, one per room; the last room holds the boss. */
  rooms: readonly (readonly EnemySpec[])[];
  /** Stops a map step can draw. */
  stops: readonly StopWeight[];
  /** Ids of the Events (see engine/events.ts) an Event stop can draw. */
  events: readonly string[];
  /** Elite nodes swap one foe (slot) of that room's team. */
  elite?: Readonly<Record<number, readonly [slot: number, EnemySpec]>>;
  /** Hard and Nightmare swap one foe (slot) of a room's team, before the Elite swap. */
  hard?: Readonly<Record<number, readonly [slot: number, EnemySpec]>>;
  /** Nightmare adds this foe to the room's team. */
  nightmare?: Readonly<Record<number, EnemySpec>>;
}

const STOPS: readonly StopWeight[] = [
  { kind: "event", weight: 30 },
  { kind: "vendor", weight: 30 },
  { kind: "campfire", weight: 20 },
  { kind: "treasure", weight: 20 },
];

/**
 * Every Expedition, in unlock order; the camp offers each one once it is unlocked.
 */
export const EXPEDITIONS: readonly Expedition[] = [
  {
    id: "catacombs",
    name: "The Catacombs",
    theme: "Rats, slimes and a hollow king.",
    rewardMultiplier: 1,
    stops: STOPS,
    events: [
      "saucer",
      "basket",
      "whispers",
      "yarn",
      "sunbeam",
      "bellmouse",
      "post",
      "tomcat",
    ],
    // Hard swaps in a stronger Bone caller (power 20) than the boss one; it is what makes Hard harder than Normal.
    hard: {
      0: [0, ["Bone caller", 43, 8, 22]],
      1: [1, ["Bone caller", 43, 8, 22]],
    },
    nightmare: {
      0: ["Crypt rat", 47, 14, 10],
      1: ["Moss slime", 57, 7, 10],
    },
    elite: {
      0: [1, ["Grave charger", 45, 10, 11]],
      1: [2, ["Bone caller", 28, 8, 15]],
    },
    rooms: [
      [
        ["Crypt rat", 47, 14, 10],
        ["Moss slime", 57, 7, 10],
      ],
      [
        ["Bone sentry", 41, 13, 14],
        ["Grave charger", 40, 10, 12],
        ["Spore imp", 37, 9, 13],
      ],
      [
        ["The Hollow King", 70, 11, 25],
        ["Royal wisp", 38, 17, 14],
        ["Bone caller", 34, 8, 15],
      ],
    ],
  },
  {
    id: "warrens",
    name: "Moss Warrens",
    theme: "Slimes, imps and bats led by a royal wisp.",
    rewardMultiplier: 1.5,
    stops: STOPS,
    events: ["toadstools", "pond", "roost", "snail"],
    unlock: { from: "catacombs", wins: 3 },
    // M5 tune (#119): fewer HP and harder hits than the first draft keep fights near 5 rounds;
    // the Royal wisp's power is the main lever on the win rate.
    // Hard swaps in Bone callers: without them Hard is easier, as the wisp and slimes heal and inspire more there.
    hard: {
      1: [2, ["Bone caller", 43, 8, 22]],
      2: [2, ["Bone caller", 40, 8, 17]],
    },
    nightmare: {
      1: ["Spore imp", 42, 9, 16],
      2: ["Cave bat", 30, 22, 12],
    },
    elite: {
      0: [1, ["Grave charger", 40, 10, 12]],
      1: [2, ["Bone caller", 30, 8, 15]],
    },
    rooms: [
      [
        ["Moss slime", 45, 7, 15],
        ["Spore imp", 38, 9, 15],
        ["Cave bat", 33, 22, 16],
      ],
      [
        ["Spore imp", 46, 9, 18],
        ["Moss slime", 56, 7, 18],
        ["Bone squire", 48, 8, 18],
      ],
      [
        ["Royal wisp", 100, 17, 18],
        ["Spore imp", 40, 9, 17],
        ["Moss slime", 48, 7, 17],
      ],
    ],
  },
  {
    id: "vault",
    name: "Bone Vault",
    theme: "Sentries and squires guarding a bone captain.",
    rewardMultiplier: 2,
    stops: STOPS,
    events: ["ossuary", "coffin", "lantern", "crown"],
    unlock: { from: "warrens", wins: 5 },
    // M6: Hard swaps a Bone caller into Rooms 2 and 3; tuned in #143.
    hard: {
      1: [1, ["Bone caller", 40, 8, 15]],
      2: [1, ["Bone caller", 38, 8, 13]],
    },
    nightmare: {
      1: ["Spore imp", 34, 8, 12],
      2: ["Cave bat", 26, 18, 10],
    },
    elite: {
      0: [1, ["Grave charger", 42, 10, 13]],
      1: [2, ["Bone caller", 32, 8, 16]],
    },
    rooms: [
      [
        ["Bone sentry", 40, 12, 14],
        ["Bone squire", 36, 8, 13],
        ["Cave bat", 27, 20, 14],
      ],
      [
        ["Bone sentry", 40, 12, 13],
        ["Bone squire", 35, 8, 13],
        ["Spore imp", 33, 9, 13],
      ],
      [
        ["Bone sentry", 66, 13, 18],
        ["Bone squire", 34, 8, 14],
        ["Royal wisp", 29, 16, 14],
      ],
    ],
  },
  {
    id: "hall",
    name: "The Final Hall",
    theme: "A warm-up fight, then a king in a bathtub.",
    rewardMultiplier: 2.5,
    // Only the step before the boss: an Elite or a Treasure, no Event, Vendor or Campfire.
    stops: [{ kind: "treasure", weight: 1 }],
    events: [],
    unlock: { from: "vault", wins: 5 },
    // M7 (#167): a one-time payout on the first win; it can still be replayed.
    ending: { fishbones: 200 },
    // M7 (#170): tuned to about 60% casual on Normal; Nightmare adds a foe to the boss Room only.
    hard: { 1: [1, ["Bone sentry", 44, 13, 17]] },
    nightmare: { 1: ["Spore imp", 30, 9, 12] },
    elite: { 0: [0, ["Grave charger", 48, 10, 15]] },
    rooms: [
      [
        ["Bone sentry", 46, 13, 15],
        ["Bone squire", 38, 8, 14],
        ["Spore imp", 34, 9, 13],
      ],
      [
        ["Dr. Soggybottom", 185, 14, 26],
        ["Bone squire", 42, 12, 17],
      ],
    ],
  },
];

type Wins = { expeditionWins: Record<string, number> };

/** The one place an unknown id fails; callers hold a real Expedition afterwards. */
export function expeditionById(id: string): Expedition {
  const found = EXPEDITIONS.find((e) => e.id === id);
  if (!found) throw new Error("Choose a real expedition.");
  return found;
}
export const expeditionUnlocked = (progress: Wins, e: Expedition) =>
  !e.unlock || (progress.expeditionWins[e.unlock.from] ?? 0) >= e.unlock.wins;
/** Loot for clearing a room (0-2). Banked when the boss falls. */
export const ROOM_REWARD = { fishbones: [40, 60, 80] } as const;
/** Percent of the cleared Rooms' Fishbones that a defeat pays. */
export const DEFEAT_FISHBONES_PCT = 25;
/** Fishbones a won Elite pays on top of its Room; kept on defeat. */
export const ELITE_FISHBONES = 10;
/** Which of the three loot tiers a Room pays: the boss Room always pays the last one, even in a two-Room Expedition. */
export const roomTier = (room: number, expedition: string) =>
  room >= expeditionById(expedition).rooms.length - 1 ? 2 : room;
/** Room loot of an Expedition (the first one by default). */
export const roomReward = (
  room: number,
  expedition = EXPEDITIONS[0]!.id,
  difficulty: Difficulty = "normal",
) => {
  const { rewardMultiplier } = expeditionById(expedition);
  const base = Math.round(
    (ROOM_REWARD.fishbones[roomTier(room, expedition)] ?? 0) * rewardMultiplier,
  );
  return { fishbones: Math.floor(base * DIFFICULTY_FISHBONES[difficulty]) };
};
/** Run gold a cleared Room pays (0-2); the boss pays none. Lost when the Run ends. */
export const ROOM_GOLD = [25, 35, 0] as const;
/** Run gold a won Elite pays on top of its Room. */
export const ELITE_GOLD = 15;
/** Run gold for winning a Room: the Room, plus an Elite, times the Difficulty, rounded down. */
export const roomGold = (
  room: number,
  elite: boolean,
  difficulty: Difficulty = "normal",
  expedition = EXPEDITIONS[0]!.id,
) =>
  Math.floor(
    ((ROOM_GOLD[roomTier(room, expedition)] ?? 0) + (elite ? ELITE_GOLD : 0)) *
      DIFFICULTY_GOLD[difficulty],
  );
/** Fishbones for clearing every room of an Expedition. */
export const expeditionReward = (expedition: string) => ({
  fishbones: expeditionById(expedition).rooms.reduce(
    (sum, _, room) => sum + roomReward(room, expedition).fishbones,
    0,
  ),
});
/** Base loot of the first Expedition. */
export const EXPEDITION_REWARD = expeditionReward(EXPEDITIONS[0]!.id);
