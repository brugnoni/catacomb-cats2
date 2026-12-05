import { describe, expect, it } from "vitest";
import {
  act,
  createRun,
  endTurn,
  enemyIntent,
  initialProgress,
  type Run,
} from "./game";

/** A lone Grave charger (power 10) facing three sturdy cats, at the start of round 1. */
function start() {
  const run = createRun(initialProgress(), ["miso", "pip", "clover"], 3);
  const charger = run.enemies[0]!;
  charger.name = "Grave charger";
  charger.abilities[0]!.power = 10;
  charger.hp = charger.maxHp = 500;
  run.enemies = [charger];
  for (const cat of run.party) cat.hp = cat.maxHp = 500;
  run.order = [...run.party.map((c) => c.id), charger.id];
  run.turn = 0;
  charger.plan = { kind: "charge", targetId: run.party[0]!.id };
  return run;
}
const intent = (run: Run) => enemyIntent(run, run.enemies[0]!);
const nextRound = (run: Run) => {
  const { round } = run;
  while (run.round === round && run.status === "combat") run = endTurn(run);
  return run;
};
const hp = (run: Run, id: string) => run.party.find((c) => c.id === id)!.hp;

describe("Grave charger", () => {
  it("warns of a heavy blow and its target a full round before it lands", () => {
    let run = start();
    const marked = intent(run)!.targetId!;
    expect(intent(run)).toMatchObject({ kind: "charge", label: "Wind up" });
    run = nextRound(run);
    expect(run.party.every((c) => c.hp === c.maxHp)).toBe(true);
    expect(intent(run)).toMatchObject({ kind: "slam", targetId: marked });
    run = nextRound(run);
    expect(500 - hp(run, marked)).toBe(20);
  });

  it("is answered by a Guard shield on the target", () => {
    let run = nextRound(start());
    const marked = intent(run)!.targetId!;
    const cat = run.party.find((c) => c.id === marked)!;
    cat.guard = 20;
    cat.guardTurns = 3;
    run = nextRound(run);
    expect(hp(run, marked)).toBe(500);
  });

  it("is answered by defeating it before the blow", () => {
    let run = nextRound(start());
    run.enemies[0]!.hp = 1;
    run = act(run, "strike", "e0");
    expect(run.enemies[0]!.hp).toBe(0);
    expect(run.party.every((c) => c.hp === c.maxHp)).toBe(true);
  });
});
