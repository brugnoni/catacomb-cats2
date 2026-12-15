import { describe, expect, it } from "vitest";
import {
  GEAR,
  GEAR_UNLOCK_PRICE,
  RELICS,
  RELIC_UNLOCK_PRICE,
  SERVICE_PRICE,
  createRun,
  fortuneReroll,
  initialProgress,
  parseProgress,
  pickRelic,
  setSatchelGear,
  spendFishbones,
  type Progress,
} from "./game";

const rich = (extra: Partial<Progress> = {}): Progress => ({
  ...initialProgress(),
  fishbones: 5000,
  ...extra,
});
const party = ["miso", "luna", "pip"];
const lockedRelics = Object.keys(RELICS).filter((n) => RELICS[n]!.locked);
const lockedGear = Object.keys(GEAR).filter((id) => !GEAR[id]!.starter);

describe("camp shop purchases", () => {
  it("unlocks Gear, Relics and services for their price", () => {
    const gear = lockedGear.find((id) => GEAR[id]!.rarity === "rare")!;
    const p1 = spendFishbones(rich(), { kind: "gear", id: gear });
    expect(p1.unlockedGear).toEqual([gear]);
    expect(p1.fishbones).toBe(5000 - GEAR_UNLOCK_PRICE.rare);
    const p2 = spendFishbones(rich(), { kind: "relic", id: lockedRelics[0]! });
    expect(p2.unlockedRelics).toEqual([lockedRelics[0]]);
    expect(p2.fishbones).toBe(5000 - RELIC_UNLOCK_PRICE);
    const p3 = spendFishbones(rich(), { kind: "service", id: "satchel" });
    expect(p3.services).toEqual(["satchel"]);
    expect(p3.fishbones).toBe(5000 - SERVICE_PRICE.satchel);
  });
  it("returns the same object for anything invalid", () => {
    const p = rich();
    const owned = rich({ unlockedGear: [lockedGear[0]!] });
    for (const [save, buy] of [
      [rich({ fishbones: 10 }), { kind: "gear", id: lockedGear[0]! }],
      [p, { kind: "gear", id: "Thorn ring" }],
      [p, { kind: "gear", id: "Lost sock" }],
      [owned, { kind: "gear", id: lockedGear[0]! }],
      [p, { kind: "relic", id: "Warm broth" }],
      [p, { kind: "relic", id: "Nope" }],
      [p, { kind: "service", id: "nope" }],
      [p, { kind: "skill", id: "nope" }],
    ] as const)
      expect(spendFishbones(save, buy as never)).toBe(save);
  });
  it("only an owned Common Gear fills the satchel", () => {
    const p = rich();
    expect(setSatchelGear(p, "Warm scarf")).toBe(p);
    expect(setSatchelGear(p, "Spiked bracers")).toBe(p);
    expect(setSatchelGear(p, "Thorn ring").satchelGear).toBe("Thorn ring");
  });
});

describe("what the shop changes in a Run", () => {
  const relics = { relics: true };
  it("locked Relics never drop until bought", () => {
    for (let seed = 1; seed < 60; seed++) {
      const run = createRun(rich(), party, seed, relics);
      expect(run.offer.some((n) => lockedRelics.includes(n))).toBe(false);
    }
    const all = rich({ unlockedRelics: lockedRelics });
    const seen = new Set<string>();
    for (let seed = 1; seed < 200; seed++)
      createRun(all, ["miso", "luna", "pip"], seed, relics).offer.forEach((n) =>
        seen.add(n),
      );
    expect(lockedRelics.some((n) => seen.has(n))).toBe(true);
  });
  it("unlocked Gear enters the Run's loot pool, locked Gear stays out", () => {
    const gear = lockedGear[0]!;
    expect(createRun(rich(), party, 1).gearPool).not.toContain(gear);
    expect(
      createRun(rich({ unlockedGear: [gear] }), party, 1).gearPool,
    ).toContain(gear);
  });
  it("Packed satchel starts the Run with the chosen Gear", () => {
    const p = setSatchelGear(
      spendFishbones(rich(), { kind: "service", id: "satchel" }),
      "Snack bag",
    );
    expect(createRun(p, party, 1).gear).toEqual(["Snack bag"]);
    expect(createRun(rich(), party, 1).gear).toEqual([]);
  });
  it("Fortune reading rerolls the starting offer once", () => {
    const p = spendFishbones(rich(), { kind: "service", id: "fortune" });
    const run = createRun(p, party, 7, relics);
    expect(run.status).toBe("relic");
    const again = fortuneReroll(run);
    expect(again).not.toBe(run);
    expect(again.fortuneUsed).toBe(true);
    expect(again.offer).toHaveLength(3);
    expect(fortuneReroll(again)).toBe(again);
    expect(pickRelic(again, again.offer[0]!).relics).toHaveLength(1);
    const plain = createRun(rich(), party, 7, relics);
    expect(fortuneReroll(plain)).toBe(plain);
  });
});

describe("saves with the shop", () => {
  it("reads a version 5 save with empty shop fields", () => {
    const v5 = { ...initialProgress(), version: 5 } as Record<string, unknown>;
    delete v5.unlockedRelics;
    delete v5.services;
    const p = parseProgress(JSON.stringify(v5));
    expect(p.version).toBe(6);
    expect(p.unlockedRelics).toEqual([]);
    expect(p.services).toEqual([]);
  });
  it("keeps valid purchases and drops bad entries", () => {
    const raw = {
      ...rich({ services: ["satchel"], satchelGear: "Thorn ring" }),
      unlockedRelics: [lockedRelics[0], "Warm broth", "Nope"],
    };
    const p = parseProgress(JSON.stringify(raw));
    expect(p.unlockedRelics).toEqual([lockedRelics[0]]);
    expect(p.services).toEqual(["satchel"]);
    expect(p.satchelGear).toBe("Thorn ring");
    const bad = parseProgress(
      JSON.stringify({ ...raw, services: ["x"], satchelGear: "Warm scarf" }),
    );
    expect(bad.services).toEqual([]);
    expect(bad.satchelGear).toBeUndefined();
  });
});
