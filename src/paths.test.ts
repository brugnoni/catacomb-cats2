import { describe, expect, it } from "vitest";
import {
  act,
  choosePath,
  createRun,
  currentUnit,
  initialProgress,
  nextRoom,
  runPayout,
  type Run,
} from "./game";

const PARTY = ["miso", "luna", "pip"];
const start = (lootSeed: number, seed = 1) =>
  createRun(initialProgress(), PARTY, seed, { paths: true, lootSeed });
/** The first loot seed whose first path offers `reward`. */
const seedFor = (reward: "gold" | "heal") => {
  for (let s = 1; ; s++) if (start(s).pathReward === reward) return s;
};
/** The last enemy falls to a cat's attack, which settles the Room. */
const clear = (run: Run): Run => {
  const r = structuredClone(run);
  r.enemies.forEach((e, i) => (e.hp = i ? 0 : 1));
  r.order = [...r.party.map((c) => c.id), ...r.enemies.map((e) => e.id)];
  r.turn = 0;
  r.round = 1;
  currentUnit(r)!.energy = 6;
  return act(r, currentUnit(r)!.abilities[0]!.id, "e0");
};

describe("choosing a path", () => {
  it("opens the Run on the path choice with a drawn reward", () => {
    const run = start(5);
    expect(run.status).toBe("path");
    expect(["gold", "heal"]).toContain(run.pathReward);
  });

  it("normal keeps the usual enemies, dangerous swaps in a Grave charger", () => {
    const normal = choosePath(start(5), false);
    const danger = choosePath(start(5), true);
    expect(normal.status).toBe("combat");
    expect(normal.enemies.map((e) => e.name)).toEqual([
      "Crypt rat",
      "Moss slime",
    ]);
    expect(danger.enemies.map((e) => e.name)).toEqual([
      "Crypt rat",
      "Grave charger",
    ]);
  });

  it("repeats rewards for the same loot seed whatever the combat seed", () => {
    for (let loot = 1; loot <= 20; loot++)
      expect(start(loot, 99).pathReward).toBe(start(loot, 7).pathReward);
  });

  it("asks again before Room 2, never before the boss", () => {
    let run = choosePath(start(5), false);
    run.enemies.forEach((e) => (e.hp = 0));
    run.status = "reward";
    run = nextRoom(run);
    expect(run.status).toBe("path");
    run = choosePath(run, true);
    expect(run.enemies.map((e) => e.name)).toContain("Bone caller");
    run.status = "reward";
    run = nextRoom(run);
    expect(run.room).toBe(2);
    expect(run.status).toBe("combat");
  });

  it("ignores a choice when no path is pending", () => {
    const run = choosePath(start(5), false);
    expect(choosePath(run, true)).toBe(run);
  });
});

describe("path rewards", () => {
  const room1 = (reward: "gold" | "heal", dangerous: boolean) => {
    const run = choosePath(start(seedFor(reward)), dangerous);
    run.party.forEach((c) => (c.hp = 5));
    return run;
  };

  it("normal gives only the Room gold and the usual recovery", () => {
    const r = clear(room1("gold", false));
    expect(r.gold).toBe(40);
    expect(r.party[0]!.hp).toBeLessThan(r.party[0]!.maxHp);
  });

  it("dangerous gold adds 30 once the Room is cleared", () => {
    expect(clear(room1("gold", true)).gold).toBe(70);
  });

  it("dangerous full heal restores the living and raises the fallen at 25%", () => {
    const run = room1("heal", true);
    run.party[2]!.hp = 0;
    const r = clear(run);
    expect(r.gold).toBe(40);
    expect(r.party[0]!.hp).toBe(r.party[0]!.maxHp);
    expect(r.party[1]!.hp).toBe(r.party[1]!.maxHp);
    expect(r.party[2]!.hp).toBe(Math.ceil(r.party[2]!.maxHp * 0.25));
  });

  it("the +30 is lost on defeat", () => {
    const r = clear(room1("gold", true));
    r.room = 1;
    r.status = "defeat";
    expect(runPayout(r)).toBe(10);
  });
});
