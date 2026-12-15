import { type Progress } from "./model";
import { GEAR, GEAR_UNLOCK_PRICE } from "./data";
import { RELICS } from "./relics";
import { buySkill } from "./skills";

/** Fishbones price of unlocking a locked Relic. */
export const RELIC_UNLOCK_PRICE = 100;
/** Camp services: permanent unlocks with their Fishbones price. */
export const SERVICE_PRICE = { fortune: 150, satchel: 200 } as const;
export type Service = keyof typeof SERVICE_PRICE;

export type Purchase =
  | { kind: "skill"; id: string }
  | { kind: "gear"; id: string }
  | { kind: "relic"; id: string }
  | { kind: "service"; id: Service };

/** Common Gear the save owns: the starter set and what it unlocked. */
export const ownedCommonGear = (progress: Progress): string[] =>
  Object.keys(GEAR).filter(
    (id) =>
      GEAR[id]!.rarity === "common" &&
      (GEAR[id]!.starter || progress.unlockedGear.includes(id)),
  );

/** The Packed satchel's Gear a new Run starts with: empty when not bought or no longer owned. */
export const satchelStart = (progress: Progress): string[] =>
  progress.services.includes("satchel") &&
  progress.satchelGear &&
  ownedCommonGear(progress).includes(progress.satchelGear)
    ? [progress.satchelGear]
    : [];

/** What a purchase costs, or undefined when it is not for sale or already owned. */
export function priceOf(
  progress: Progress,
  purchase: Purchase,
): number | undefined {
  const { kind, id } = purchase;
  if (kind === "gear") {
    const def = GEAR[id];
    return def && !def.starter && !progress.unlockedGear.includes(id)
      ? GEAR_UNLOCK_PRICE[def.rarity]
      : undefined;
  }
  if (kind === "relic")
    return RELICS[id]?.locked && !progress.unlockedRelics.includes(id)
      ? RELIC_UNLOCK_PRICE
      : undefined;
  if (kind === "service")
    return id in SERVICE_PRICE && !progress.services.includes(id)
      ? SERVICE_PRICE[id]
      : undefined;
  return undefined;
}

/** Spends Fishbones on one camp unlock; anything refused returns the very same object. */
export function spendFishbones(
  progress: Progress,
  purchase: Purchase,
): Progress {
  if (purchase.kind === "skill") return buySkill(progress, purchase.id);
  const price = priceOf(progress, purchase);
  if (price === undefined || progress.fishbones < price) return progress;
  const paid = { ...progress, fishbones: progress.fishbones - price };
  if (purchase.kind === "gear")
    return { ...paid, unlockedGear: [...progress.unlockedGear, purchase.id] };
  if (purchase.kind === "relic")
    return {
      ...paid,
      unlockedRelics: [...progress.unlockedRelics, purchase.id],
    };
  return { ...paid, services: [...progress.services, purchase.id] };
}

/** Chooses the Common Gear the Packed satchel carries; only an owned Common one counts. */
export function setSatchelGear(progress: Progress, id: string): Progress {
  if (!ownedCommonGear(progress).includes(id) || progress.satchelGear === id)
    return progress;
  return { ...progress, satchelGear: id };
}
