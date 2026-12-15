import { describe, expect, it } from "vitest";
import {
  abilityTargetUnavailableReason,
  act,
  buildCat,
  createRun,
  currentUnit,
  damagePreview,
  endTurn,
  equipGear,
  unequipGear,
  parseProgress,
  GEAR_SLOTS,
  initialProgress,
  GEAR,
  nextRoom,
  gearIdle,
  type Run,
} from "./game";
import { describeAbility } from "./abilityText";
import { identityT } from "./i18n";
import { itemBonusText } from "./uiText";
import { wearing } from "./gearTestHelpers";

const PARTY = ["miso", "pip", "clover"];
const owned = {
  ...initialProgress(),
  // Mei carries her three skills, so a Gear's effect on each one shows.
  skills: { clover: ["heal", "renewal", "revive"] },
};
/** A fresh Run with `cat` already wearing `item`. */
const runWith = (cat: string, item: string, party = PARTY, seed = 1) =>
  wearing(createRun(owned, party, seed), cat, item);
const cat = (r: Run, id: string) => r.party.find((u) => u.id === id)!;
const skill = (r: Run, id: string, ability: string) =>
  cat(r, id).abilities.find((a) => a.id === ability)!;

/** Makes it `id`'s turn, with harmless durable foes. */
function turnOf(r: Run, id: string): Run {
  r.order = [id, ...r.order.filter((x) => x !== id)];
  r.turn = 0;
  currentUnit(r)!.energy = 6;
  for (const e of r.enemies) {
    e.hp = e.maxHp = 500;
    e.armor = 0;
    e.guard = 0;
  }
  expect(currentUnit(r)!.id).toBe(id);
  return r;
}

const CATS_IDS = ["miso", "luna", "pip", "clover", "ember"];
const SHIELDS = ["miso.guard", "miso.taunt"];
const each = (keys: string[], n: number) =>
  Object.fromEntries(keys.map((k) => [k, n]));
const everyCat = (stat: string, n: number) =>
  each(
    CATS_IDS.map((id) => `${id}.${stat}`),
    n,
  );

/** What the panel says about each Gear, and every number it changes on any cat. */
const TRINKETS: Record<string, [string, Record<string, unknown>]> = {
  "Thorn ring": ["(Returns 1 damage to attackers)", everyCat("thorns", 1)],
  "Pocket lantern": ["(Their shields last 1 more turn)", each(SHIELDS, 4)],
  "Snack bag": ["(Heals 4 HP at each room start)", everyCat("roomHeal", 4)],
  "Brave bell": ["(+1 ATK below half HP)", everyCat("lowHpAttack", 1)],
};

/** Every number that differs from the bare cat, keyed "cat.stat" or "cat.skill". */
function changes(item: string) {
  const out: Record<string, unknown> = {};
  for (const id of CATS_IDS) {
    const bare = buildCat(owned, id);
    const worn = buildCat(owned, id, item ? [item] : []);
    for (const stat of [
      "maxHp",
      "initiative",
      "thorns",
      "roomHeal",
      "lowHpAttack",
    ] as const)
      if (worn[stat] !== bare[stat])
        out[`${id}.${stat}`] = worn[stat] - bare[stat];
    worn.abilities.forEach((a, i) => {
      const was = bare.abilities[i]!;
      const key = `${id}.${a.id}`;
      if (a.power !== was.power) out[key] = a.power - was.power;
      if (a.duration !== was.duration) out[key] = a.duration;
    });
  }
  return out;
}

describe("every Common Gear", () => {
  it("starts with the four Trinkets that became Common Gear", () => {
    expect(Object.keys(TRINKETS)).toEqual(Object.keys(GEAR).slice(0, 4));
  });
  it.each(Object.entries(TRINKETS))(
    "%s changes exactly what its label says",
    (item, [label, expected]) => {
      expect(itemBonusText(item, identityT)).toBe(label);
      expect(changes(item)).toEqual(expected);
    },
  );
});

/** Who gets nothing from a Gear. */
const NOBODY_ELSE = (user: string) => CATS_IDS.filter((id) => id !== user);
const IDLE: Record<string, string[]> = {
  "Pocket lantern": NOBODY_ELSE("miso"),
};
describe("no effect on the wearer", () => {
  it.each(Object.keys(TRINKETS))("%s is marked exactly there", (item) => {
    expect(CATS_IDS.filter((id) => gearIdle(owned, id, item))).toEqual(
      IDLE[item] ?? [],
    );
  });
});

