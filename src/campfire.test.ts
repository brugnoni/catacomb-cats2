import { describe, expect, it } from "vitest";
import {
  chooseNode,
  createRun,
  generateMap,
  initialProgress,
  nextRoom,
  pickBoon,
  rest,
  study,
  type Run,
} from "./game";
import { ROOM_HEAL } from "./progression";
import { act, currentUnit } from "./game";
import { playRun } from "./sim";

const PARTY = ["miso", "luna", "pip"];
/** A loot seed whose first stop is a Campfire. */
const SEED = Array.from({ length: 80 }, (_, i) => i + 1).find((s) =>
  generateMap("catacombs", s ^ 0x6a09e667)[0]!.nodes.some(
    (n) => n.kind === "stop" && n.stop === "campfire",
  ),
)!;
const campfire = (options = {}): Run => {
  const run = createRun(initialProgress(), PARTY, 1, {
    map: true,
    boons: true,
    lootSeed: SEED,
    ...options,
  });
  return chooseNode(
    run,
    run.map[0]!.nodes.findIndex((n) => n.kind === "stop"),
  );
};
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

describe("Campfire stop", () => {
  it("opens before the fight, with the Companions' HP on the Run", () => {
    const run = campfire();
    expect(run.status).toBe("campfire");
    expect(run.party.every((c) => c.hp > 0)).toBe(true);
  });
  it("Rest heals living Companions by 40% and raises fallen ones at 50%, rounded up", () => {
    const run = campfire();
    const [miso, luna, pip] = run.party;
    miso!.hp = 1;
    luna!.hp = 0;
    pip!.hp = pip!.maxHp - 1;
    const rested = rest(run);
    expect(rested.status).toBe("combat");
    expect(rested.party[0]!.hp).toBe(1 + Math.ceil(miso!.maxHp * 0.4));
    expect(rested.party[1]!.hp).toBe(Math.ceil(luna!.maxHp * 0.5));
    expect(rested.party[2]!.hp).toBe(pip!.maxHp);
    expect(rested.camps).toEqual(["rest"]);
  });
  it("Study offers 3 Boons, and picking one starts the fight", () => {
    const run = study(campfire());
    expect(run.status).toBe("boon");
    expect(run.boonOffer).toHaveLength(3);
    const picked = pickBoon(run, run.boonOffer[0]!);
    expect(picked.status).toBe("combat");
    expect(picked.boons).toHaveLength(1);
    expect(picked.camps).toEqual(["study"]);
  });
  it("Study is refused without Boons, and nothing works outside a Campfire", () => {
    const noBoons = campfire({ boons: false });
    expect(study(noBoons)).toBe(noBoons);
    const fighting = rest(noBoons);
    expect(rest(fighting)).toBe(fighting);
    expect(study(fighting)).toBe(fighting);
  });
  it("the Study offer is the same after a new Run with the same seed", () => {
    expect(study(campfire()).boonOffer).toEqual(study(campfire()).boonOffer);
  });
});

describe("The Campfire before the boss", () => {
  it("is fixed: Room 2 leads to it, and Rest then starts the boss", () => {
    let run = campfire();
    run = clear(rest(run));
    run = pickBoon(run, run.boonOffer[0]!);
    run = nextRoom(run);
    run = clear(
      chooseNode(
        run,
        run.map[1]!.nodes.findIndex((n) => n.kind === "elite"),
      ),
    );
    expect(run.status).toBe("boon");
    run = pickBoon(run, run.boonOffer[0]!);
    run = nextRoom(run);
    expect(run.status).toBe("campfire");
    expect(run.room).toBe(2);
    run = rest(run);
    expect(run.status).toBe("combat");
    expect(run.enemies.map((e) => e.name)).toContain("The Hollow King");
  });
});

describe("Recovery after a fight", () => {
  it("heals 15% of max HP (at least the floor) and raises fallen cats at 25%", () => {
    const run = rest(campfire());
    run.party[0]!.hp = 1;
    run.party[1]!.hp = 0;
    const done = clear(run);
    const [miso, luna] = done.party;
    expect(miso!.hp).toBe(
      1 + Math.max(ROOM_HEAL.flat, Math.ceil((miso!.maxHp * 15) / 100)),
    );
    expect(luna!.hp).toBe(Math.ceil(luna!.maxHp * 0.25));
  });
});

describe("Bots at the Campfire", () => {
  it("finish whole Runs with the Campfire on the map", () => {
    for (const bot of ["casual", "tryhard"] as const)
      for (let seed = 1; seed <= 6; seed++) {
        const result = playRun(initialProgress(), PARTY, seed, bot);
        expect(result.rounds.length).toBeGreaterThan(0);
      }
  });
});
