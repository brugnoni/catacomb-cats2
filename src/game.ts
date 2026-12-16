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
  GEAR,
  GEAR_IDS,
  GEAR_UNLOCK_PRICE,
  GEAR_SLOTS,
  ELITE_GEAR_WEIGHTS,
  FIGHT_GEAR_CHANCE,
  TREASURE_MYTHIC_CHANCE,
  SKINS,
  SKILL_PRICE,
  RAISE_HP,
  ENEMY_TRAITS,
  initialProgress,
} from "./engine/data";
export type { GearBonus, GearDef, GearRarity } from "./engine/data";
export { buildCat, gearIdle } from "./engine/units";
export { slotsOf } from "./engine/gear";
export {
  ownsSkill,
  equippedSkills,
  buySkill,
  equipSkill,
} from "./engine/skills";
export { currentUnit, wardReflect, ENERGY_PER_TURN } from "./engine/state";
export {
  DIFFICULTIES,
  DIFFICULTY_FISHBONES,
  type Difficulty,
} from "./progression";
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
  fortuneReroll,
  pickBoon,
  equipGear,
  unequipGear,
  chooseNode,
  buyVendorItem,
  rerollVendor,
  leaveVendor,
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
export {
  VENDOR_SLOTS,
  GEAR_PRICE,
  VENDOR_PRICE,
  VENDOR_HEAL_PERCENT,
  REROLL_START,
  REROLL_STEP,
  rerollPrice,
} from "./engine/vendor";
export type { Shop, VendorItem } from "./engine/model";
export { roomEnemies } from "./engine/units";
export { RELICS, type Relic } from "./engine/relics";
export { BOONS, skillBoons, type Boon, type Rarity } from "./engine/boons";
export {
  DECORATION_PRICE,
  REWARD_DECORATIONS,
  RELIC_UNLOCK_PRICE,
  SERVICE_PRICE,
  SKIN_PRICE,
  skinKey,
  skinOwned,
  toggleDecoration,
  ownedCommonGear,
  priceOf,
  satchelStart,
  setSatchelGear,
  spendFishbones,
  type Decoration,
  type RewardDecoration,
  type Purchase,
  type Service,
} from "./engine/shop";
export { relicPoolFor } from "./engine/relics";
export {
  claimRewards,
  runPayout,
  holdLootSeed,
  releaseLootSeed,
  lampBoost,
  LAMP_BOOST_MAX,
  setSkin,
  parseProgress,
  readProgress,
} from "./engine/save";
