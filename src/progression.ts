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
export const ROOM_HEAL = { flat: 8, percent: 33 };
