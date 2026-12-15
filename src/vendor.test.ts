import { describe, it, expect } from "vitest";
import {
  buyVendorItem,
  chooseNode,
  createRun,
  equipGear,
  generateMap,
  initialProgress,
  leaveVendor,
  rerollPrice,
  rerollVendor,
  type Run,
} from "./game";
import { expeditionById } from "./expeditions";

const party = ["pip", "miso", "clover"];
const options = { map: true, relics: true, boons: true } as const;

/** A Run standing at a Vendor on Step 1, with `gold` to spend. */
function atVendor(lootSeed: number, gold: number, seed = 1): Run {
  const run = createRun(initialProgress(), party, seed, {
    ...options,
    lootSeed,
  });
  const open: Run = { ...run, status: "map", gold };
  open.map = [
    { nodes: [{ kind: "elite" }, { kind: "stop", stop: "vendor" }] },
    ...open.map.slice(1),
  ];
  const at = chooseNode(open, 1);
  if (at.status !== "vendor") throw new Error("no Vendor");
  return at;
}

describe("Vendor stop", () => {
  it("is in the stop table with weights as data", () => {
    const weights = Object.fromEntries(
      expeditionById("catacombs").stops.map((s) => [s.kind, s.weight]),
    );
    expect(weights).toEqual({
      event: 30,
      vendor: 30,
      campfire: 20,
      treasure: 20,
    });
  });

  it("can appear on a seeded map", () => {
    const kinds = new Set<string>();
    for (let seed = 0; seed < 40; seed++)
      for (const step of generateMap("catacombs", seed))
        for (const n of step.nodes) if (n.kind === "stop") kinds.add(n.stop);
    expect(kinds.has("vendor")).toBe(true);
  });

  it("stocks the five slots at the listed prices", () => {
    const { shop } = atVendor(7, 0);
    expect(shop!.items.map((i) => i.kind)).toEqual([
      "gear",
      "gear",
      "relic",
      "boon",
      "heal",
    ]);
    const price = (kind: string) =>
      shop!.items.find((i) => i.kind === kind)!.price;
    expect(price("relic")).toBe(70);
    expect(price("boon")).toBe(40);
    expect(price("heal")).toBe(25);
    expect([30, 60]).toContain(price("gear"));
  });

  it("keeps the same stock and prices on reload (same loot seed, new combat seed)", () => {
    for (let loot = 1; loot <= 10; loot++)
      expect(atVendor(loot, 0, 5).shop).toEqual(atVendor(loot, 0, 99).shop);
  });

  it("buys Gear, takes the gold and lets it be worn at once", () => {
    const run = atVendor(3, 200);
    const index = run.shop!.items.findIndex((i) => i.kind === "gear");
    const item = run.shop!.items[index]!;
    const bought = buyVendorItem(run, index);
    expect(bought.gold).toBe(200 - item.price);
    expect(bought.gear).toContain(item.id);
    expect(bought.shop!.items[index]!.sold).toBe(true);
    const worn = equipGear(bought, "miso", item.id);
    expect(worn.worn.miso).toContain(item.id);
  });

  it("buys a Relic, a Boon and a heal", () => {
    let run = atVendor(3, 500);
    for (const kind of ["relic", "boon"]) {
      const at = run.shop!.items.findIndex((i) => i.kind === kind);
      run = buyVendorItem(run, at);
    }
    expect(run.relics).toHaveLength(1);
    expect(run.boons).toHaveLength(1);
    run.party[0]!.hp = 1;
    const heal = run.shop!.items.findIndex((i) => i.kind === "heal");
    const healed = buyVendorItem(run, heal);
    expect(healed.party[0]!.hp).toBe(1 + Math.ceil(run.party[0]!.maxHp * 0.3));
    expect(healed.gold).toBe(run.gold - 25);
  });

  it("refuses unaffordable, sold, invalid and useless purchases with the same object", () => {
    const poor = atVendor(3, 10);
    expect(buyVendorItem(poor, 0)).toBe(poor);
    const rich = atVendor(3, 500);
    expect(buyVendorItem(rich, 99)).toBe(rich);
    expect(buyVendorItem(rich, -1)).toBe(rich);
    const heal = rich.shop!.items.findIndex((i) => i.kind === "heal");
    expect(buyVendorItem(rich, heal)).toBe(rich); // nobody is hurt
    const once = buyVendorItem(rich, 0);
    expect(buyVendorItem(once, 0)).toBe(once);
    const elsewhere: Run = { ...rich, status: "map" };
    expect(buyVendorItem(elsewhere, 0)).toBe(elsewhere);
  });

  it("rerolls for 20 gold, rising with each use, and changes the stock", () => {
    const run = atVendor(3, 100);
    expect(rerollPrice(run.shop!)).toBe(20);
    const once = rerollVendor(run);
    expect(once).not.toBe(run);
    expect(once.gold).toBe(80);
    expect(once.shop!.rerolls).toBe(1);
    expect(rerollPrice(once.shop!)).toBeGreaterThan(20);
    expect(once.shop!.items.map((i) => i.id)).not.toEqual(
      run.shop!.items.map((i) => i.id),
    );
    // The heal service is not rerolled and the same reroll count gives the same stock.
    expect(once.shop!.items.at(-1)).toEqual(run.shop!.items.at(-1));
    expect(rerollVendor(run).shop).toEqual(once.shop);
  });

  it("refuses a reroll it cannot pay and never rerolls outside a Vendor", () => {
    const poor = atVendor(3, 19);
    expect(rerollVendor(poor)).toBe(poor);
    const map: Run = { ...poor, status: "map" };
    expect(rerollVendor(map)).toBe(map);
  });

  it("leaving starts the Room's fight", () => {
    const left = leaveVendor(atVendor(3, 0));
    expect(left.status).toBe("combat");
    expect(left.shop).toBeUndefined();
  });
});
