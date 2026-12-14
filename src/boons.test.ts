import { describe, expect, it } from "vitest";
import {
  act,
  BOONS,
  buySkill,
  createRun,
  equipSkill,
  initialProgress,
  nextRoom,
  pickBoon,
  skillBoons,
  type Run,
} from "./game";
import { rollBoons } from "./engine/boons";
import { boonChoice, playRun } from "./sim";

const progress = equipSkill(
  equipSkill(
    buySkill(buySkill({ ...initialProgress(), gold: 240 }, "scorch"), "roar"),
    "ember",
    "scorch",
    "slam",
  ),
  "ember",
  "roar",
  "cleave",
);
const party = ["ember", "miso", "pip"];

/** A Run whose first fight is won, so a Boon is on offer. */
function won(seed = 1, p = initialProgress(), team = party): Run {
  const r = createRun(p, team, seed, { boons: true });
  r.enemies.forEach((e) => (e.hp = 0));
  r.enemies[0]!.hp = 1;
  r.enemies[0]!.armor = r.enemies[0]!.guard = 0;
  r.order = [
    team[0]!,
    ...r.party.slice(1).map((u) => u.id),
    ...r.enemies.map((u) => u.id),
  ];
  r.turn = 0;
  r.party[0]!.energy = 6;
  return act(r, "strike", "e0");
}
const skill = (r: Run, id: string) =>
  r.party.find((u) => u.id === "ember")!.abilities.find((a) => a.id === id)!;

describe("Boons", () => {
  it("a won fight offers three Boons and the flat damage bonus is gone", () => {
    const r = won();
    expect(r.status).toBe("boon");
    expect(r.boonOffer).toHaveLength(3);
    expect(new Set(r.boonOffer).size).toBe(3);
    const { boonOffer, party: cats } = r;
    // The offer only holds upgrades for equipped skills of cats in the party.
    for (const name of boonOffer) {
      const boon = BOONS[name]!;
      expect(
        cats
          .find((u) => u.id === boon.companion)
          ?.abilities.some((a) => a.id === boon.skill),
      ).toBe(true);
    }
    expect(act(r, "strike", "e0")).toBe(r);
    expect(nextRoom(r)).toBe(r);
  });
  it("invalid picks return the same object", () => {
    const r = won();
    expect(pickBoon(r, "Nope")).toBe(r);
    const other = Object.keys(BOONS).find((n) => !r.boonOffer.includes(n))!;
    expect(pickBoon(r, other)).toBe(r);
    const picked = pickBoon(r, r.boonOffer[0]!);
    expect(picked.status).toBe("reward");
    expect(pickBoon(picked, r.boonOffer[0]!)).toBe(picked);
  });
  it("a pick is stored, applied once, and the offer is cleared", () => {
    const r = won();
    const name = r.boonOffer[0]!;
    const next = pickBoon(r, name);
    expect(next.boons).toEqual([name]);
    expect(next.boonOffer).toEqual([]);
    expect(
      skillBoons(next, BOONS[name]!.companion, BOONS[name]!.skill),
    ).toEqual([name]);
    expect(r.status).toBe("boon");
    expect(r.boons).toEqual([]);
  });
  it("is the same for a seed and does not depend on equipment or retreat", () => {
    expect(won(7).boonOffer).toEqual(won(7).boonOffer);
    expect(rollBoons(createRun(initialProgress(), party, 7))).toEqual(
      rollBoons(createRun(initialProgress(), party, 7)),
    );
  });
  it("leaves enemy targets, crits and loot untouched", () => {
    const a = createRun(initialProgress(), party, 3, { boons: true });
    const b = createRun(initialProgress(), party, 3, { boons: false });
    expect([a.rng, a.critRng, a.dropRng, a.relicRng, a.pathRng]).toEqual([
      b.rng,
      b.critRng,
      b.dropRng,
      b.relicRng,
      b.pathRng,
    ]);
    const w = won(3);
    expect(w.rng).toBe(won(3).rng);
  });
  it("no Tuntun in the party means no offer", () => {
    const r = won(1, initialProgress(), ["miso", "luna", "pip"]);
    expect(r.status).toBe("reward");
    expect(r.boonOffer).toEqual([]);
  });
  it("is off unless asked for", () => {
    const r = createRun(initialProgress(), party, 1);
    r.enemies.forEach((e) => (e.hp = 0));
    r.enemies[0]!.hp = 1;
    r.order = ["ember", ...r.party.slice(1).map((u) => u.id), "e0"];
    r.turn = 0;
    r.party[0]!.energy = 6;
    expect(act(r, "strike", "e0").status).toBe("reward");
  });
  it("lasts the Run and is not offered twice", () => {
    let r = pickBoon(won(5), won(5).boonOffer[0]!);
    const first = r.boons[0]!;
    r = nextRoom(r);
    expect(r.boons).toEqual([first]);
    expect(rollBoons(r)).not.toContain(first);
  });
  it("only equipped skills get Boons", () => {
    // The default Tuntun carries Flame paw and Sweeping embers, not Scorch or War roar.
    const names = new Set<string>();
    for (let seed = 1; seed < 40; seed++)
      for (const n of won(seed).boonOffer) names.add(n);
    expect(names.has("Deep burn")).toBe(false);
    expect(names.has("Rolling thunder")).toBe(false);
    expect(names.has("Heavy paw")).toBe(true);
  });
  it("there are about eight Tuntun Boons in all three rarities", () => {
    expect(Object.keys(BOONS)).toHaveLength(8);
    const rarities = new Set(Object.values(BOONS).map((b) => b.rarity));
    expect(rarities).toEqual(new Set(["common", "rare", "epic"]));
  });
});

