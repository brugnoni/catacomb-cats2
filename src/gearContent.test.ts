import { describe, expect, it } from "vitest";
import {
  GEAR,
  act,
  createRun,
  currentUnit,
  damagePreview,
  endTurn,
  initialProgress,
  nextRoom,
  ownedCommonGear,
  unequipGear,
  type Run,
} from "./game";
import { GEAR_UNLOCK_PRICE } from "./engine/data";
import { identityT } from "./i18n";
import { gearSuitsText, itemBonusText } from "./uiText";
import { wearing } from "./gearTestHelpers";

const owned = {
  ...initialProgress(),
  skills: { clover: ["heal"], pip: ["line"] },
};
const PARTY = ["miso", "pip", "clover"];
const cat = (r: Run, id: string) => r.party.find((u) => u.id === id)!;
/** A Run where `item` is worn by `id`, with no critical hits to blur the numbers. */
function runWith(id: string, item: string, seed = 1): Run {
  const r = wearing(createRun(owned, PARTY, seed), id, item);
  r.critChance = 0;
  return r;
}
/** Makes it `id`'s turn against durable foes. */
function turnOf(r: Run, id: string): Run {
  r.order = [id, ...r.order.filter((x) => x !== id)];
  r.turn = 0;
  currentUnit(r)!.energy = 6;
  for (const e of r.enemies)
    Object.assign(e, { hp: 500, maxHp: 500, armor: 0, guard: 0 });
  return r;
}
const hitOn = (r: Run, id: string, ability: string) =>
  damagePreview(
    r,
    cat(r, id),
    cat(r, id).abilities.find((a) => a.id === ability)!,
    r.enemies[0]!,
  ).power;

describe("the Catacombs Gear pool", () => {
  const all = Object.entries(GEAR).filter(
    ([, g]) => g.expedition === "catacombs",
  );
  const count = (rarity: string, starter?: boolean) =>
    all.filter(
      ([, g]) =>
        g.rarity === rarity && (starter === undefined || g.starter === starter),
    ).length;
  it("holds 8 Common, 6 Rare and 4 Mythic", () => {
    expect([count("common"), count("rare"), count("mythic")]).toEqual([
      8, 6, 4,
    ]);
  });
  it("starts with 6 Common, 3 Rare and 1 Mythic in the loot pool", () => {
    expect([
      count("common", true),
      count("rare", true),
      count("mythic", true),
    ]).toEqual([6, 3, 1]);
    expect(createRun(owned, PARTY, 1).gearPool).toHaveLength(10);
  });
  it("lets the camp unlock the 8 locked pieces", () => {
    const locked = all.filter(([, g]) => !g.starter).map(([id]) => id);
    expect(locked).toHaveLength(8);
    expect(
      createRun({ ...owned, unlockedGear: locked }, PARTY, 1).gearPool,
    ).toHaveLength(18);
    expect(GEAR_UNLOCK_PRICE).toEqual({ common: 60, rare: 120, mythic: 200 });
  });
  it.each(all)("%s has a label and a 'suits best' hint", (id) => {
    expect(itemBonusText(id, identityT)).not.toBe("()");
    expect(gearSuitsText(id, identityT)).toMatch(/^Suits best: \w/);
  });
});

