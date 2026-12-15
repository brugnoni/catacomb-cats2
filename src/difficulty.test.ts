import { describe, it, expect } from "vitest";
import {
  act,
  chooseNode as chooseNodeRaw,
  claimRewards,
  createRun,
  endTurn,
  enemyIntent,
  initialProgress,
  nextRoom as nextRoomRaw,
  rest,
  EVENTS,
  chooseEventOption,
  continueEvent,
  parseProgress,
  runPayout,
  type Progress,
  type Run,
  currentUnit,
} from "./game";
import { applyOutcomes } from "./engine/events";

/** Rests at a Campfire and walks past an Event so the tests that follow fights see the Room's combat. */
const camp = (run: Run): Run => {
  if (run.status === "event") {
    const walk = EVENTS[run.scene!.id]!.choices.findIndex(
      (c) => !c.roll && !c.fixed!.some((o) => o.kind !== "heal"),
    );
    return continueEvent(chooseEventOption(run, walk));
  }
  return run.status === "campfire" ? rest(run) : run;
};
const chooseNode = (run: Run, index: number) => camp(chooseNodeRaw(run, index));
const nextRoom = (run: Run) => camp(nextRoomRaw(run));

type Level = "normal" | "hard" | "nightmare";
const party = ["pip", "miso", "clover"];
const unlocked = (n: 0 | 1 | 2): Progress => ({
  ...initialProgress(),
  unlockedDifficulty: n,
});

/** Leaves one enemy with 1 HP and lets Pursian finish it, ending the Room. */
function clearRoom(run: Run): Run {
  run.enemies.forEach((e) => (e.hp = 0));
  run.enemies[0]!.hp = 1;
  run.enemies[0]!.armor = run.enemies[0]!.guard = 0;
  run.order = [
    "pip",
    ...run.party.filter((u) => u.id !== "pip").map((u) => u.id),
    ...run.enemies.map((u) => u.id),
  ];
  run.turn = 0;
  currentUnit(run)!.energy = 6;
  return act(run, "strike", "e0");
}
const names = (run: Run) => run.enemies.map((e) => e.name);
/** The index of the Elite (or of the stop) in the open step of the map. */
const nodeOf = (run: Run, elite: boolean) =>
  run.map[run.room]!.nodes.findIndex((n) => (n.kind === "elite") === elite);
/** A Run standing in Room `index` (from 0) through an Elite or a stop, before any Relic. */
function room(difficulty: Level, index: number, elite = false): Run {
  let run = createRun(unlocked(2), party, 1, { difficulty, map: true });
  for (let i = 0; i < index + 1; i++) {
    if (run.status === "map")
      run = chooseNode(run, nodeOf(run, i === index && elite));
    if (i < index) run = nextRoom(clearRoom(run));
  }
  return run;
}

describe("choosing a difficulty", () => {
  it("a new save has only Normal open, and a locked one cannot start", () => {
    expect(initialProgress().unlockedDifficulty).toBe(0);
    expect(() =>
      createRun(unlocked(0), party, 1, { difficulty: "hard" }),
    ).toThrow("That difficulty is still locked.");
    expect(() =>
      createRun(unlocked(1), party, 1, { difficulty: "nightmare" }),
    ).toThrow("That difficulty is still locked.");
    expect(
      createRun(unlocked(1), party, 1, { difficulty: "hard" }).difficulty,
    ).toBe("hard");
    expect(createRun(unlocked(0), party).difficulty).toBe("normal");
  });

  it("winning a difficulty opens the next, and never lowers it", () => {
    const won = (d: Level, from: Progress) =>
      claimRewards(from, {
        ...createRun(unlocked(2), party, 1, { difficulty: d }),
        status: "victory",
      } as Run);
    expect(won("normal", unlocked(0)).unlockedDifficulty).toBe(1);
    expect(won("hard", unlocked(1)).unlockedDifficulty).toBe(2);
    expect(won("nightmare", unlocked(2)).unlockedDifficulty).toBe(2);
    expect(won("normal", unlocked(2)).unlockedDifficulty).toBe(2);
    const lost = claimRewards(unlocked(0), {
      ...createRun(unlocked(2), party, 1),
      status: "defeat",
    } as Run);
    expect(lost.unlockedDifficulty).toBe(0);
  });

  it("the unlock survives a reload; old saves default to Normal; junk is ignored", () => {
    expect(parseProgress(JSON.stringify(unlocked(2))).unlockedDifficulty).toBe(
      2,
    );
    const old: Partial<Progress> = unlocked(1);
    delete old.unlockedDifficulty;
    expect(parseProgress(JSON.stringify(old)).unlockedDifficulty).toBe(0);
    const bad = { ...unlocked(1), unlockedDifficulty: 7, fishbones: 9 };
    const read = parseProgress(JSON.stringify(bad));
    expect(read.unlockedDifficulty).toBe(0);
    expect(read.fishbones).toBe(9);
  });
});

