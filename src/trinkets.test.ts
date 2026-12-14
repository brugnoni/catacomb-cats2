import { describe, expect, it } from "vitest";
import {
  abilityTargetUnavailableReason,
  act,
  buildCat,
  claimRewards,
  createRun,
  currentUnit,
  damagePreview,
  endTurn,
  equip,
  initialProgress,
  ITEM_BONUS,
  ITEMS,
  nextRoom,
  trinketIdle,
  type Run,
} from "./game";
import { describeAbility } from "./abilityText";
import { identityT } from "./i18n";
import { itemBonusText } from "./uiText";

const PARTY = ["miso", "pip", "clover"];
const owned = {
  ...initialProgress(),
  inventory: [...ITEMS],
  // Mei carries her three skills, so a Trinket's effect on each one shows.
  skills: { clover: ["heal", "renewal", "revive"] },
};
const wear = (cat: string, item: string) => equip(owned, cat, item);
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

/** What the Bag says about each Trinket, and every number it changes on any cat. */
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
    const bare = buildCat(wear(id, ""), id);
    const worn = buildCat(wear(id, item), id);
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

describe("every Trinket", () => {
  it("is one of the four that change a rule", () => {
    expect(Object.keys(TRINKETS)).toEqual(Object.keys(ITEM_BONUS));
  });
  it.each(Object.entries(TRINKETS))(
    "%s changes exactly what its label says",
    (item, [label, expected]) => {
      expect(itemBonusText(item, identityT)).toBe(label);
      expect(changes(item)).toEqual(expected);
    },
  );
});

/** Who gets nothing from a Trinket. */
const NOBODY_ELSE = (user: string) => CATS_IDS.filter((id) => id !== user);
const IDLE: Record<string, string[]> = {
  "Pocket lantern": NOBODY_ELSE("miso"),
};
describe("no effect on the wearer", () => {
  it.each(Object.keys(TRINKETS))("%s is marked exactly there", (item) => {
    expect(
      CATS_IDS.filter((id) => trinketIdle(wear(id, item), id, item)),
    ).toEqual(IDLE[item] ?? []);
  });
});

describe("an empty slot", () => {
  it("is never marked as having no effect", () => {
    expect(trinketIdle(owned, "miso", "")).toBe(false);
  });
});

describe("Thorn ring limits", () => {
  const attacked = (guard: number, enemyHp: number) => {
    const r = createRun(wear("miso", "Thorn ring"), PARTY);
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
    const r = turnOf(createRun(wear("miso", "Brave bell"), PARTY), "miso");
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
    const p = wear("ember", "Brave bell");
    const r = turnOf(createRun(p, ["miso", "ember", "clover"]), "ember");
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
    const r = createRun(wear("miso", "Thorn ring"), PARTY);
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
    const p = wear("miso", "Snack bag");
    const next = (hp: number) => {
      const r = createRun(p, PARTY);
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
    const p = wear("miso", "Pocket lantern");
    const r = turnOf(createRun(p, PARTY), "miso");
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

describe("a new save", () => {
  it("has an empty Bag", () => {
    expect(initialProgress().inventory).toEqual([]);
  });
});

describe("a drop", () => {
  const bossDrop = (inventory: string[], seed: number) => {
    const r = turnOf(
      createRun({ ...initialProgress(), inventory }, PARTY, seed),
      "miso",
    );
    r.room = 2;
    r.enemies = [r.enemies[0]!];
    r.enemies[0]!.hp = 1;
    return act(r, "strike", r.enemies[0]!.id);
  };
  it("is only ever one of the four, then gold once all are owned", () => {
    let progress = initialProgress();
    for (let seed = 1; seed <= 4; seed++) {
      const won = bossDrop(progress.inventory, seed);
      progress = claimRewards(progress, { ...won, id: `run-${seed}` });
    }
    expect([...progress.inventory].sort()).toEqual([
      "Brave bell",
      "Pocket lantern",
      "Snack bag",
      "Thorn ring",
    ]);
    const full = bossDrop(progress.inventory, 5);
    expect([full.drop, full.items]).toEqual([20, []]);
  });
});
