// Public rules API. The engine lives in src/engine/; this file keeps every import path stable.
export { isDamaging, LINE_FALLOFF } from "./engine/model";
export type {
  Ability,
  Cat,
  Progress,
  Unit,
  CombatEvent,
  Run,
  RunOptions,
  DamagePreview,
  EnemyIntent,
} from "./engine/model";
export {
  CATS,
  ITEMS,
  ITEM_BONUS,
  TRINKET_DROP_CHANCE,
  TRINKET_DROP_GOLD,
  SKINS,
  SKILL_PRICE,
  RAISE_HP,
  ENEMY_TRAITS,
  initialProgress,
} from "./engine/data";
export type { TrinketBonus } from "./engine/data";
export { buildCat, trinketIdle } from "./engine/units";
export {
  ownsSkill,
  equippedSkills,
  buySkill,
  equipSkill,
} from "./engine/skills";
export { currentUnit, wardReflect, ENERGY_PER_TURN } from "./engine/state";
export { DIFFICULTIES, DIFFICULTY_GOLD, type Difficulty } from "./progression";
export {
  abilityLimit,
  abilityUses,
  abilityCost,
  cooldownRemaining,
  abilityUnavailableReason,
  abilityPower,
  abilityTargetUnavailableReason,
  abilityReach,
} from "./engine/abilities";
export { damagePreview } from "./engine/damage";
export { INTENT_LABELS, enemyIntent } from "./engine/enemyAI";
export {
  createRun,
  act,
  endTurn,
  nextRoom,
  pickRelic,
  pickBoon,
  chooseNode,
  rest,
  study,
  chooseEventOption,
  continueEvent,
} from "./engine/actions";
export { EVENTS, CURSES, choiceValue, choiceIsSafe } from "./engine/events";
export type {
  GameEvent,
  EventChoice,
  Outcome,
  Applied,
  EventResult,
} from "./engine/events";
export {
  generateMap,
  routeKind,
  type MapNode,
  type MapStep,
  type RouteKind,
} from "./engine/map";
export { roomEnemies } from "./engine/units";
export { RELICS, type Relic } from "./engine/relics";
export { BOONS, skillBoons, type Boon, type Rarity } from "./engine/boons";
export {
  claimRewards,
  runPayout,
  holdLootSeed,
  releaseLootSeed,
  equip,
  lampBoost,
  LAMP_BOOST_MAX,
  setSkin,
  parseProgress,
  readProgress,
} from "./engine/save";
