/** Shared balance rules. Keep UI explanations and engine calculations on these values. */
/** Critical hits: base chance in percent for every skill, and the damage and healing multiplier. */
export const BASE_CRIT_CHANCE = 10;
export const CRIT_MULTIPLIER = 1.5;
/** Chance in percent that any hit misses; only when luck is on. */
export const MISS_CHANCE = 5;
/** Fast units dodge: one percent per initiative point above 12, at most 12. */
export const evadeChance = (initiative: number) =>
  Math.max(0, Math.min(12, Math.floor(initiative) - 12));
/** Turns a Guard shield lasts. */
export const GUARD_TURNS = 3;
/** Healing a surviving cat gets when a room is cleared: the larger of a flat amount and a share of max HP. */
export const ROOM_HEAL = { flat: 4, percent: 15 };
/** Campfire: share of max HP living Companions heal when resting, and the share fallen ones rise at. */
export const REST_HEAL = 40;
export const REST_RAISE = 50;
/** Share of max HP a fallen Companion rises at after a won fight. */
export const FIGHT_RAISE = 25;
/** Difficulties in unlock order: winning one opens the next. */
export const DIFFICULTIES = ["normal", "hard", "nightmare"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
/** Multiplies the Fishbones of every Room (never the path bonus); fractions round down. */
export const DIFFICULTY_FISHBONES: Record<Difficulty, number> = {
  normal: 1,
  hard: 1.25,
  nightmare: 1.5,
};
/** Multiplies the Run gold of a Room and an Elite (never Event gold); fractions round down. */
export const DIFFICULTY_GOLD: Record<Difficulty, number> = {
  normal: 1,
  hard: 1.25,
  nightmare: 1.5,
};
/** Miso's Shield bash: the shield he gains after the blow, and how long it lasts. */
export const BASH_SHIELD = 4;
/** Mei's Thorn bloom: HP given to the most wounded ally after the blow. */
export const BLOOM_HEAL = 4;

/** Poison: HP lost as a Companion's turn begins, and for how many turns. */
export const POISON_DAMAGE = 4;
export const POISON_TURNS = 3;
