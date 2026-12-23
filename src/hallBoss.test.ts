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

const PARTY = ["miso", "luna", "pip"];
const open = {
  ...initialProgress(),
  expeditionWins: { catacombs: 3, warrens: 5, vault: 5 },
  unlockedDifficulty: 2,
};
const boss = (r: Run) => r.enemies.find((e) => e.name === "Dr. Soggybottom")!;
const ducks = (r: Run) => r.enemies.filter((e) => e.name === "Rubber duck");

/** The Hall's boss Room with cats that sit through the fight. */
function bossRoom(difficulty: "normal" | "hard" | "nightmare" = "normal") {
  let r = createRun(open, PARTY, 1, { expedition: "hall", difficulty });
  r.status = "reward";
  r = nextRoom(r);
  for (const u of r.party) u.hp = u.maxHp = 9999;
  return r;
}
const rounds = (r: Run, n: number) => {
  const end = r.round + n;
  while (r.round < end) r = endTurn(r);
  return r;
};
/** The boss plan as each of the next rounds starts. */
function plans(r: Run, n: number) {
  const out: string[] = [];
  const end = r.round + n;
  while (r.round < end) {
    r = endTurn(r);
    const label = enemyIntent(r, boss(r))?.label;
    if (label) out.push(label);
  }
  return out;
}

describe("Dr. Soggybottom, the Vacuum Vet", () => {
  it("keeps its first-phase pattern above half HP", () => {
    const r = bossRoom();
    expect(boss(r).phase2).toBeFalsy();
    const labels = plans(r, 6);
    expect(labels).not.toContain("Cold shower");
    expect(labels).not.toContain("Call a Rubber duck");
  });

  it("calls a Rubber duck once, when phase two starts", () => {
    let r = bossRoom();
    boss(r).hp = Math.floor(boss(r).maxHp / 2);
    r = rounds(r, 1);
    expect(boss(r).phase2).toBe(true);
    expect(enemyIntent(r, boss(r))!.label).toBe("Call a Rubber duck");
    r = rounds(r, 8);
    expect(ducks(r)).toHaveLength(1);
    expect(r.log.filter((l) => l.includes("calls a Rubber duck"))).toHaveLength(
      1,
    );
  });

  it("curses, warns, then lands the Cold shower on the team", () => {
    let r = bossRoom();
    boss(r).hp = Math.floor(boss(r).maxHp / 2);
    r = rounds(r, 2);
    // The duck is called first; after that the curse and the blow alternate.
    const labels = plans(r, 4);
    expect(labels).toContain("Cold shower");
    const at = labels.indexOf("Cold shower");
    expect(labels[at - 1]).toBe("Curse");
  });

  it("reassembles a fallen Rubber duck once, in phase two", () => {
    let r = bossRoom();
    boss(r).hp = Math.floor(boss(r).maxHp / 2);
    r = rounds(r, 2);
    ducks(r)[0]!.hp = 0;
    r = rounds(r, 3);
    expect(r.log.filter((l) => l.includes("reassembles"))).toHaveLength(1);
    expect(ducks(r)[0]!.hp).toBeGreaterThan(0);
    ducks(r)[0]!.hp = 0;
    r = rounds(r, 6);
    expect(r.log.filter((l) => l.includes("reassembles"))).toHaveLength(1);
  });

  it("starts phase two at three quarters of its HP on Nightmare", () => {
    const r = bossRoom("nightmare");
    boss(r).hp = Math.floor(boss(r).maxHp * 0.75);
    expect(boss(rounds(r, 1)).phase2).toBe(true);
    const n = bossRoom("normal");
    boss(n).hp = Math.floor(boss(n).maxHp * 0.75);
    expect(boss(rounds(n, 1)).phase2).toBeFalsy();
  });

  it("ends the Run with the boss's own defeat line", () => {
    const r = bossRoom();
    for (const e of r.enemies) e.hp = e === boss(r) ? 1 : 0;
    currentUnit(r)!.energy = 3;
    const won = act(r, "strike", boss(r).id);
    expect(won.status).toBe("victory");
    expect(won.log).toContain("Dr. Soggybottom is defeated!");
  });
});
