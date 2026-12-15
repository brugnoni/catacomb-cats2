import { describe, expect, it } from "vitest";
import {
  act,
  buySkill,
  createRun,
  damagePreview,
  endTurn,
  enemyIntent,
  initialProgress,
  type Run,
  currentUnit,
} from "./game";

const fishbones = (n: number) => ({ ...initialProgress(), fishbones: n });
/** Luna carrying the given pair, both bought skills owned. */
const lunaRun = (pair: string[]) =>
  createRun(
    {
      ...initialProgress(),
      boughtSkills: ["surge", "mark"],
      skills: { luna: pair },
    },
    ["luna", "miso", "clover"],
  );
const turnOfLuna = (r: Run) => {
  r.order = ["luna", ...r.order.filter((x) => x !== "luna")];
  r.turn = 0;
  currentUnit(r)!.energy = 6;
  return r;
};
const foe = (r: Run, i: number) => r.enemies[i]!;
const toNextRound = (r: Run) => {
  for (let i = 0; i < 12 && r.round === 1; i++) r = endTurn(r);
  return r;
};

describe("Luna's skills", () => {
  it("starts with Moon blessing and Mirage; Moonwell and Lunar mark are bought", () => {
    const run = createRun(initialProgress(), ["luna", "miso", "clover"]);
    expect(run.party[0]!.abilities.map((a) => a.id)).toEqual([
      "strike",
      "fury",
      "mirage",
    ]);
    for (const id of ["surge", "mark"])
      expect(buySkill(fishbones(240), id).boughtSkills).toEqual([id]);
  });

  describe("Mirage", () => {
    const planned = () => {
      const r = turnOfLuna(lunaRun(["fury", "mirage"]));
      foe(r, 0).plan = { kind: "attack", targetId: "miso" };
      return r;
    };
    it("sends an announced attack to another enemy and shows it", () => {
      const r = act(planned(), "mirage", "e0");
      expect(currentUnit(r)!.energy).toBe(3);
      const intent = enemyIntent(r, foe(r, 0))!;
      expect(intent.mirageId).toBe("e1");
      expect(intent.targetId).toBeUndefined();
      const hp = [foe(r, 1).hp, r.party[1]!.hp];
      const next = toNextRound(r);
      expect(foe(next, 1).hp).toBeLessThan(hp[0]!);
      expect(next.party[1]!.hp).toBe(hp[1]);
    });
    it("is refused, spending nothing, in the three unfit cases", () => {
      const alone = planned();
      foe(alone, 1).hp = 0;
      expect(act(alone, "mirage", "e0")).toBe(alone);
      const team = planned();
      foe(team, 0).plan = { kind: "attack", targetId: "miso", wide: true };
      expect(act(team, "mirage", "e0")).toBe(team);
      const curse = planned();
      foe(curse, 0).plan = { kind: "curse", targetId: "miso" };
      expect(act(curse, "mirage", "e0")).toBe(curse);
    });
  });

  describe("Lunar mark", () => {
    const marked = () =>
      act(turnOfLuna(lunaRun(["mirage", "mark"])), "mark", "e0");
    it("adds 3 to every hit in previews and real hits, until the round ends", () => {
      const r = marked();
      expect(currentUnit(r)!.energy).toBe(5);
      const luna = r.party[0]!;
      const strike = luna.abilities[0]!;
      expect(damagePreview(r, luna, strike, foe(r, 0)).power).toBe(8);
      expect(damagePreview(r, luna, strike, foe(r, 1)).power).toBe(5);
      const hit = act(r, "strike", "e0");
      expect(foe(r, 0).hp - foe(hit, 0).hp).toBe(8 - foe(r, 0).armor);
      const next = toNextRound(r);
      expect(next.round).toBe(2);
      expect(damagePreview(next, luna, strike, foe(next, 0)).power).toBe(5);
    });
    it("works once per turn", () => {
      const r = marked();
      expect(act(r, "mark", "e1")).toBe(r);
    });
  });

  it("Moonwell on the caster adds 2 energy this turn; on an ally it waits for that ally's turn", () => {
    const r = act(turnOfLuna(lunaRun(["surge", "mirage"])), "surge", "luna");
    expect(currentUnit(r)!.energy).toBe(7);
    expect(act(r, "surge", "luna")).toBe(r);
    const ally = act(turnOfLuna(lunaRun(["surge", "mirage"])), "surge", "miso");
    expect(ally.party[1]!.bonusEnergy).toBe(2);
    expect(currentUnit(ally)!.energy).toBe(5);
    const next = endTurn(ally);
    expect(currentUnit(next)!.id).toBe("miso");
    expect(currentUnit(next)!.energy).toBe(5);
    expect(currentUnit(next)!.bonusEnergy).toBe(0);
  });
  it("Inspired does not raise Moonwell", () => {
    const r = turnOfLuna(lunaRun(["surge", "mirage"]));
    r.party[0]!.fury = 2;
    r.party[0]!.furyTurns = 3;
    expect(currentUnit(act(r, "surge", "luna"))!.energy).toBe(7);
  });
});
