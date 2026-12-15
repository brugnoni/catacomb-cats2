import { describe, it, expect } from "vitest";
import {
  act,
  chooseEventOption,
  chooseNode,
  claimRewards,
  createRun,
  currentUnit,
  EVENTS,
  initialProgress,
  nextRoom,
  continueEvent,
  type Progress,
  type Run,
} from "./game";
import { applyOutcomes } from "./engine/events";
import { roomGold } from "./expeditions";

const party = ["pip", "miso", "clover"];
const open: Progress = { ...initialProgress(), unlockedDifficulty: 2 };

/** Leaves one enemy at 1 HP and lets Pursian finish it, ending the Room. */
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
/** A Run on the plain three-Room ladder (no map) at the given Difficulty. */
const ladder = (difficulty: "normal" | "hard" | "nightmare") =>
  createRun(open, party, 1, { difficulty });

describe("Run gold", () => {
  it("a Run starts with no gold", () => {
    expect(ladder("normal").gold).toBe(0);
  });

  it("Room 1 pays 25, Room 2 35 and the boss nothing", () => {
    let run = clearRoom(ladder("normal"));
    expect(run.gold).toBe(25);
    run = clearRoom(nextRoom(run));
    expect(run.gold).toBe(60);
    run = clearRoom(nextRoom(run));
    expect(run.status).toBe("victory");
    expect(run.gold).toBe(60);
  });

  it("Difficulty multiplies it, rounded down", () => {
    expect([
      roomGold(0, false, "normal"),
      roomGold(1, false, "normal"),
    ]).toEqual([25, 35]);
    expect([roomGold(0, false, "hard"), roomGold(1, false, "hard")]).toEqual([
      31, 43,
    ]);
    expect([
      roomGold(0, false, "nightmare"),
      roomGold(1, false, "nightmare"),
    ]).toEqual([37, 52]);
    expect(clearRoom(ladder("hard")).gold).toBe(31);
    expect(clearRoom(ladder("nightmare")).gold).toBe(37);
  });

  it("a won Elite adds 15 before the Difficulty", () => {
    expect(roomGold(0, true, "normal")).toBe(40);
    expect(roomGold(0, true, "hard")).toBe(50);
    expect(roomGold(0, true, "nightmare")).toBe(60);
    const run = createRun(open, party, 1, { map: true });
    const elite = run.map[0]!.nodes.findIndex((n) => n.kind === "elite");
    const next = chooseNode(run, elite);
    expect(next.node?.kind).toBe("elite");
    expect(clearRoom(next).gold).toBe(40);
  });

  it("Event gold gives and takes, never below zero", () => {
    const run = ladder("normal");
    applyOutcomes(run, [{ kind: "gold", amount: 20 }], () => undefined);
    expect(run.gold).toBe(20);
    applyOutcomes(run, [{ kind: "gold", amount: -25 }], () => undefined);
    expect(run.gold).toBe(0);
  });

  it("some Events have gold outcomes as data", () => {
    const amounts = Object.values(EVENTS).flatMap((e) =>
      e.choices.flatMap((c) =>
        [...(c.fixed ?? []), ...(c.roll?.win ?? []), ...(c.roll?.lose ?? [])]
          .filter((o) => o.kind === "gold")
          .map((o) => Math.abs((o as { amount: number }).amount)),
      ),
    );
    expect(amounts.length).toBeGreaterThanOrEqual(3);
    for (const a of amounts) {
      expect(a).toBeGreaterThanOrEqual(15);
      expect(a).toBeLessThanOrEqual(30);
    }
  });

  it("an Event choice moves the Run's gold", () => {
    let run = createRun(open, party, 1, { map: true });
    run = { ...run, status: "event", scene: { id: "sunbeam" } } as Run;
    const shade = EVENTS.sunbeam!.choices.findIndex((c) => c.id === "shade");
    run = continueEvent(chooseEventOption(run, shade));
    expect(run.gold).toBe(20);
  });

  it("gold is lost on defeat and victory: the save gains none", () => {
    const before = open;
    let run = clearRoom(ladder("normal"));
    expect(run.gold).toBe(25);
    run = { ...run, status: "defeat" } as Run;
    const after = claimRewards(before, run);
    expect(Object.keys(after)).toEqual(Object.keys(before));
    expect(JSON.stringify(after)).not.toContain("gold");
  });
});
