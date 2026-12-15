import { describe, expect, it } from "vitest";
import {
  act,
  chooseNode as chooseNodeRaw,
  createRun,
  currentUnit,
  generateMap,
  initialProgress,
  nextRoom as nextRoomRaw,
  rest,
  leaveVendor,
  pickBoon,
  pickRelic,
  type Run,
} from "./game";
import { nodeChoice, playRun } from "./sim";

/** Rests at a Campfire and leaves a Vendor so the tests that follow fights see the Room's combat. */
const camp = (run: Run): Run =>
  run.status === "campfire"
    ? rest(run)
    : run.status === "vendor"
      ? leaveVendor(run)
      : run;
const chooseNode = (run: Run, index: number) => camp(chooseNodeRaw(run, index));
const nextRoom = (run: Run) => camp(nextRoomRaw(run));

const PARTY = ["miso", "luna", "pip"];
const start = (lootSeed: number, options = {}) =>
  createRun(initialProgress(), PARTY, 1, { map: true, lootSeed, ...options });
const elite = (run: Run) =>
  run.map[run.room]!.nodes.findIndex((n) => n.kind === "elite");
const stop = (run: Run) => 1 - elite(run);
/** The last enemy falls to an attack, which settles the Room. */
const clear = (run: Run): Run => {
  const r = structuredClone(run);
  r.enemies.forEach((e, i) => (e.hp = i ? 0 : 1));
  r.enemies[0]!.armor = r.enemies[0]!.guard = 0;
  r.order = [...r.party.map((c) => c.id), ...r.enemies.map((e) => e.id)];
  r.turn = 0;
  r.round = 1;
  currentUnit(r)!.energy = 6;
  return act(r, "strike", "e0");
};

describe("map generation", () => {
  it("gives the same map for the same seed", () => {
    for (let seed = 1; seed <= 20; seed++)
      expect(generateMap("catacombs", seed)).toEqual(
        generateMap("catacombs", seed),
      );
    expect(start(5).map).toEqual(start(5, { lootSeed: 5 }).map);
  });
  it("offers an Elite and a stop at each step before the boss", () => {
    for (let seed = 1; seed <= 50; seed++) {
      const map = generateMap("catacombs", seed);
      expect(map).toHaveLength(2);
      for (const step of map)
        expect(step.nodes.map((n) => n.kind).sort()).toEqual(["elite", "stop"]);
    }
  });
  it("mixes the order of the nodes across seeds", () => {
    const firsts = new Set(
      Array.from(
        { length: 40 },
        (_, s) => generateMap("catacombs", s + 1)[0]!.nodes[0].kind,
      ),
    );
    expect(firsts.size).toBe(2);
  });
  it("is the same whatever the combat seed, and is empty without the option", () => {
    const a = createRun(initialProgress(), PARTY, 1, {
      map: true,
      lootSeed: 9,
    });
    const b = createRun(initialProgress(), PARTY, 99, {
      map: true,
      lootSeed: 9,
    });
    expect(a.map).toEqual(b.map);
    expect(createRun(initialProgress(), PARTY, 1).map).toEqual([]);
  });
});

describe("choosing a node", () => {
  it("opens the Run on the map, with no Path choice left", () => {
    const run = start(3);
    expect(run.status).toBe("map");
    expect(act(run, "strike", "e0")).toBe(run);
  });
  it("an Elite swaps in the Grave charger; a stop keeps the usual enemies", () => {
    const run = start(3);
    expect(chooseNode(run, elite(run)).enemies.map((e) => e.name)).toEqual([
      "Crypt rat",
      "Grave charger",
    ]);
    const normal = chooseNode(run, stop(run));
    expect(normal.status).toBe("combat");
    expect(normal.enemies.map((e) => e.name)).toEqual([
      "Crypt rat",
      "Moss slime",
    ]);
  });
  it("returns the very same object for invalid choices", () => {
    const run = start(3);
    for (const index of [-1, 2, 0.5, NaN])
      expect(chooseNode(run, index)).toBe(run);
    const chosen = chooseNode(run, 0);
    expect(chooseNode(chosen, 1)).toBe(chosen);
  });
  it("asks again before Room 2, never before the boss", () => {
    let run = nextRoom(clear(chooseNode(start(3), 0)));
    expect(run.status).toBe("map");
    expect(run.room).toBe(1);
    run = nextRoom(clear(chooseNode(run, 0)));
    expect(run.status).toBe("combat");
    expect(run.room).toBe(2);
    expect(run.enemies.map((e) => e.name)).toContain("The Hollow King");
  });
  it("keeps the node taken of each Room in the Run record", () => {
    let run = clear(chooseNode(start(3), elite(start(3))));
    expect(run.route).toEqual(["elite"]);
    run = nextRoom(run);
    run = clear(chooseNode(run, stop(run)));
    expect(run.route).toEqual([
      "elite",
      expect.stringMatching(/^(treasure|campfire|vendor)$/),
    ]);
  });
  it("never re-rolls: the same loot seed gives the same map after a new Run", () => {
    expect(start(7, { relics: true }).map).toEqual(start(7).map);
  });
});