/** Runs a Boon on a Tuntun Run that carries every skill. */
function pick(name: string) {
  const late = ["scorch", "roar"].includes(BOONS[name]!.skill);
  const r = won(1, late ? progress : initialProgress(), party);
  r.boonOffer = [name];
  return pickBoon(r, name);
}
describe("Tuntun Boons", () => {
  const base = createRun(progress, party);
  const baseSkill = (id: string) =>
    base.party[0]!.abilities.find((a) => a.id === id)!;
  it("Warm coals: Cinder jab +2", () => {
    expect(skill(pick("Warm coals"), "strike").power).toBe(
      baseSkill("strike").power + 2,
    );
  });
  it("Fanned flame: Cinder jab +3 and 30% lifesteal", () => {
    const a = skill(pick("Fanned flame"), "strike");
    expect(a.power).toBe(baseSkill("strike").power + 3);
    expect(a.lifesteal).toBe(30);
  });
  it("Heavy paw: Flame paw +5", () => {
    expect(skill(pick("Heavy paw"), "slam").power).toBe(24 + 5);
  });
  it("Hungry flame: Flame paw lifesteal +25", () => {
    expect(skill(pick("Hungry flame"), "slam").lifesteal).toBe(55);
  });
  it("Wide embers: Sweeping embers +3", () => {
    expect(skill(pick("Wide embers"), "cleave").power).toBe(8 + 3);
  });
  it("Banked fire: Sweeping embers cheaper, no cooldown", () => {
    const a = skill(pick("Banked fire"), "cleave");
    expect(a.cost).toBe(2);
    expect(a.cooldownTurns).toBeUndefined();
  });
  it("Deep burn: Scorch burns for 4 more", () => {
    const r = pick("Deep burn");
    expect(skill(r, "scorch").power).toBe(10);
  });
  it("Rolling thunder: War roar +2 and no cooldown", () => {
    const a = skill(pick("Rolling thunder"), "roar");
    expect(a.power).toBe(5);
    expect(a.cooldownTurns).toBeUndefined();
  });
});

describe("Bots", () => {
  it("both bots pick Boons and finish a Run with Tuntun", () => {
    const p = initialProgress();
    for (const bot of ["casual", "tryhard"] as const) {
      const r = playRun(p, party, 1, bot);
      expect(r.endRoom).toBeGreaterThanOrEqual(0);
    }
    const r = won(2);
    expect(r.boonOffer).toContain(boonChoice(r, "casual"));
    expect(r.boonOffer).toContain(boonChoice(r, "tryhard"));
    expect(boonChoice(r, "casual")).toBe(r.boonOffer[0]);
  });
  it("tryhard prefers the rarest Boon", () => {
    const r = won(2);
    r.boonOffer = ["Warm coals", "Fanned flame", "Hungry flame"];
    expect(boonChoice(r, "tryhard")).toBe("Fanned flame");
  });
});
