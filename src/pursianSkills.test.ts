import { describe, expect, it } from "vitest";
import {
  act,
  buySkill,
  cooldownRemaining,
  createRun,
  endTurn,
  equipSkill,
  initialProgress,
  type Run,
  currentUnit,
} from "./game";

const owned = equipSkill(
  equipSkill(
    buySkill(
      buySkill({ ...initialProgress(), fishbones: 240 }, "finish"),
      "smoke",
    ),
    "pip",
    "finish",
    "line",
  ),
  "pip",
  "smoke",
  "pierce",
);
/** A Run on Pursian's turn with both bought skills equipped. */
function pursian(): Run {
  const r = createRun(owned, ["pip", "miso", "clover"]);
  r.order = ["pip", "miso", "clover", ...r.enemies.map((u) => u.id)];
  r.turn = 0;
  currentUnit(r)!.energy = 6;
  return r;
}

describe("Pursian: Finisher", () => {
  it("is for sale at the usual price", () => {
    expect(owned.boughtSkills).toEqual(["finish", "smoke"]);
    expect(owned.fishbones).toBe(0);
  });
  it("is refused at 40% HP or more, without spending anything", () => {
    const r = pursian();
    const foe = r.enemies[0]!;
    foe.maxHp = 100;
    foe.hp = 40;
    expect(act(r, "finish", foe.id)).toBe(r);
    foe.hp = 100;
    expect(act(r, "finish", foe.id)).toBe(r);
  });
  it("deals 18 damage to an enemy below 40% HP for 2 AP, once per turn", () => {
    const r = pursian();
    const foe = r.enemies[0]!;
    foe.maxHp = 100;
    foe.hp = 39;
    foe.armor = 0;
    const after = act(r, "finish", foe.id);
    expect(after.enemies[0]!.hp).toBe(21);
    expect(currentUnit(after)!.energy).toBe(currentUnit(r)!.energy - 2);
    expect(act(after, "finish", foe.id)).toBe(after);
  });
});

describe("Pursian: Smoke bomb", () => {
  it("shows as an effect on the ally, costs 2 AP and starts a 2-turn cooldown", () => {
    const r = act(pursian(), "smoke", "miso");
    expect(r.party[1]!.smoke).toBe(true);
    expect(currentUnit(r)!.energy).toBe(4);
    expect(cooldownRemaining(r.party[0]!, r.party[0]!.abilities[2]!)).toBe(3);
  });
  it("is refused on an ally that already has it", () => {
    const r = act(pursian(), "smoke", "miso");
    r.uses = {};
    r.party[0]!.cooldowns = {};
    expect(act(r, "smoke", "miso")).toBe(r);
  });
  it("makes exactly one attack against the ally miss", () => {
    const attacks = (smoke: boolean) => {
      let r = pursian();
      if (smoke) r = act(r, "smoke", "miso");
      for (const e of r.enemies) e.plan = { kind: "attack", targetId: "miso" };
      while (r.round === 1) r = endTurn(r);
      return r;
    };
    const plain = attacks(false);
    const smoked = attacks(true);
    expect(smoked.party[1]!.smoke).toBeUndefined();
    expect(smoked.log.filter((l) => /lost in the smoke/.test(l))).toHaveLength(
      1,
    );
    expect(smoked.party[1]!.hp).toBeGreaterThan(plain.party[1]!.hp);
  });
});
