import { describe, expect, it } from "vitest";
import {
  act,
  buySkill,
  createRun,
  currentUnit,
  equipSkill,
  initialProgress,
  CATS,
  type Run,
} from "./game";
import { skillPool } from "./engine/skills";
import { describeAbility } from "./abilityText";
import { idleRates, playRun, playerAfter, withLoadout } from "./sim";

const owned = {
  ...initialProgress(),
  boughtSkills: ["starfall", "mend", "dart", "flurry", "dare", "brand"],
};
function setup(party: string[], skills: Record<string, string[]>): Run {
  const r = createRun({ ...owned, skills }, party);
  r.order = [...party, ...r.enemies.map((e) => e.id)];
  r.turn = 0;
  currentUnit(r)!.energy = 6;
  return r;
}
const unit = (r: Run, id: string) => r.party.find((u) => u.id === id)!;
const find = (cat: string, id: string) =>
  CATS.find((c) => c.id === cat)!.abilities.find((a) => a.id === id)!;

describe("pools of Luna, Pursian and Tuntun", () => {
  it("have 6 skills each: 2 free, 4 to unlock", () => {
    for (const id of ["luna", "pip", "ember"]) {
      const cat = CATS.find((c) => c.id === id)!;
      expect(skillPool(cat)).toHaveLength(6);
      expect(cat.free).toHaveLength(2);
    }
  });
  it("can be bought and equipped at camp", () => {
    let p = { ...initialProgress(), gold: 900 };
    for (const id of ["starfall", "dart", "dare"]) p = buySkill(p, id);
    p = equipSkill(p, "luna", "starfall", "fury");
    p = equipSkill(p, "pip", "dart", "pierce");
    p = equipSkill(p, "ember", "dare", "slam");
    expect(p.skills.luna).toEqual(["starfall", "mirage"]);
    expect(p.skills.pip).toEqual(["line", "dart"]);
    expect(p.skills.ember).toEqual(["dare", "cleave"]);
  });
});

describe("Luna's new skills", () => {
  it("Starfall hits every enemy", () => {
    let r = setup(["luna", "miso", "pip"], { luna: ["starfall", "fury"] });
    const before = r.enemies.map((e) => e.hp);
    r = act(r, "starfall", "luna");
    r.enemies.forEach((e, i) => expect(e.hp).toBeLessThan(before[i]!));
  });
  it("Moon mend costs 1 and heals an ally", () => {
    let r = setup(["luna", "miso", "pip"], { luna: ["mend", "fury"] });
    unit(r, "miso").hp = 10;
    r = act(r, "mend", "miso");
    expect(unit(r, "miso").hp).toBe(14);
    expect(currentUnit(r)!.energy).toBe(5);
  });
});

describe("Pursian's new skills", () => {
  it("Poison dart burns an enemy", () => {
    let r = setup(["pip", "miso", "luna"], { pip: ["dart", "line"] });
    r = act(r, "dart", r.enemies[0]!.id);
    expect(r.enemies[0]!.burnTurns).toBeGreaterThan(0);
  });
  it("Flurry hits every enemy and then rests", () => {
    let r = setup(["pip", "miso", "luna"], { pip: ["flurry", "line"] });
    const before = r.enemies.map((e) => e.hp);
    r = act(r, "flurry", "pip");
    r.enemies.forEach((e, i) => expect(e.hp).toBeLessThan(before[i]!));
    expect(act(r, "flurry", "pip")).toBe(r);
  });
});

describe("Tuntun's new skills", () => {
  it("Bonfire dare draws attacks and shields Tuntun", () => {
    let r = setup(["ember", "miso", "luna"], { ember: ["dare", "slam"] });
    r = act(r, "dare", "ember");
    expect(r.tauntId).toBe("ember");
    expect(unit(r, "ember").guard).toBe(4);
  });
  it("Cinder brand marks an enemy for 1 energy", () => {
    let r = setup(["ember", "miso", "luna"], { ember: ["brand", "slam"] });
    r = act(r, "brand", r.enemies[0]!.id);
    expect(r.enemies[0]!.marked).toBe(true);
    expect(currentUnit(r)!.energy).toBe(5);
  });
});

describe("descriptions agree with the numbers", () => {
  it("name the power of each new skill", () => {
    for (const [cat, id] of [
      ["luna", "starfall"],
      ["luna", "mend"],
      ["pip", "dart"],
      ["pip", "flurry"],
      ["ember", "dare"],
      ["ember", "brand"],
    ] as const) {
      const a = find(cat, id);
      const d = describeAbility(a, a.power);
      expect(`${d.text} ${d.note ?? ""}`).toContain(String(a.power));
    }
  });
});

describe("idle turns", () => {
  it("stay below 35% for Luna, Pursian and Tuntun with the new skills (casual bot)", () => {
    const team = ["luna", "pip", "ember"];
    const results = Array.from({ length: 12 }, (_, i) =>
      playRun(
        withLoadout(playerAfter(1, team), team, "bought"),
        team,
        i + 1,
        "casual",
      ),
    );
    const rates = idleRates(results);
    expect(rates.luna).toBeLessThan(0.35);
    expect(rates.pip).toBeLessThan(0.35);
    expect(rates.ember).toBeLessThan(0.35);
  }, 120_000);
});
