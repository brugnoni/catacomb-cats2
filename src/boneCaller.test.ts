import { describe, expect, it } from "vitest";
import {
  act,
  createRun,
  endTurn,
  enemyIntent,
  initialProgress,
  nextRoom,
  type Run,
} from "./game";
import { EXPEDITIONS } from "./expeditions";

/** Room 1 with a Bone caller beside a rat; the cats are sturdy so nobody dies by accident. */
function callerRoom(): Run {
  const r = createRun(initialProgress(), ["miso", "pip", "clover"], 3);
  r.enemies = r.enemies.slice(0, 2);
  r.enemies[0]!.name = "Bone caller";
  r.enemies[1]!.name = "Crypt rat";
  for (const e of r.enemies) e.hp = e.maxHp = 40;
  for (const c of r.party) c.hp = c.maxHp = 500;
  return r;
}
/** Ends turns until the next round starts. */
function nextRound(run: Run): Run {
  const round = run.round;
  let r = run;
  for (let i = 0; i < 20 && r.round === round && r.status === "combat"; i++)
    r = endTurn(r);
  return r;
}

describe("Bone caller", () => {
  it("appears in a Room of The Catacombs", () => {
    const names = EXPEDITIONS[0]!.rooms.flat().map(([name]) => name);
    expect(names).toContain("Bone caller");
  });

  it("announces the raise a round ahead, naming the fallen ally", () => {
    let r = callerRoom();
    r.enemies[1]!.hp = 0;
    r = nextRound(r);
    const intent = enemyIntent(r, r.enemies[0]!);
    expect(intent).toMatchObject({ kind: "raise", allyId: "e1" });
    expect(intent!.label).toBe("Raise a fallen ally");
    expect(r.enemies[1]!.hp).toBe(0);
  });

  it("raises the fallen enemy with few HP when it acts", () => {
    let r = callerRoom();
    r.enemies[1]!.hp = 0;
    r = nextRound(nextRound(r));
    const rat = r.enemies[1]!;
    expect(rat.hp).toBeGreaterThan(0);
    expect(rat.hp).toBeLessThan(rat.maxHp);
    expect(r.log.join("\n")).toMatch(/Bone caller raises Crypt rat/);
  });

  it("brings no burn or mark back from the fallen", () => {
    let r = callerRoom();
    const rat = r.enemies[1]!;
    Object.assign(rat, { hp: 0, burn: 6, burnTurns: 1, marked: true });
    rat.mark = "miso";
    r = nextRound(nextRound(r));
    const raised = r.enemies[1]!;
    expect(raised.hp).toBeGreaterThan(0);
    expect(raised.burnTurns).toBe(0);
    expect(raised.marked).toBeUndefined();
    expect(raised.mark).toBeUndefined();
  });

  it("raises once per Room, then attacks", () => {
    let r = callerRoom();
    r.enemies[1]!.hp = 0;
    r = nextRound(nextRound(r));
    r.enemies[1]!.hp = 0;
    r = nextRound(r);
    expect(enemyIntent(r, r.enemies[0]!)!.kind).toBe("attack");
    r = nextRound(r);
    expect(r.enemies[1]!.hp).toBe(0);
  });

  it("never raises a boss", () => {
    const r = callerRoom();
    r.enemies[1]!.name = "The Hollow King";
    r.enemies[1]!.hp = 0;
    const next = nextRound(r);
    expect(enemyIntent(next, next.enemies[0]!)!.kind).toBe("attack");
  });

  it("does not raise anyone when nobody has fallen", () => {
    const r = nextRound(callerRoom());
    expect(enemyIntent(r, r.enemies[0]!)!.kind).toBe("attack");
  });

  it("can raise again in the next Room", () => {
    let r = callerRoom();
    r.enemies[1]!.hp = 0;
    r = nextRound(nextRound(r));
    r.enemies.forEach((e) => (e.hp = 0));
    r.status = "reward";
    r = nextRoom(r);
    expect(r.roomUses["e0:raise"] ?? 0).toBe(0);
  });

  it("ends the Room when the last enemy falls, even with a raise announced", () => {
    let r = callerRoom();
    r.enemies[1]!.hp = 0;
    r = nextRound(r);
    expect(enemyIntent(r, r.enemies[0]!)!.kind).toBe("raise");
    r.enemies[0]!.hp = 1;
    r = act(r, "strike", "e0");
    expect(r.enemies.every((e) => e.hp <= 0)).toBe(true);
    expect(r.status).toBe("reward");
  });
});