describe("Fishbones by difficulty", () => {
  const roomGold = (d: Level) => {
    let run = createRun(unlocked(2), party, 1, { difficulty: d });
    const gains: number[] = [];
    for (let i = 0; i < 3; i++) {
      if (i) run = nextRoom(run);
      const before = run.fishbones;
      run = clearRoom(run);
      gains.push(run.fishbones - before);
    }
    return gains;
  };
  it("multiplies each Room's Fishbones and rounds down", () => {
    expect(roomGold("normal")).toEqual([40, 60, 80]);
    expect(roomGold("hard")).toEqual([50, 75, 100]);
    expect(roomGold("nightmare")).toEqual([60, 90, 120]);
  });

  it("a defeat pays 25% of the multiplied Fishbones of the cleared Rooms", () => {
    const lost = (d: Level, r: number) =>
      runPayout({
        ...createRun(unlocked(2), party, 1, { difficulty: d }),
        room: r,
        status: "defeat",
      } as Run);
    expect([0, 1, 2].map((r) => lost("normal", r))).toEqual([0, 10, 25]);
    expect([0, 1, 2].map((r) => lost("hard", r))).toEqual([0, 12, 31]);
    expect([0, 1, 2].map((r) => lost("nightmare", r))).toEqual([0, 15, 37]);
  });

  it("an Elite pays its Room plus 10 Fishbones, kept on defeat", () => {
    const fishbones = (elite: boolean) => {
      const run = room("hard", 0, elite);
      const before = run.fishbones;
      return clearRoom(run).fishbones - before;
    };
    expect(fishbones(true)).toBe(60);
    expect(fishbones(false)).toBe(50);
  });

  it("pays the Elite bonus on victory and keeps it on defeat, claimed once", () => {
    let run = room("normal", 0, true);
    run = nextRoom(clearRoom(run));
    expect(run.fishbones).toBe(50);
    const lostRun = { ...run, status: "defeat" } as Run;
    // Room 1 cleared: 25% of 40, plus the Elite's 10.
    expect(runPayout(lostRun)).toBe(20);
    const first = claimRewards(initialProgress(), lostRun);
    expect(first.fishbones).toBe(initialProgress().fishbones + 20);
    expect(claimRewards(first, lostRun)).toBe(first);
    const won = { ...run, status: "victory" } as Run;
    expect(runPayout(won)).toBe(50);
    expect(runPayout({ ...run, status: "map" } as Run)).toBe(0);
  });

  it("a Stop pays no Elite bonus and an Elite defeat is not paid for the lost Room", () => {
    const run = room("normal", 0, false);
    expect(clearRoom(run).keptFishbones).toBe(0);
    const lostElite = { ...room("normal", 0, true), status: "defeat" } as Run;
    expect(runPayout(lostElite)).toBe(0);
  });

  it("Event Fishbones are kept on defeat and never negative", () => {
    const run = createRun(initialProgress(), party, 1);
    applyOutcomes(run, [{ kind: "fishbones", amount: 15 }], () => undefined);
    expect(run.fishbones).toBe(15);
    expect(run.keptFishbones).toBe(15);
    applyOutcomes(run, [{ kind: "fishbones", amount: -5 }], () => undefined);
    expect(run.fishbones).toBe(15);
    expect(runPayout({ ...run, status: "defeat" } as Run)).toBe(15);
  });
});

