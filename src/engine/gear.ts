import { EXPEDITIONS } from "../expeditions";
import { type Run } from "./model";
import {
  ELITE_GEAR_WEIGHTS,
  FIGHT_GEAR_CHANCE,
  FIGHT_GEAR_WEIGHTS,
  GEAR,
  GEAR_SLOTS,
  TREASURE_GEAR_WEIGHTS,
  type GearRarity,
} from "./data";
import { dropRandom } from "./state";

/** Gear that may drop in a Run: the pools of every Expedition up to this one in unlock order, starters and unlocked. */
export function gearPoolFor(
  unlocked: readonly string[],
  expedition: string,
): string[] {
  const pools = EXPEDITIONS.slice(
    0,
    EXPEDITIONS.findIndex((e) => e.id === expedition) + 1,
  ).map((e) => e.id);
  return Object.keys(GEAR).filter(
    (id) =>
      pools.includes(GEAR[id]!.expedition) &&
      (GEAR[id]!.starter || unlocked.includes(id)),
  );
}

/**
 * Picks Gear for an Elite win from the Run's own drop stream: a rarity by weight among
 * those with Gear left, then one piece of it; never one the Run already found.
 * Returns undefined when nothing is left.
 */
export function rollGear(
  run: Run,
  weights: Record<GearRarity, number> = ELITE_GEAR_WEIGHTS,
): string | undefined {
  const left = run.gearPool.filter((id) => !run.gear.includes(id));
  const rarities = (["common", "rare", "mythic"] as GearRarity[]).filter((r) =>
    left.some((id) => GEAR[id]!.rarity === r),
  );
  if (!rarities.length) return undefined;
  // Where no rarity of the table exists yet, every rarity left counts the same.
  const total = rarities.reduce((n, r) => n + weights[r], 0);
  const weight = (r: GearRarity) => (total ? weights[r] : 1);
  let roll = dropRandom(run) * (total || rarities.length);
  const rarity =
    rarities.find((r) => (roll -= weight(r)) < 0) ?? rarities.at(-1)!;
  const pool = left.filter((id) => GEAR[id]!.rarity === rarity);
  return pool[Math.floor(dropRandom(run) * pool.length)]!;
}

/** A won normal fight drops Gear 30% of the time; the chance is always drawn so the stream stays aligned. */
export function rollFightGear(run: Run): string | undefined {
  if (dropRandom(run) * 100 >= FIGHT_GEAR_CHANCE) return undefined;
  return rollGear(run, FIGHT_GEAR_WEIGHTS);
}

/** The bonus Gear of a Treasure stop: Rare, Mythic 15%. */
export const rollTreasureGear = (run: Run) =>
  rollGear(run, TREASURE_GEAR_WEIGHTS);

/** What each slot of a Companion holds, always GEAR_SLOTS entries. */
export function slotsOf(run: Run, catId: string): string[] {
  const held = run.worn[catId] ?? [];
  return Array.from({ length: GEAR_SLOTS }, (_, i) => held[i] ?? "");
}
