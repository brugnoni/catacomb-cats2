import { afterEach, describe, expect, it } from "vitest";
import { createRun, endTurn, initialProgress, type Run } from "./game";
import { ENEMY_TRAITS } from "./engine/data";

const NAME = "Test ghoul";
afterEach(() => {
  delete ENEMY_TRAITS[NAME];
});

function nextRound(run: Run): Run {
  const round = run.round;
  let r = run;
  for (let i = 0; i < 20 && r.round === round && r.status === "combat"; i++)
    r = endTurn(r);
  return r;
}

describe("enemies defined as data", () => {
  it("plays a new enemy defined only in ENEMY_TRAITS through a Room", () => {
    ENEMY_TRAITS[NAME] = {
      cycle: { 0: "raise", 1: "raise", 2: "raise" },
      raiseHp: 5,
      raiseLimit: 2,
    };
    let r = createRun(initialProgress(), ["miso", "pip", "clover"], 3);
    r.enemies = r.enemies.slice(0, 2);
    r.enemies[0]!.name = NAME;
    r.enemies[1]!.name = "Crypt rat";
    for (const e of r.enemies) e.hp = e.maxHp = 40;
    for (const c of r.party) c.hp = c.maxHp = 500;
    r.enemies[1]!.hp = 0;
    r = nextRound(r);
    r = nextRound(r);
    expect(r.enemies[1]!.hp).toBe(5);
    expect(r.log.some((l) => l.includes(`${NAME} raises`))).toBe(true);
  });

  it("does not raise a boss", () => {
    ENEMY_TRAITS[NAME] = { cycle: { 0: "raise", 1: "raise", 2: "raise" } };
    ENEMY_TRAITS["Test boss"] = { boss: true };
    let r = createRun(initialProgress(), ["miso", "pip", "clover"], 3);
    r.enemies = r.enemies.slice(0, 2);
    r.enemies[0]!.name = NAME;
    r.enemies[1]!.name = "Test boss";
    for (const e of r.enemies) e.hp = e.maxHp = 40;
    for (const c of r.party) c.hp = c.maxHp = 500;
    r.enemies[1]!.hp = 0;
    r = nextRound(nextRound(r));
    delete ENEMY_TRAITS["Test boss"];
    expect(r.enemies[1]!.hp).toBe(0);
  });
});
