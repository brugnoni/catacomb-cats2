import { describe, expect, it } from "vitest";
import {
  abilityPower,
  abilityUnavailableReason,
  act,
  buySkill,
  createRun,
  currentUnit,
  damagePreview,
  endTurn,
  equipSkill,
  initialProgress,
  type Run,
} from "./game";

const owned = equipSkill(
  equipSkill(
    buySkill(
      buySkill({ ...initialProgress(), fishbones: 240 }, "scorch"),
      "roar",
    ),
    "ember",
    "scorch",
    "slam",
  ),
  "ember",
  "roar",
  "cleave",
);
/** Tuntun's turn, first in the order, against tough enemies. */
function tuntunTurn(): Run {
  const r = createRun(owned, ["ember", "miso", "pip"]);
  r.enemies.forEach((e) => {
    e.hp = e.maxHp = 100;
    e.initiative = -1;
  });
  r.order = [
    "ember",
    ...r.party.slice(1).map((u) => u.id),
    ...r.enemies.map((u) => u.id),
  ];
  r.turn = 0;
  currentUnit(r)!.energy = 6;
  r.uses = {};
  currentUnit(r)!.energy = 6;
  return r;
}
/** Ends turns until it is Tuntun's again in a later round. */
function nextOwnTurn(run: Run): Run {
  const round = run.round;
  let r = run;
  for (let i = 0; i < 20 && r.status === "combat"; i++) {
    r = endTurn(r);
    if (r.round > round && currentUnit(r)?.id === "ember") break;
  }
  return r;
}
const ability = (r: Run, id: string) =>
  r.party[0]!.abilities.find((a) => a.id === id)!;

describe("Tuntun's bought skills", () => {
  it("are for sale at the usual price and equip in place of a free skill", () => {
    const r = createRun(owned, ["ember", "miso", "pip"]);
    expect(r.party[0]!.abilities.map((a) => a.id)).toEqual([
      "strike",
      "scorch",
      "roar",
    ]);
    const poor = { ...initialProgress(), fishbones: 119 };
    expect(buySkill(poor, "scorch")).toBe(poor);
  });
});

describe("Scorch", () => {
  it("costs 2 AP, once per turn, and burns the enemy for 6 on each of its next 2 turns", () => {
    let r = tuntunTurn();
    r = act(r, "scorch", "e0");
    expect(currentUnit(r)!.energy).toBe(4);
    expect(r.enemies[0]!.hp).toBe(100);
    expect(abilityUnavailableReason(r, ability(r, "scorch"))).toBe(
      "Turn limit reached",
    );
    r = nextOwnTurn(r);
    expect(r.enemies[0]!.hp).toBe(94);
    r = nextOwnTurn(r);
    expect(r.enemies[0]!.hp).toBe(88);
    r = nextOwnTurn(r);
    expect(r.enemies[0]!.hp).toBe(88);
  });
  it("can kill an enemy on its turn and ends the Room correctly", () => {
    let r = tuntunTurn();
    r.enemies.forEach((e) => (e.hp = 0));
    r.enemies[0]!.hp = 5;
    r = act(r, "scorch", "e0");
    expect(r.status).toBe("combat");
    r = nextOwnTurn(r);
    expect(r.enemies[0]!.hp).toBe(0);
    expect(r.status).toBe("reward");
    expect(r.fishbones).toBeGreaterThan(0);
  });
});

describe("War roar", () => {
  it("lowers every enemy's damage by 3 until the round ends", () => {
    let r = tuntunTurn();
    const base = abilityPower(r, r.enemies[0]!, r.enemies[0]!.abilities[0]!);
    r = act(r, "roar", "ember");
    expect(currentUnit(r)!.energy).toBe(4);
    for (const e of r.enemies)
      expect(abilityPower(r, e, e.abilities[0]!)).toBe(Math.max(0, base - 3));
    const hit = damagePreview(
      r,
      r.enemies[0]!,
      r.enemies[0]!.abilities[0]!,
      r.party[1]!,
    );
    expect(hit.power).toBe(Math.max(0, base - 3));
    // The cats are not weakened by it.
    const miso = r.party[1]!;
    expect(abilityPower(r, miso, miso.abilities[0]!)).toBe(
      miso.abilities[0]!.power,
    );
    r = nextOwnTurn(r);
    r.enemies.forEach((e) => (e.fury = 0)); // an enemy blessing is not the roar
    expect(abilityPower(r, r.enemies[0]!, r.enemies[0]!.abilities[0]!)).toBe(
      base,
    );
  });
  it("rests for one turn after use", () => {
    let r = tuntunTurn();
    r = act(r, "roar", "ember");
    expect(abilityUnavailableReason(r, ability(r, "roar"))).toContain(
      "Cooldown",
    );
    r = nextOwnTurn(r);
    expect(abilityUnavailableReason(r, ability(r, "roar"))).toContain(
      "Cooldown",
    );
    r = nextOwnTurn(r);
    expect(abilityUnavailableReason(r, ability(r, "roar"))).toBeUndefined();
  });
});