describe("the Warrens Gear set", () => {
  const set = Object.entries(GEAR).filter(
    ([, g]) => g.expedition === "warrens",
  );
  const ids = set.map(([id]) => id);
  const won = {
    ...owned,
    expeditionWins: { catacombs: 3 },
    services: ["satchel"],
  };
  const pool = (expedition: string) =>
    createRun(won, PARTY, 1, { expedition }).gearPool;

  it("holds 2 pieces of each rarity, in the pool from the first Run", () => {
    expect(set.map(([, g]) => g.rarity).sort()).toEqual(
      ["common", "common", "mythic", "mythic", "rare", "rare"].sort(),
    );
    expect(set.every(([, g]) => g.starter)).toBe(true);
  });

  it("adds them to the Catacombs pool in the Warrens only", () => {
    const base = pool("catacombs");
    expect(base).toHaveLength(10);
    expect(base.filter((id) => ids.includes(id))).toEqual([]);
    expect(pool("warrens").sort()).toEqual([...base, ...ids].sort());
  });

  it("never starts a Catacombs Run through the Packed satchel", () => {
    const item = set.find(([, g]) => g.rarity === "common")![0];
    expect(ownedCommonGear(won)).not.toContain(item);
    expect(createRun({ ...won, satchelGear: item }, PARTY, 1).gear).toEqual([]);
  });

  it.each([
    [
      "Mossy cloak",
      "(Heals 2 HP at each room start, Opens each room with a 2 shield)",
    ],
    [
      "Toadstool cap",
      "(Their heals are 1 stronger, Their shields are 1 stronger)",
    ],
    ["Snail shell", "(Their shields last 1 more turn, +1 armor)"],
    [
      "Bramble claws",
      "(Returns 2 damage to attackers, +2 damage on the first attack of each turn)",
    ],
    ["Pond pearl", "(+10% critical chance, Heals 15% of the damage dealt)"],
    [
      "Royal jelly",
      "(Heals 6 HP at each room start, Their heals are 2 stronger)",
    ],
  ])("%s says what it does", (id, label) => {
    const text = itemBonusText(id, (s, p) =>
      s.replace("{n}", String(p?.["n"])),
    );
    expect(text).toBe(label);
  });
});

describe("the Vault Gear set", () => {
  const set = Object.entries(GEAR).filter(([, g]) => g.expedition === "vault");
  const ids = set.map(([id]) => id);
  const won = {
    ...owned,
    expeditionWins: { catacombs: 3, warrens: 5 },
    services: ["satchel"],
  };
  const pool = (expedition: string) =>
    createRun(won, PARTY, 1, { expedition }).gearPool;

  it("holds 2 pieces of each rarity, in the pool from the first Run", () => {
    expect(set.map(([, g]) => g.rarity).sort()).toEqual(
      ["common", "common", "mythic", "mythic", "rare", "rare"].sort(),
    );
    expect(set.every(([, g]) => g.starter)).toBe(true);
  });

  it("adds them to the Warrens pool in the Vault only", () => {
    expect(pool("catacombs").filter((id) => ids.includes(id))).toEqual([]);
    expect(pool("warrens").filter((id) => ids.includes(id))).toEqual([]);
    expect(pool("vault").sort()).toEqual([...pool("warrens"), ...ids].sort());
  });

  it("never starts another Run through the Packed satchel", () => {
    const item = set.find(([, g]) => g.rarity === "common")![0];
    expect(ownedCommonGear(won)).not.toContain(item);
    expect(createRun({ ...won, satchelGear: item }, PARTY, 1).gear).toEqual([]);
  });

  it.each(ids)("%s has a label and a 'suits best' hint", (id) => {
    expect(itemBonusText(id, identityT)).not.toBe("()");
    expect(gearSuitsText(id, identityT)).toMatch(/^Suits best: \w/);
  });
});

