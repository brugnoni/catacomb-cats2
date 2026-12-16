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
const WARRENS = expeditionById("warrens").events;
const unlocked = { ...initialProgress(), expeditionWins: { catacombs: 3 } };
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

/** Takes choice `key` of Event `id` on a seeded Warrens Run, with roll seed `roll`. */
const take = (id: string, key: string, roll = 1) => {
  const run = structuredClone(
    SEEDS.map((s) => stop("warrens", s)).find(Boolean)!,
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

describe("Warrens Events", () => {
  it("each Expedition draws only its own Events", () => {
    const catacombs = expeditionById("catacombs").events;
    expect(WARRENS).toHaveLength(4);
    expect(WARRENS.filter((id) => catacombs.includes(id))).toEqual([]);
    for (const [expedition, own] of [
      ["warrens", WARRENS],
      ["catacombs", catacombs],
    ] as const) {
      const drawn = new Set(
        SEEDS.flatMap((s) => stop(expedition, s)?.scene!.id ?? []),
      );
      expect([...drawn].sort()).toEqual([...own].sort());
    }
  });

  it("toadstools: taste heals or harms, dance offers a Boon, skirt pays gold", () => {
    const [won, lost] = both("toadstools", "taste");
    expect(won!.after.party[0]!.hp).toBeGreaterThan(won!.before.party[0]!.hp);
    expect(lost!.after.party[0]!.hp).toBeLessThan(lost!.before.party[0]!.hp);
    const dance = take("toadstools", "dance").after;
    expect(kinds(dance)).toEqual(["harm", "boon"]);
    expect(continueEvent(dance).status).toBe("boon");
    const skirt = take("toadstools", "skirt");
    expect(skirt.after.gold).toBe(skirt.before.gold + 15);
  });

  it("pond: drink heals, fish wins a Relic or starts a fight, gaze grants a Boon", () => {
    const drink = take("pond", "drink");
    expect(drink.after.party[0]!.hp).toBeGreaterThan(drink.before.party[0]!.hp);
    const [won, lost] = both("pond", "fish");
    expect(continueEvent(won!.after).status).toBe("relic");
    expect(foes(lost!.after)).toEqual(["Moss slime", "Spore imp"]);
    expect(take("pond", "gaze").after.boons).toHaveLength(1);
  });

  it("roost: sneak wins a Relic or wakes bats, lullaby grants or curses, tiptoe heals", () => {
    const [won, lost] = both("roost", "sneak");
    expect(continueEvent(won!.after).status).toBe("relic");
    expect(foes(lost!.after)).toEqual(["Cave bat", "Cave bat"]);
    const [sung, woke] = both("roost", "lullaby");
    expect(sung!.after.boons).toHaveLength(1);
    expect(woke!.after.curses).toEqual(["Restless paws"]);
    expect(kinds(take("roost", "tiptoe").after)).toEqual(["heal"]);
  });

  it("snail: share heals, ride pays or curses, the shell costs HP for a Relic", () => {
    expect(kinds(take("snail", "share").after)).toEqual(["heal"]);
    const [won, lost] = both("snail", "ride");
    expect(won!.after.gold).toBe(won!.before.gold + 30);
    expect(lost!.after.curses).toEqual(["Hollow chill"]);
    const shell = take("snail", "shell");
    expect(shell.after.party[0]!.hp).toBeLessThan(shell.before.party[0]!.hp);
    expect(continueEvent(shell.after).status).toBe("relic");
  });
});