describe("enemies by difficulty", () => {
  it("Normal keeps the base teams", () => {
    expect(names(room("normal", 0))).toEqual(["Crypt rat", "Moss slime"]);
    expect(names(room("normal", 1))).toHaveLength(3);
  });

  it("Hard combines compositions in Rooms 1 and 2, on either path", () => {
    expect(names(room("hard", 0))).toEqual(["Bone caller", "Moss slime"]);
    expect(names(room("hard", 0, true))).toEqual([
      "Bone caller",
      "Grave charger",
    ]);
    expect(names(room("hard", 1))).toEqual([
      "Bone sentry",
      "Bone caller",
      "Spore imp",
    ]);
    expect(names(room("hard", 1, true))).toEqual([
      "Bone sentry",
      "Bone caller",
      "Bone caller",
    ]);
    expect(names(room("hard", 2))).toEqual(names(room("normal", 2)));
  });

  it("Nightmare adds one enemy to Rooms 1 and 2, not the boss", () => {
    expect(room("nightmare", 0).enemies).toHaveLength(3);
    expect(room("nightmare", 1).enemies).toHaveLength(4);
    expect(room("nightmare", 2).enemies).toHaveLength(3);
    expect(room("hard", 0).enemies).toHaveLength(2);
  });

  it("the map shows the same Elite team the node then gives", () => {
    const run = createRun(unlocked(2), party, 1, {
      difficulty: "nightmare",
      map: true,
    });
    expect(run.status).toBe("map");
    expect(names(chooseNode(run, nodeOf(run, true)))).toEqual(
      names(room("nightmare", 0, true)),
    );
  });

  it("Hard support enemies plan their support in more rounds", () => {
    // Round 3 is the one a Moss slime stays idle in on Normal.
    const slimeIn = (d: Level, round: number) => {
      const run = room(d, 0);
      run.round = round - 1;
      run.turn = run.order.length - 1;
      const next = endTurn(run);
      expect(next.round).toBe(round);
      const slime = next.enemies.find((e) => e.name === "Moss slime")!;
      return enemyIntent(next, slime)?.kind;
    };
    expect(slimeIn("normal", 3)).toBe("attack");
    expect(slimeIn("hard", 3)).toBe("inspire");
    expect(slimeIn("hard", 2)).toBe("attack");
  });

  it("the boss changes phase at 50%, or at 75% on Nightmare", () => {
    const phased = (d: Level, hpShare: number) => {
      const run = room(d, 2);
      const king = run.enemies.find((e) => e.name === "The Hollow King")!;
      king.hp = Math.floor(king.maxHp * hpShare);
      run.turn = run.order.length - 1;
      const next = endTurn(run);
      return next.enemies.find((e) => e.name === "The Hollow King")!.phase2;
    };
    expect(phased("hard", 0.7)).toBeFalsy();
    expect(phased("nightmare", 0.7)).toBe(true);
    expect(phased("nightmare", 0.8)).toBeFalsy();
    expect(phased("hard", 0.5)).toBe(true);
  });
});

describe("the Run's own history", () => {
  it("keeps the node kind and rounds of every Room it left", () => {
    let run = room("normal", 0, true);
    run.round = 4;
    run = nextRoom(clearRoom(run));
    expect(run.route).toEqual(["elite"]);
    expect(run.rounds).toEqual([4]);
  });
});
