import { describe, expect, it } from "vitest";
import {
  RELICS,
  buySkill,
  createRun,
  equipSkill,
  initialProgress,
  parseProgress,
  pickRelic,
  type Progress,
} from "./game";

const skillsOf = (p: Progress, id: string) => {
  const others = ["miso", "luna", "pip"].filter((x) => x !== id).slice(0, 2);
  const run = createRun(p, [id, ...others], 1);
  return run.party[0]!.abilities.map((a) => a.id);
};
const rich = (fishbones: number): Progress => ({
  ...initialProgress(),
  fishbones,
});
const withRenewal = (replacing = "revive") =>
  equipSkill(buySkill(rich(120), "renewal"), "clover", "renewal", replacing);

describe("skill pool", () => {
  it("takes only the basic attack and the free skills into a new Run", () => {
    const p = initialProgress();
    expect(skillsOf(p, "miso")).toEqual(["strike", "guard", "taunt"]);
    expect(skillsOf(p, "luna")).toEqual(["strike", "fury", "mirage"]);
    expect(skillsOf(p, "pip")).toEqual(["strike", "line", "pierce"]);
    expect(skillsOf(p, "clover")).toEqual(["strike", "heal", "revive"]);
    expect(skillsOf(p, "ember")).toEqual(["strike", "slam", "cleave"]);
  });
  it("buys a locked skill for 120 Fishbones, once", () => {
    const bought = buySkill(rich(130), "renewal");
    expect(bought.fishbones).toBe(10);
    expect(bought.boughtSkills).toEqual(["renewal"]);
    const again = { ...bought, fishbones: 500 };
    expect(buySkill(again, "renewal")).toBe(again);
  });
  it("refuses a purchase without enough Fishbones or of a skill not for sale", () => {
    const poor = rich(119);
    expect(buySkill(poor, "renewal")).toBe(poor);
    const p = rich(500);
    for (const id of ["heal", "strike", "nope"])
      expect(buySkill(p, id)).toBe(p);
  });
  it("equips an owned skill in place of an equipped one", () => {
    expect(skillsOf(withRenewal(), "clover")).toEqual([
      "strike",
      "heal",
      "renewal",
    ]);
  });
  it("refuses to equip what is locked, foreign, repeated or not replacing", () => {
    const p = initialProgress();
    expect(equipSkill(p, "clover", "renewal", "heal")).toBe(p);
    expect(equipSkill(p, "clover", "guard", "heal")).toBe(p);
    expect(equipSkill(p, "clover", "heal", "revive")).toBe(p);
    const bought = buySkill(rich(120), "renewal");
    expect(equipSkill(bought, "clover", "renewal", "strike")).toBe(bought);
    expect(equipSkill(bought, "nobody", "renewal", "heal")).toBe(bought);
  });
  it("keeps purchases and choices through a save and reload", () => {
    const saved = parseProgress(JSON.stringify(withRenewal()));
    expect(saved).toEqual(withRenewal());
  });
  it("drops unusable skill entries without resetting the save", () => {
    const load = (extra: object) =>
      parseProgress(JSON.stringify({ ...rich(77), ...extra }));
    const bad = load({
      boughtSkills: ["renewal", "renewal", "nope", 3],
      skills: {
        clover: ["heal", "heal"],
        miso: ["guard"],
        luna: ["fury", "line"],
        nobody: ["heal", "revive"],
        pip: "line",
      },
    });
    expect(bad.fishbones).toBe(77);
    expect(bad.boughtSkills).toEqual(["renewal"]);
    expect(bad.skills).toEqual({});
    // A skill that was never bought cannot be loaded as equipped.
    expect(load({ skills: { clover: ["heal", "renewal"] } }).skills).toEqual(
      {},
    );
    const older = load({ boughtSkills: undefined, skills: undefined });
    expect([older.boughtSkills, older.skills]).toEqual([[], {}]);
  });
});

describe("Relic offers follow the equipped skills", () => {
  const offered = (p: Progress, party: string[]) => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 200; seed++)
      for (const name of createRun(
        { ...p, unlockedRelics: Object.keys(RELICS) },
        party,
        seed,
        { relics: true },
      ).offer)
        seen.add(name);
    return seen;
  };
  const only = (skills: Progress["skills"]): Progress => ({
    ...initialProgress(),
    skills,
  });
  it("offers a skill's Relic only while someone has it equipped", () => {
    const party = ["miso", "pip", "ember"];
    const names = ["Stone den", "Smoke step", "Overheat"];
    const all = offered(initialProgress(), party);
    for (const name of names) expect(all).toContain(name);
    const some = offered(
      only({ miso: [], pip: ["pierce"], ember: ["cleave"] }),
      party,
    );
    for (const name of names) expect(some).not.toContain(name);
    // Relics of the basic attack stay.
    expect(some).toContain("Shield stance");
  });
  it("offers Hurried remedy only with Healing purr equipped", () => {
    const party = ["clover", "luna", "pip"];
    expect(offered(initialProgress(), party)).toContain("Hurried remedy");
    const without = equipSkill(
      buySkill(rich(120), "renewal"),
      "clover",
      "renewal",
      "heal",
    );
    expect(offered(without, party)).not.toContain("Hurried remedy");
  });
  it("still lets an offered Relic be picked", () => {
    const run = createRun(initialProgress(), ["miso", "luna", "pip"], 3, {
      relics: true,
    });
    expect(pickRelic(run, run.offer[0]!).status).toBe("combat");
  });
});
