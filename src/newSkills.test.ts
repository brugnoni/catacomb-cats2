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
import { BASH_SHIELD, BLOOM_HEAL } from "./progression";
import { idleRates, playRun, playerAfter, withLoadout } from "./sim";

const owned = {
  ...initialProgress(),
  boughtSkills: ["bash", "rally", "bloom", "charm"],
};
function setup(party: string[], skills: Record<string, string[]>): Run {
  const r = createRun({ ...owned, skills }, party);
  r.order = [...party, ...r.enemies.map((e) => e.id)];
  r.turn = 0;
  currentUnit(r)!.energy = 6;
  return r;
}
const unit = (r: Run, id: string) => r.party.find((u) => u.id === id)!;

describe("pools of Miso and Mei", () => {
  it("have 6 skills each: 2 free, 4 to unlock", () => {
    for (const id of ["miso", "clover"]) {
      const cat = CATS.find((c) => c.id === id)!;
      expect(skillPool(cat)).toHaveLength(6);
      expect(cat.free).toHaveLength(2);
    }
  });
  it("can be bought and equipped at camp", () => {
    let p = { ...initialProgress(), gold: 500 };
    p = buySkill(buySkill(p, "bash"), "bloom");
    p = equipSkill(p, "miso", "bash", "guard");
    p = equipSkill(p, "clover", "bloom", "heal");
    expect(p.skills.miso).toEqual(["bash", "taunt"]);
    expect(p.skills.clover).toEqual(["bloom", "revive"]);
  });
});

describe("Shield bash", () => {
  it("hits an enemy and shields Miso", () => {
    let r = setup(["miso", "luna", "pip"], { miso: ["bash", "guard"] });
    const foe = r.enemies[0]!;
    const hp = foe.hp;
    r = act(r, "bash", foe.id);
    expect(r.enemies[0]!.hp).toBeLessThan(hp);
    expect(unit(r, "miso").guard).toBe(BASH_SHIELD);
    expect(currentUnit(r)!.energy).toBe(4);
  });
  it("is limited to once per turn", () => {
    let r = setup(["miso", "luna", "pip"], { miso: ["bash", "guard"] });
    r = act(r, "bash", r.enemies[0]!.id);
    expect(act(r, "bash", r.enemies[0]!.id)).toBe(r);
  });
});

describe("Rallying cry", () => {
  it("inspires every living ally", () => {
    let r = setup(["miso", "luna", "pip"], { miso: ["rally", "guard"] });
    unit(r, "pip").hp = 0;
    r = act(r, "rally", "miso");
    expect(unit(r, "miso").fury).toBe(2);
    expect(unit(r, "luna").fury).toBe(2);
    expect(unit(r, "pip").furyTurns).toBe(0);
  });
});

describe("Thorn bloom", () => {
  it("hits an enemy and heals the most wounded ally", () => {
    let r = setup(["clover", "miso", "pip"], { clover: ["bloom", "heal"] });
    unit(r, "miso").hp = 10;
    unit(r, "pip").hp = 30;
    const foe = r.enemies[0]!;
    const hp = foe.hp;
    r = act(r, "bloom", foe.id);
    expect(r.enemies[0]!.hp).toBeLessThan(hp);
    expect(unit(r, "miso").hp).toBe(10 + BLOOM_HEAL);
    expect(unit(r, "pip").hp).toBe(30);
  });
  it("still strikes when everyone is healthy", () => {
    let r = setup(["clover", "miso", "pip"], { clover: ["bloom", "heal"] });
    const hp = r.enemies[0]!.hp;
    r = act(r, "bloom", r.enemies[0]!.id);
    expect(r.enemies[0]!.hp).toBeLessThan(hp);
  });
});

describe("Clover charm", () => {
  it("costs 1 and inspires an ally", () => {
    let r = setup(["clover", "miso", "pip"], { clover: ["charm", "heal"] });
    r = act(r, "charm", "miso");
    expect(unit(r, "miso").fury).toBe(2);
    expect(currentUnit(r)!.energy).toBe(5);
  });
});

describe("descriptions agree with the numbers", () => {
  const find = (cat: string, id: string) =>
    CATS.find((c) => c.id === cat)!.abilities.find((a) => a.id === id)!;
  it("name the damage, shield, heal and inspire values", () => {
    const bash = find("miso", "bash");
    const d = describeAbility(bash, bash.power);
    expect(d.text).toContain(String(bash.power));
    expect(d.note).toContain(String(BASH_SHIELD));
    const bloom = find("clover", "bloom");
    const b = describeAbility(bloom, bloom.power);
    expect(b.text).toContain(String(bloom.power));
    expect(b.note).toContain(String(BLOOM_HEAL));
    const rally = find("miso", "rally");
    expect(describeAbility(rally, rally.power).text).toContain("+2");
  });
});

describe("idle turns", () => {
  it("drop below 35% for Miso and Mei with the new skills (casual bot)", () => {
    const team = ["miso", "luna", "clover"];
    const results = Array.from({ length: 12 }, (_, i) =>
      playRun(
        withLoadout(playerAfter(1, team), team, "bought"),
        team,
        i + 1,
        "casual",
      ),
    );
    const rates = idleRates(results);
    expect(rates.miso).toBeLessThan(0.35);
    expect(rates.clover).toBeLessThan(0.35);
  }, 120_000);
});