describe("Relic offers on the map", () => {
  /** A loot seed whose first stop is a Treasure. */
  const TREASURE_SEED = Array.from({ length: 50 }, (_, i) => i + 1).find((s) =>
    generateMap("catacombs", s ^ 0x6a09e667)[0]!.nodes.some(
      (n) => n.kind === "stop" && n.stop === "treasure",
    ),
  )!;
  const withRelics = (seed: number) => start(seed, { relics: true });
  it("keeps the starting pick, then shows the map", () => {
    const run = withRelics(TREASURE_SEED);
    expect(run.status).toBe("relic");
    const picked = pickRelic(run, run.offer[0]!);
    expect(picked.status).toBe("map");
    expect(picked.relics).toHaveLength(1);
  });
  it("a Treasure offers 3 Relics before its fight", () => {
    const run = pickRelic(
      withRelics(TREASURE_SEED),
      withRelics(TREASURE_SEED).offer[0]!,
    );
    const treasure = chooseNode(run, stop(run));
    expect(treasure.status).toBe("relic");
    expect(treasure.offer).toHaveLength(3);
    for (const held of treasure.relics)
      expect(treasure.offer).not.toContain(held);
    const picked = pickRelic(treasure, treasure.offer[0]!);
    expect(picked.status).toBe("combat");
    expect(picked.relics).toHaveLength(2);
  });
  it("an Elite gives its Boon first and then 3 Relics", () => {
    let run = pickRelic(
      withRelics(TREASURE_SEED),
      withRelics(TREASURE_SEED).offer[0]!,
    );
    run = { ...chooseNode(run, elite(run)) };
    expect(run.status).toBe("combat");
    run = clear({ ...run, useBoons: true });
    expect(run.status).toBe("boon");
    run = pickBoon(run, run.boonOffer[0]!);
    expect(run.status).toBe("relic");
    expect(run.offer).toHaveLength(3);
    run = pickRelic(run, run.offer[0]!);
    expect(run.status).toBe("reward");
    expect(run.relics).toHaveLength(2);
  });
  it("an Elite without Boons goes straight to the Relic offer", () => {
    const run = start(TREASURE_SEED, { relics: true, boons: false });
    let next = pickRelic(run, run.offer[0]!);
    next = clear(chooseNode(next, elite(next)));
    expect(next.status).toBe("relic");
    expect(pickRelic(next, "nonsense")).toBe(next);
  });
  it("a normal fight after a stop gives no Relic", () => {
    let run = start(TREASURE_SEED, { relics: true, boons: false });
    run = pickRelic(run, run.offer[0]!);
    run = pickRelic(
      chooseNode(run, stop(run)),
      chooseNode(run, stop(run)).offer[0]!,
    );
    expect(clear(run).status).toBe("reward");
  });
});

describe("bots route by HP", () => {
  const at = (share: number) => {
    const run = start(3);
    run.party.forEach((u) => (u.hp = Math.round(u.maxHp * share)));
    return run;
  };
  it("casual takes an Elite only above 80% HP", () => {
    const run = at(0.9);
    expect(nodeChoice(run, "casual")).toBe(elite(run));
    expect(nodeChoice(at(0.7), "casual")).toBe(stop(run));
  });
  it("tryhard takes an Elite from 60% HP", () => {
    const run = at(0.65);
    expect(nodeChoice(run, "tryhard")).toBe(elite(run));
    expect(nodeChoice(at(0.5), "tryhard")).toBe(stop(run));
  });
  it("both bots finish whole Runs on the map", () => {
    for (const bot of ["casual", "tryhard"] as const) {
      const result = playRun(initialProgress(), PARTY, 2, bot);
      expect(result.rounds.length).toBeGreaterThan(0);
    }
  });
});
