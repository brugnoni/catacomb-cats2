import { type Progress } from "./model";
import { GEAR, GEAR_UNLOCK_PRICE, GOLDEN_SKIN, SKINS } from "./data";
import { RELICS } from "./relics";
import { buySkill } from "./skills";

/** Fishbones price of unlocking a locked Relic. */
export const RELIC_UNLOCK_PRICE = 100;
/** Camp services: permanent unlocks with their Fishbones price. */
export const SERVICE_PRICE = { fortune: 150, satchel: 200 } as const;
/** Fishbones price of one Skin. */
export const SKIN_PRICE = 80;
/** Camp decorations, one slot each, with their Fishbones price. Drawn in CSS, purely visual. */
export const DECORATION_PRICE = {
  cushion: 100,
  lanterns: 120,
  banner: 120,
  plant: 100,
  rug: 130,
  window: 150,
} as const;
export type Decoration = keyof typeof DECORATION_PRICE;
/** Decorations earned with Achievements, never sold; also drawn in CSS and toggled like the bought ones. */
export const REWARD_DECORATIONS = [
  "candle",
  "trophy",
  "stars",
  "shield",
  "moon",
  "pennant",
  "mushroom",
] as const;
export type RewardDecoration = (typeof REWARD_DECORATIONS)[number];
export type Service = keyof typeof SERVICE_PRICE;

export type Purchase =
  | { kind: "skill"; id: string }
  | { kind: "gear"; id: string }
  | { kind: "relic"; id: string }
  | { kind: "service"; id: Service }
  | { kind: "skin"; id: string }
  | { kind: "decoration"; id: Decoration };

/** The id of a Skin in `Progress.unlockedSkins`. */
export const skinKey = (catId: string, skin: number): string =>
  `${catId}:${skin}`;

/** Whether the Skin can be worn: the original always, the Gilded one once The Final Hall is won, the others once bought. */
export const skinOwned = (
  progress: Progress,
  catId: string,
  skin: number,
): boolean =>
  skin === 0 ||
  (skin === GOLDEN_SKIN
    ? (progress.expeditionWins.hall ?? 0) > 0
    : progress.unlockedSkins.includes(skinKey(catId, skin)));

const validSkin = (id: string): boolean => {
  const [cat, n, ...rest] = id.split(":");
  return rest.length === 0 && !!cat && cat in SKINS && (n === "1" || n === "2");
};

/** Common Gear the save owns: the Catacombs starters and what it unlocked. Expedition-only pieces never travel. */
export const ownedCommonGear = (progress: Progress): string[] =>
  Object.keys(GEAR).filter(
    (id) =>
      GEAR[id]!.rarity === "common" &&
      GEAR[id]!.expedition === "catacombs" &&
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
  if (kind === "skin")
    return validSkin(id) && !progress.unlockedSkins.includes(id)
      ? SKIN_PRICE
      : undefined;
  if (kind === "decoration")
    return id in DECORATION_PRICE && !progress.decorations.includes(id)
      ? DECORATION_PRICE[id]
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
  if (purchase.kind === "skin")
    return {
      ...paid,
      unlockedSkins: [...progress.unlockedSkins, purchase.id],
    };
  if (purchase.kind === "decoration")
    return {
      ...paid,
      decorations: [...progress.decorations, purchase.id],
      decorationsOn: [...progress.decorationsOn, purchase.id],
    };
  return { ...paid, services: [...progress.services, purchase.id] };
}

/** Chooses the Common Gear the Packed satchel carries; only an owned Common one counts. */
export function setSatchelGear(progress: Progress, id: string): Progress {
  if (!ownedCommonGear(progress).includes(id) || progress.satchelGear === id)
    return progress;
  return { ...progress, satchelGear: id };
}

/** Shows or hides a bought decoration; one that is not owned changes nothing. */
export function toggleDecoration(progress: Progress, id: string): Progress {
  if (!progress.decorations.includes(id)) return progress;
  return {
    ...progress,
    decorationsOn: progress.decorationsOn.includes(id)
      ? progress.decorationsOn.filter((d) => d !== id)
      : [...progress.decorationsOn, id],
  };
}