describe("an empty slot", () => {
  it("is never marked as having no effect", () => {
    expect(gearIdle(owned, "miso", "")).toBe(false);
  });
});

describe("Thorn ring limits", () => {
  const attacked = (guard: number, enemyHp: number) => {
    const r = runWith("miso", "Thorn ring");
    r.order = ["miso", "e0"];
    r.turn = 0;
    r.enemies = [r.enemies[0]!];
    Object.assign(r.enemies[0]!, {
      plan: { kind: "attack", targetId: "miso" },
      hp: enemyHp,
    });
    Object.assign(cat(r, "miso"), { guard, guardTurns: guard ? 3 : 0 });
    return endTurn(r);
  };
  it("returns nothing when the shield takes the whole hit", () => {
    expect(attacked(99, 10).enemies[0]!.hp).toBe(10);
  });
  it("clears the room when it fells the last enemy", () => {
    expect(attacked(0, 1).status).toBe("reward");
  });
});

describe("Brave bell", () => {
  it("adds 1 attack strictly below half HP", () => {
    const r = turnOf(runWith("miso", "Brave bell"), "miso");
    const miso = cat(r, "miso");
    const dealt = (hp: number) => {
      miso.hp = hp;
      return damagePreview(r, miso, skill(r, "miso", "strike"), r.enemies[0]!)
        .power;
    };
    expect(dealt(miso.maxHp / 2)).toBe(5);
    expect(dealt(miso.maxHp / 2 - 1)).toBe(6);
  });
  it("keeps preview and resolution equal when lifesteal crosses half mid-sweep", () => {
    const r = turnOf(
      runWith("ember", "Brave bell", ["miso", "ember", "clover"]),
      "ember",
    );
    const ember = cat(r, "ember");
    ember.hp = Math.ceil(ember.maxHp / 2) - 1;
    const cleave = skill(r, "ember", "cleave");
    const previews = r.enemies.map(
      (e) => damagePreview(r, ember, cleave, e).damage,
    );
    const after = act(r, "cleave", "ember");
    expect(after.enemies.map((e, i) => r.enemies[i]!.hp - e.hp)).toEqual(
      previews,
    );
  });
});

describe("Thorn ring", () => {
  it("returns 1 damage to whoever hits the wearer", () => {
    const r = runWith("miso", "Thorn ring");
    r.order = ["miso", "e0"];
    r.turn = 0;
    r.enemies = [r.enemies[0]!];
    r.enemies[0]!.plan = { kind: "attack", targetId: "miso" };
    const before = r.enemies[0]!.hp;
    const after = endTurn(r);
    expect(cat(after, "miso").hp).toBeLessThan(cat(r, "miso").hp);
    expect(after.enemies[0]!.hp).toBe(before - 1);
  });
});

describe("Snack bag", () => {
  it("heals 4 at the start of every room, never above max HP", () => {
    const next = (hp: number) => {
      const r = runWith("miso", "Snack bag");
      r.status = "reward";
      cat(r, "miso").hp = hp;
      // No enemy acts before we look.
      for (const u of r.party) u.initiative = 999;
      return cat(nextRoom(r), "miso").hp;
    };
    expect(next(10)).toBe(14);
    expect(next(38)).toBe(40);
  });
});

describe("Pocket lantern", () => {
  it("makes only the wearer's Guards last one more turn, and says so", () => {
    const r = turnOf(runWith("miso", "Pocket lantern"), "miso");
    expect(cat(act(r, "guard", "pip"), "pip").guardTurns).toBe(4);
    expect(cat(act(r, "taunt", "miso"), "miso").guardTurns).toBe(4);
    const guard = skill(r, "miso", "guard");
    expect(describeAbility(guard, guard.power).text).toContain("4 turns");
    // A 3-turn shield is not yet at the wearer's full duration.
    Object.assign(cat(r, "pip"), { guard: 8, guardTurns: 3 });
    expect(abilityTargetUnavailableReason(r, guard, "pip")).toBeUndefined();
    const plain = turnOf(createRun(owned, PARTY), "miso");
    expect(cat(act(plain, "guard", "pip"), "pip").guardTurns).toBe(3);
  });
});

