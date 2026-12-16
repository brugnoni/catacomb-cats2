import { describe, expect, it } from "vitest";
import {
  act,
  createRun,
  currentUnit,
  endTurn,
  enemyIntent,
  initialProgress,
  nextRoom,
  type Run,
} from "./game";
import { translateEngine } from "./engineText";

const PARTY = ["miso", "luna", "pip"];
const unlocked = { ...initialProgress(), expeditionWins: { catacombs: 3 } };
const wisp = (r: Run) => r.enemies.find((e) => e.name === "Royal wisp")!;
const slimes = (r: Run) => r.enemies.filter((e) => e.name === "Moss slime");

/** The boss Room, with cats tough enough to sit through the fight. */
function bossRoom(expedition: string) {
  let r = createRun(unlocked, PARTY, 1, { expedition });
  for (let room = 0; room < 2; room++) {
    r.status = "reward";
    r = nextRoom(r);
  }
  for (const u of r.party) u.hp = u.maxHp = 9999;
  return r;
}
const rounds = (r: Run, n: number) => {
  const end = r.round + n;
  while (r.round < end) r = endTurn(r);
  return r;
};

describe("Warrens Royal wisp summon", () => {
  it("calls nothing above half HP", () => {
    let r = bossRoom("warrens");
    wisp(r).hp = Math.floor(wisp(r).maxHp / 2) + 1;
    // The wisp heals only its allies, so it stays just above half.
    r = rounds(r, 4);
    expect(slimes(r)).toHaveLength(1);
  });

  it("declares the call at half HP and calls exactly one Moss slime", () => {
    let r = bossRoom("warrens");
    wisp(r).hp = Math.floor(wisp(r).maxHp / 2);
    r = rounds(r, 1);
    expect(enemyIntent(r, wisp(r))!.label).toBe("Call a Moss slime");
    r = rounds(r, 6);
    expect(slimes(r)).toHaveLength(2);
    const called = slimes(r)[1]!;
    expect(new Set(r.enemies.map((e) => e.id)).size).toBe(r.enemies.length);
    expect(r.order).toContain(called.id);
    const es = (text: string, params?: Record<string, unknown>) =>
      `ES ${text} ${JSON.stringify(params)}`;
    const line = "Royal wisp calls a Moss slime.";
    expect(r.log).toContain(line);
    expect(translateEngine(es, line)).toMatch(/^ES /);
  });

  it("is not won while the called slime stands", () => {
    let r = bossRoom("warrens");
    wisp(r).hp = 1;
    r = rounds(r, 3);
    expect(slimes(r)).toHaveLength(2);
    for (const e of r.enemies.slice(0, -1)) e.hp = 0;
    r = rounds(r, 1);
    expect(r.status).toBe("combat");
    const called = r.enemies.at(-1)!;
    called.hp = 1;
    const cat = currentUnit(r)!;
    cat.energy = 3;
    expect(act(r, "strike", called.id).status).toBe("victory");
  });

  it("leaves the Catacombs Royal wisp unchanged", () => {
    let r = bossRoom("catacombs");
    wisp(r).hp = 1;
    const count = r.enemies.length;
    r = rounds(r, 6);
    expect(r.enemies).toHaveLength(count);
    expect(r.log.some((l) => l.includes("calls"))).toBe(false);
  });
});
