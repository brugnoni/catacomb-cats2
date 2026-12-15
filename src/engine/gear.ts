import { type Run } from "./model";
import { ELITE_GEAR_WEIGHTS, GEAR, GEAR_SLOTS, type GearRarity } from "./data";
import { dropRandom } from "./state";

/** Gear that may drop in a Run: the starter set of the Expedition plus what the save unlocked. */
export function gearPoolFor(
  unlocked: readonly string[],
  expedition: string,
): string[] {
  return Object.keys(GEAR).filter(
    (id) =>
      GEAR[id]!.expedition === expedition &&
      (GEAR[id]!.starter || unlocked.includes(id)),
  );
}

/**
 * Picks Gear for an Elite win from the Run's own drop stream: a rarity by weight among
 * those with Gear left, then one piece of it; never one the Run already found.
 * Returns undefined when nothing is left.
 */
export function rollGear(run: Run): string | undefined {
  const left = run.gearPool.filter((id) => !run.gear.includes(id));
  const rarities = (["common", "rare", "mythic"] as GearRarity[]).filter((r) =>
    left.some((id) => GEAR[id]!.rarity === r),
  );
  if (!rarities.length) return undefined;
  // Where no rarity of the table exists yet, every rarity left counts the same.
  const total = rarities.reduce((n, r) => n + ELITE_GEAR_WEIGHTS[r], 0);
  const weight = (r: GearRarity) => (total ? ELITE_GEAR_WEIGHTS[r] : 1);
  let roll = dropRandom(run) * (total || rarities.length);
  const rarity =
    rarities.find((r) => (roll -= weight(r)) < 0) ?? rarities.at(-1)!;
  const pool = left.filter((id) => GEAR[id]!.rarity === rarity);
  return pool[Math.floor(dropRandom(run) * pool.length)]!;
}

/** What each slot of a Companion holds, always GEAR_SLOTS entries. */
export function slotsOf(run: Run, catId: string): string[] {
  const held = run.worn[catId] ?? [];
  return Array.from({ length: GEAR_SLOTS }, (_, i) => held[i] ?? "");
}