describe("the Run bag and equipping", () => {
  const openRun = (
    gear: string[] = ["Thorn ring", "Snack bag", "Brave bell"],
  ) => ({ ...createRun(owned, PARTY), status: "map", gear }) as Run;
  it("wears Gear in a free slot and shows it on the cat", () => {
    const r = equipGear(openRun(), "miso", "Thorn ring");
    expect(r.worn.miso).toEqual(["Thorn ring", ""]);
    expect(cat(r, "miso").thorns).toBe(1);
    expect(r.gear).toEqual(openRun().gear);
  });
  it("gives each cat two slots, and a full pair needs a slot to swap", () => {
    expect(GEAR_SLOTS).toBe(2);
    let r = equipGear(openRun(), "miso", "Thorn ring");
    r = equipGear(r, "miso", "Snack bag");
    expect(r.worn.miso).toEqual(["Thorn ring", "Snack bag"]);
    expect(equipGear(r, "miso", "Brave bell")).toBe(r);
    const swapped = equipGear(r, "miso", "Brave bell", 0);
    expect(swapped.worn.miso).toEqual(["Brave bell", "Snack bag"]);
    expect(cat(swapped, "miso").thorns).toBe(0);
    expect(cat(swapped, "miso").lowHpAttack).toBe(1);
  });
  it("moves a piece from one cat to another, never worn twice", () => {
    let r = equipGear(openRun(), "miso", "Thorn ring");
    r = equipGear(r, "pip", "Thorn ring");
    expect(r.worn.miso).toEqual(["", ""]);
    expect(cat(r, "miso").thorns).toBe(0);
    expect(cat(r, "pip").thorns).toBe(1);
  });
  it("takes Gear off back into the bag", () => {
    const worn = equipGear(
      openRun(["Pocket lantern"]),
      "miso",
      "Pocket lantern",
    );
    const r = unequipGear(worn, "miso", 0);
    expect(r.worn.miso).toEqual(["", ""]);
    expect(r.gear).toContain("Pocket lantern");
    expect(cat(r, "miso").abilities).toEqual(buildCat(owned, "miso").abilities);
  });
  it("returns the very same Run for anything invalid", () => {
    const r = openRun();
    expect(equipGear(r, "miso", "Lucky coin")).toBe(r);
    expect(equipGear(r, "ember", "Thorn ring")).toBe(r);
    expect(equipGear(r, "miso", "Thorn ring", 2)).toBe(r);
    expect(equipGear(r, "miso", "Thorn ring", -1)).toBe(r);
    const empty = { ...r, gear: [] };
    expect(equipGear(empty, "miso", "Thorn ring")).toBe(empty);
    expect(unequipGear(r, "miso", 0)).toBe(r);
    expect(unequipGear(r, "nobody", 0)).toBe(r);
    const worn = equipGear(r, "miso", "Thorn ring");
    expect(equipGear(worn, "miso", "Thorn ring")).toBe(worn);
    expect(unequipGear(worn, "miso", 5)).toBe(worn);
    for (const status of ["combat", "relic", "boon", "defeat"] as const) {
      const busy = { ...r, status };
      expect(equipGear(busy, "miso", "Thorn ring")).toBe(busy);
      expect(unequipGear({ ...worn, status }, "miso", 0)).toEqual({
        ...worn,
        status,
      });
    }
  });
  it("lasts the Run only: the save never keeps it", () => {
    const r = equipGear(openRun(), "miso", "Thorn ring");
    expect(JSON.stringify(parseProgress(JSON.stringify(owned)))).not.toContain(
      "Thorn ring",
    );
    expect(r.gear).toContain("Thorn ring");
  });
});

describe("save version 4", () => {
  const v3 = {
    ...owned,
    version: 3,
    gold: owned.fishbones,
    inventory: ["Snack bag", "Thorn ring"],
    equipment: { miso: "Thorn ring", pip: "Snack bag" },
  } as Record<string, unknown>;
  delete v3.unlockedGear;
  delete v3.fishbones;
  it("turns owned Trinkets into unlocked Gear and drops who wore what", () => {
    const p = parseProgress(JSON.stringify(v3));
    expect(p.version).toBe(6);
    expect(p.unlockedGear).toEqual(["Snack bag", "Thorn ring"]);
    expect(p).not.toHaveProperty("equipment");
    expect(p).not.toHaveProperty("inventory");
    expect(p.fishbones).toBe(owned.fishbones);
  });
  it("migrates version 2 saves the same way and reads version 4 back unchanged", () => {
    const p2 = parseProgress(JSON.stringify({ ...v3, version: 2 }));
    expect(p2.unlockedGear).toEqual(["Snack bag", "Thorn ring"]);
    expect(parseProgress(JSON.stringify(p2))).toEqual(p2);
  });
  it("refuses unknown Gear instead of keeping it", () => {
    const bad = JSON.stringify({ ...owned, unlockedGear: ["Lost sock"] });
    expect(parseProgress(bad)).toEqual(initialProgress());
  });
});
