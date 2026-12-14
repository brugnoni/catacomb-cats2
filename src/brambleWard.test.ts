import { describe, expect, it } from "vitest";
import {
  act,
  createRun,
  endTurn,
  initialProgress,
  type Run,
  currentUnit,
} from "./game";

/** Mei carries Bramble ward; the order has no enemies so only party turns pass. */
function setup(): Run {
  const r = createRun(
    {
      ...initialProgress(),
      boughtSkills: ["bramble"],
      skills: { clover: ["heal", "bramble"] },
    },
    ["clover", "pip", "miso"],
  );
  r.order = ["clover", "pip", "miso"];
  r.turn = 0;
  currentUnit(r)!.energy = 6;
  r.party.find((u) => u.id === "miso")!.hp = 10;
  // Harmless foes, so only the ward changes Miso's HP across rounds.
  for (const e of r.enemies) for (const a of e.abilities) a.power = 0;
  return r;
}
const miso = (r: Run) => r.party.find((u) => u.id === "miso")!;
/** Ends turns until it is `id`'s turn again. */
function untilTurnOf(r: Run, id: string): Run {
  do r = endTurn(r);
  while (r.order[r.turn] !== id);
  return r;
}

describe("Bramble ward", () => {
  it("costs 2 AP and can be cast once per turn", () => {
    const r = act(setup(), "bramble", "miso");
    expect(currentUnit(r)!.energy).toBe(4);
    expect(act(r, "bramble", "pip")).toBe(r);
  });
  it("heals 4 on each of the next 2 turns of the ally, then stops", () => {
    let r = act(setup(), "bramble", "miso");
    expect(miso(r).hp).toBe(10);
    r = untilTurnOf(r, "miso");
    expect(miso(r).hp).toBe(14);
    r = untilTurnOf(r, "miso");
    expect(miso(r).hp).toBe(18);
    r = untilTurnOf(r, "miso");
    expect(miso(r).hp).toBe(18);
  });
  it("counts only the turns of the warded ally", () => {
    let r = act(setup(), "bramble", "miso");
    r = endTurn(r); // Pursian's turn
    expect(miso(r).hp).toBe(10);
    r = endTurn(r); // Miso's first turn: one recovery, one turn left
    expect(miso(r).hp).toBe(14);
    expect(miso(r).wardTurns).toBe(1);
  });
  it("returns 3 damage to an attacker while it lasts", () => {
    let r = act(setup(), "bramble", "miso");
    r.order = ["clover", "e0", "pip", "miso"];
    r.enemies[0]!.plan = { kind: "attack", targetId: "miso" };
    r.enemies[0]!.armor = 0;
    r.enemies[0]!.abilities[0]!.power = 6;
    const before = r.enemies[0]!.hp;
    r = endTurn(r);
    expect(r.enemies[0]!.hp).toBe(before - 3);
  });
  it("a curse lowers the recovery and healing lifts it", () => {
    let r = act(setup(), "bramble", "miso");
    miso(r).curse = 3;
    miso(r).curseTurns = 2;
    r = untilTurnOf(r, "miso");
    expect(miso(r).hp).toBe(11);
    expect(miso(r).curse).toBe(0);
  });
  it("can ward a full HP ally and never heals past maximum", () => {
    let r = setup();
    miso(r).hp = miso(r).maxHp - 1;
    r = untilTurnOf(act(r, "bramble", "miso"), "miso");
    expect(miso(r).hp).toBe(miso(r).maxHp);
  });
  it("keeps its reflection when Counter stance is cast on the same cat", () => {
    const run = createRun(
      {
        ...initialProgress(),
        boughtSkills: ["bramble", "counter"],
        skills: { clover: ["heal", "bramble"], miso: ["guard", "counter"] },
      },
      ["clover", "pip", "miso"],
    );
    run.order = ["clover", "pip", "miso"];
    run.turn = 0;
    currentUnit(run)!.energy = 6;
    for (const e of run.enemies) for (const a of e.abilities) a.power = 0;
    let r = act(run, "bramble", "miso");
    r = endTurn(endTurn(r)); // Miso's first turn: one ward turn left
    r = act(r, "counter", "miso");
    r.order = ["miso", "e0"];
    r.turn = 0;
    r.enemies[0]!.plan = { kind: "attack", targetId: "miso" };
    r.enemies[0]!.armor = 0;
    r.enemies[0]!.abilities[0]!.power = 6;
    const before = r.enemies[0]!.hp;
    r = endTurn(r);
    expect(r.enemies[0]!.hp).toBe(before - 7); // 4 from Counter, 3 from the ward
  });
});
