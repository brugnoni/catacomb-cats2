import { describe, expect, it } from "vitest";
import { expeditionById } from "./expeditions";
import {
  chooseEventOption,
  chooseNode,
  continueEvent,
  createRun,
  EVENTS,
  initialProgress,
  pickRelic,
  type Run,
} from "./game";

const PARTY = ["miso", "luna", "pip"];
const VAULT = expeditionById("vault").events;
const unlocked = {
  ...initialProgress(),
  expeditionWins: { catacombs: 3, warrens: 5 },
};
const SEEDS = Array.from({ length: 300 }, (_, i) => i + 1);

/** The first Event stop of a seeded Run, or undefined when Step 1 has none. */
const stop = (expedition: string, seed: number): Run | undefined => {
  let run = createRun(unlocked, PARTY, 1, {
    expedition,
    map: true,
    boons: true,
    relics: true,
    lootSeed: seed,
  });
  if (run.status === "relic") run = pickRelic(run, run.offer[0]!);
  const index = run.map[0]!.nodes.findIndex(
    (n) => n.kind === "stop" && n.stop === "event",
  );
  return index < 0 ? undefined : chooseNode(run, index);
};

/** Takes choice `key` of Event `id` on a seeded Vault Run, with roll seed `roll`. */
const take = (id: string, key: string, roll = 1) => {
  const run = structuredClone(
    SEEDS.map((s) => stop("vault", s)).find(Boolean)!,
  );
  run.scene = { id };
  run.eventRng = roll;
  run.party.forEach((c) => (c.hp = Math.ceil(c.maxHp / 2)));
  const at = EVENTS[id]!.choices.findIndex((c) => c.id === key);
  return { before: run, after: chooseEventOption(run, at) };
};
/** The first roll seed that wins, and the first that loses. */
const both = (id: string, key: string) =>
  [true, false].map((won) => {
    for (const s of SEEDS) {
      const r = take(id, key, s);
      if (r.after.scene!.result!.roll!.won === won) return r;
    }
    throw new Error("roll never fell that way");
  });
const kinds = (r: Run) => r.scene!.result!.applied.map((o) => o.kind);
const foes = (r: Run) => continueEvent(r).enemies.map((e) => e.name);

describe("Vault Events", () => {
  it("each Expedition draws only its own Events", () => {
    const others = [
      ...expeditionById("catacombs").events,
      ...expeditionById("warrens").events,
    ];
    expect(VAULT).toHaveLength(4);
    expect(VAULT.filter((id) => others.includes(id))).toEqual([]);
    const drawn = new Set(
      SEEDS.flatMap((s) => stop("vault", s)?.scene!.id ?? []),
    );
    expect([...drawn].sort()).toEqual([...VAULT].sort());
  });

  it("ossuary: hum heals, bat wins a Relic or starts a fight, bowing pays gold", () => {
    const hum = take("ossuary", "hum");
    expect(hum.after.party[0]!.hp).toBeGreaterThan(hum.before.party[0]!.hp);
    const [won, lost] = both("ossuary", "bat");
    expect(continueEvent(won!.after).status).toBe("relic");
    expect(foes(lost!.after)).toEqual(["Bone squire", "Bone sentry"]);
    const bow = take("ossuary", "bow");
    expect(bow.after.gold).toBe(bow.before.gold + 20);
  });

  it("coffin: peeking pays or curses, napping heals, prying costs HP for a Relic", () => {
    const [won, lost] = both("coffin", "peek");
    expect(won!.after.gold).toBe(won!.before.gold + 30);
    expect(lost!.after.curses).toEqual(["Hollow chill"]);
    const nap = take("coffin", "nap");
    expect(nap.after.party[0]!.hp).toBeGreaterThan(nap.before.party[0]!.hp);
    const pry = take("coffin", "pry");
    expect(pry.after.party[0]!.hp).toBeLessThan(pry.before.party[0]!.hp);
    expect(continueEvent(pry.after).status).toBe("relic");
  });

  it("lantern: warming heals, carrying grants a Boon or curses, snuffing offers a Boon", () => {
    const warm = take("lantern", "warm");
    expect(warm.after.party[0]!.hp).toBeGreaterThan(warm.before.party[0]!.hp);
    const [lit, cold] = both("lantern", "carry");
    expect(lit!.after.boons).toHaveLength(1);
    expect(cold!.after.curses).toEqual(["Restless paws"]);
    const snuff = take("lantern", "snuff").after;
    expect(kinds(snuff)).toEqual(["harm", "boon"]);
    expect(continueEvent(snuff).status).toBe("boon");
  });

  it("crown: wearing wins a Relic or wakes sentries, polishing pays, the pillow grants a Boon", () => {
    const [won, lost] = both("crown", "wear");
    expect(continueEvent(won!.after).status).toBe("relic");
    expect(foes(lost!.after)).toEqual(["Bone sentry", "Bone sentry"]);
    const polish = take("crown", "polish");
    expect(polish.after.gold).toBe(polish.before.gold + 25);
    expect(take("crown", "pillow").after.boons).toHaveLength(1);
  });
});