describe("each new Gear changes a rule", () => {
  it("Padded collar and Iron paws add armor that comes off with the Gear", () => {
    const base = cat(createRun(owned, PARTY, 1), "miso").armor;
    const collar = runWith("miso", "Padded collar");
    expect(cat(collar, "miso").armor).toBe(base + 1);
    const paws = runWith("miso", "Iron paws");
    expect(cat(paws, "miso").armor).toBe(base + 1);
    expect(cat(paws, "miso").thorns).toBe(2);
    const off = unequipGear({ ...paws, status: "map" }, "miso", 0);
    expect(cat(off, "miso").armor).toBe(base);
  });

  it("Spiked bracers return 3 damage", () => {
    expect(cat(runWith("miso", "Spiked bracers"), "miso").thorns).toBe(3);
  });

  it.each([
    ["Lucky coin", 5],
    ["Hunter's eye", 20],
  ])("%s raises the wearer's critical chance by %i points", (item, extra) => {
    const crits = (id: string, gear: string) => {
      let n = 0;
      for (let seed = 1; seed <= 300; seed++) {
        let r = wearing(createRun(owned, PARTY, seed), id, gear);
        r.critChance = 10;
        r = turnOf(r, id);
        const hit = act(r, "strike", "e0").events.find((e) => e.type === "hit");
        if (hit?.crit) n++;
      }
      return n;
    };
    expect(crits("pip", item)).toBeGreaterThan(crits("pip", "") + extra * 0.8);
    // Only the wearer gains it.
    expect(crits("miso", "")).toBeLessThan(crits("pip", "Hunter's eye"));
  });

  it("Healer's satchel makes heals 3 stronger", () => {
    const heal = (item: string) => {
      const r = turnOf(runWith("clover", item), "clover");
      cat(r, "miso").hp = 1;
      return act(r, "heal", "miso").party.find((u) => u.id === "miso")!.hp;
    };
    expect(heal("Healer's satchel")).toBe(heal("") + 3);
  });

  it("Stonebrow band makes shields 3 stronger, only for the wearer", () => {
    const shield = (item: string) =>
      act(turnOf(runWith("miso", item), "miso"), "guard", "miso").party.find(
        (u) => u.id === "miso",
      )!.guard;
    expect(shield("Stonebrow band")).toBe(shield("") + 3);
  });

  it("Warm scarf opens each room with a shield", () => {
    const r = { ...runWith("miso", "Warm scarf"), status: "reward" } as Run;
    const next = nextRoom(r);
    expect(cat(next, "miso").guard).toBe(3);
    expect(cat(next, "miso").guardTurns).toBe(2);
    expect(cat(next, "pip").guard).toBe(0);
  });

  it.each([
    ["Fishbone charm", 1],
    ["Opening claw", 4],
  ])("%s adds damage only to the first attack of a turn", (item, extra) => {
    const bare = turnOf(runWith("pip", ""), "pip");
    const r = turnOf(runWith("pip", item), "pip");
    expect(hitOn(r, "pip", "strike")).toBe(
      hitOn(bare, "pip", "strike") + extra,
    );
    const after = act(r, "strike", "e0");
    const afterBare = act(bare, "strike", "e0");
    expect(hitOn(after, "pip", "strike")).toBe(
      hitOn(afterBare, "pip", "strike"),
    );
  });

  it("Crown of claws adds 1 damage to every attack but not to shields", () => {
    const bare = turnOf(runWith("pip", ""), "pip");
    const r = turnOf(runWith("pip", "Crown of claws"), "pip");
    expect(hitOn(r, "pip", "strike")).toBe(hitOn(bare, "pip", "strike") + 1);
    expect(hitOn(r, "pip", "line")).toBe(hitOn(bare, "pip", "line") + 1);
    const again = act(r, "strike", "e0");
    expect(hitOn(again, "pip", "strike")).toBe(
      hitOn(bare, "pip", "strike") + 1,
    );
  });

  it("Vampire fang heals 25% of the damage dealt", () => {
    const r = turnOf(runWith("miso", "Vampire fang"), "miso");
    cat(r, "miso").hp = 10;
    const after = act(r, "strike", "e0");
    const dealt = 500 - after.enemies[0]!.hp;
    expect(dealt).toBeGreaterThan(0);
    expect(cat(after, "miso").hp).toBe(10 + Math.ceil(dealt * 0.25));
  });

  it("Hearthfire amulet gives one more energy each turn", () => {
    let r = runWith("miso", "Hearthfire amulet");
    for (let i = 0; i < 12 && !(currentUnit(r)?.id === "miso" && i > 0); i++)
      r = endTurn(r);
    expect(currentUnit(r)!.id).toBe("miso");
    expect(currentUnit(r)!.energy).toBe(4);
  });

  it("Pocket hourglass takes a turn off a cooldown", () => {
    const cooldown = (item: string) =>
      act(turnOf(runWith("pip", item), "pip"), "line", "e0").party.find(
        (u) => u.id === "pip",
      )!.cooldowns["line"];
    expect(cooldown("")).toBe(2);
    expect(cooldown("Pocket hourglass")).toBeUndefined();
  });
});
