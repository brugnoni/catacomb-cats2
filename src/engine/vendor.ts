import { type GearRarity, GEAR } from "./data";
import { boonFits, BOONS, applyBoon } from "./boons";
import { relicFits, RELICS } from "./relics";
import { mulberry32 } from "./state";
import { type Run, type Shop, type VendorItem } from "./model";

/** What a stock slot sells; Gear picks one of its rarities. All of it is data. */
export type VendorSlot =
  | { kind: "gear"; rarities: readonly GearRarity[] }
  | { kind: "relic" | "boon" | "heal" };

export const VENDOR_SLOTS: readonly VendorSlot[] = [
  { kind: "gear", rarities: ["common", "rare"] },
  { kind: "gear", rarities: ["rare", "mythic"] },
  { kind: "relic" },
  { kind: "boon" },
  { kind: "heal" },
];

/** Gold prices: Gear by rarity, then the other goods. */
export const GEAR_PRICE: Record<GearRarity, number> = {
  common: 30,
  rare: 60,
  mythic: 110,
};
export const VENDOR_PRICE = { relic: 70, boon: 40, heal: 25 } as const;
/** The heal service restores this share of max HP to every living Companion. */
export const VENDOR_HEAL_PERCENT = 30;
/** The first reroll costs this much; each use adds the step. */
export const REROLL_START = 20;
export const REROLL_STEP = 10;

export const rerollPrice = (shop: Shop) =>
  REROLL_START + REROLL_STEP * shop.rerolls;

/** A seeded shuffle with its own stream, so no other generator is touched. */
function shuffled<T>(list: readonly T[], next: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * Draws the item of one slot. The stream depends only on the Run's vendor seed, the
 * Room and the rerolls used, so reloading a saved seed cannot re-roll the stock.
 * `taken` are ids the stock already holds, `avoid` the id this slot had before a reroll.
 */
function draw(
  run: Run,
  slot: number,
  rerolls: number,
  taken: ReadonlySet<string>,
  avoid?: string,
): VendorItem | undefined {
  const def = VENDOR_SLOTS[slot]!;
  const seed =
    (run.vendorSeed + run.room * 0x9e3779b1 + rerolls * 0x85ebca6b) >>> 0;
  let rng = (seed + slot * 0x632be5ab) >>> 0;
  const next = () => {
    const [n, v] = mulberry32(rng);
    rng = n;
    return v;
  };
  if (def.kind === "heal")
    return {
      slot,
      kind: "heal",
      id: "heal",
      price: VENDOR_PRICE.heal,
      sold: false,
    };
  const fresh = (id: string) => !taken.has(id);
  if (def.kind === "gear") {
    const left = shuffled(run.gearPool, next).filter(
      (id) => !run.gear.includes(id) && fresh(id) && id !== avoid,
    );
    const with_ = def.rarities.filter((r) =>
      left.some((id) => GEAR[id]!.rarity === r),
    );
    // Where the slot's rarities are all gone, any Gear left is sold at its own price.
    const rarity = with_.length
      ? with_[Math.floor(next() * with_.length)]!
      : undefined;
    const id =
      rarity !== undefined
        ? left.find((g) => GEAR[g]!.rarity === rarity)
        : left[0];
    if (!id) return undefined;
    return {
      slot,
      kind: "gear",
      id,
      price: GEAR_PRICE[GEAR[id]!.rarity],
      sold: false,
    };
  }
  const all =
    def.kind === "relic"
      ? run.useRelics
        ? Object.keys(RELICS).filter((n) => relicFits(run, n))
        : []
      : run.useBoons
        ? Object.keys(BOONS).filter((n) => boonFits(run, n))
        : [];
  const pool = shuffled(all, next).filter((n) => fresh(n) && n !== avoid);
  const id = pool[0];
  if (!id) return undefined;
  return {
    slot,
    kind: def.kind,
    id,
    price: VENDOR_PRICE[def.kind],
    sold: false,
  };
}

/** The stock of a new visit: every slot drawn in order, slots with nothing left left out. */
export function openShop(run: Run): Shop {
  const items: VendorItem[] = [];
  const taken = new Set<string>();
  VENDOR_SLOTS.forEach((_, slot) => {
    const item = draw(run, slot, 0, taken);
    if (!item) return;
    taken.add(item.id);
    items.push(item);
  });
  return { items, rerolls: 0 };
}

/** The shop after one more reroll: every unsold Gear, Relic and Boon is drawn again. */
export function rerolled(run: Run, shop: Shop): Shop {
  const rerolls = shop.rerolls + 1;
  const taken = new Set(shop.items.map((i) => i.id));
  const items = shop.items.map((item) => {
    if (item.sold || item.kind === "heal") return item;
    taken.delete(item.id);
    const again = draw(run, item.slot, rerolls, taken, item.id) ?? item;
    taken.add(again.id);
    return again;
  });
  return { items, rerolls };
}

/** Pays for and gives one item to the Run (already checked by the caller). */
export function deliver(run: Run, item: VendorItem) {
  if (item.kind === "gear") run.gear.push(item.id);
  else if (item.kind === "relic") {
    run.relics.push(item.id);
    RELICS[item.id]!.apply?.(run);
  } else if (item.kind === "boon") {
    run.boons.push(item.id);
    applyBoon(run, item.id);
  } else
    for (const c of run.party) {
      if (c.hp <= 0) continue;
      c.hp = Math.min(
        c.maxHp,
        c.hp + Math.ceil((c.maxHp * VENDOR_HEAL_PERCENT) / 100),
      );
    }
}

/** Whether the heal service would help anyone. */
export const healHelps = (run: Run) =>
  run.party.some((c) => c.hp > 0 && c.hp < c.maxHp);
