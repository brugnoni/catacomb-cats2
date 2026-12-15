import { describe, expect, it } from "vitest";
import {
  act,
  buySkill,
  createRun,
  currentUnit,
  endTurn,
  initialProgress,
  pickRelic,
  type Run,
} from "./game";
import { wearing } from "./gearTestHelpers";

/** Miso carrying Shield wall and Counter stance, holding the given Relics. */
const wallRun = (relics: string[] = [], item = "") => {
  let p = { ...initialProgress(), fishbones: 500 };
  p = buySkill(buySkill(p, "wall"), "counter");
  p = { ...p, skills: { miso: ["wall", "counter"] } };
  let run = createRun(p, ["miso", "luna", "pip"], 1, {
    relics: relics.length > 0,
  });
  for (const name of relics)
    run = pickRelic({ ...run, status: "relic", offer: [name] }, name);
  run = wearing(run, "miso", item);
  run.order = ["miso", "luna", "pip", ...run.enemies.map((e) => e.id)];
  run.turn = 0;
  currentUnit(run)!.energy = 6;
  return run;
};
const cat = (run: Run, id: string) => run.party.find((u) => u.id === id)!;

describe("Stone den", () => {
  it("leaves Shield wall alone", () => {
    const miso = wallRun(["Stone den"]).party.find((u) => u.id === "miso")!;
    expect(miso.abilities.find((a) => a.id === "wall")!.power).toBe(4);
  });
});

describe("Miso: Shield wall and Counter stance", () => {
  it("are bought skills of Miso's pool", () => {
    const p = { ...initialProgress(), fishbones: 500 };
    expect(buySkill(p, "wall").boughtSkills).toEqual(["wall"]);
    expect(buySkill(p, "counter").boughtSkills).toEqual(["counter"]);
  });
  it("Shield wall gives every living ally a 4 shield for 2 AP, once per turn", () => {
    let run = wallRun();
    cat(run, "pip").hp = 0;
    run = act(run, "wall", "miso");
    expect(currentUnit(run)!.energy).toBe(4);
    expect(run.party.map((u) => u.guard)).toEqual([4, 4, 0]);
    expect(act(run, "wall", "miso")).toBe(run);
  });
  it("Shield wall never lowers a stronger shield", () => {
    const run = wallRun();
    Object.assign(cat(run, "luna"), { guard: 8, guardTurns: 3 });
    expect(cat(act(run, "wall", "miso"), "luna").guard).toBe(8);
  });
  it("Counter stance returns 4 damage to each attacker until Miso's next turn", () => {
    let run = act(wallRun(), "counter", "miso");
    expect(currentUnit(run)!.energy).toBe(5);
    for (const e of run.enemies) {
      e.hp = e.maxHp = 100;
      e.plan = { kind: "attack", targetId: "miso" };
    }
    run = endTurn(endTurn(endTurn(run)));
    expect(run.enemies.map((e) => 100 - e.hp)).toEqual(
      run.enemies.map(() => 4),
    );
    // Initiative order may put other cats first in the next round.
    while (currentUnit(run)?.id !== "miso") run = endTurn(run);
    expect(cat(run, "miso").reflect).toBe(0);
  });
  it("Shield stance still works, with the Lantern, without Nine lives", () => {
    const run = wallRun(["Shield stance"], "Pocket lantern");
    const after = act(run, "strike", "e0");
    expect(cat(after, "miso").guard).toBe(3);
    expect(cat(after, "miso").guardTurns).toBe(4);
  });
});
