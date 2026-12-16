import { beforeEach, describe, expect, it } from "vitest";
import { initialProgress, type Progress } from "./game";
import { LANG_KEY, TUTORIAL_SEEN_KEY } from "./i18n";
import {
  BACKUP_KEY,
  exportSave,
  importSave,
  loadRunLog,
  recordRun,
  storeRunLog,
  RUNS_KEY,
  PARTY_KEY,
  SAVE_KEY,
  loadParty,
  loadProgress,
} from "./storage";

const memory = new Map<string, string>();
beforeEach(() => {
  memory.clear();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => void memory.set(key, value),
    },
  });
});

describe("storage keys", () => {
  // The original game shares localhost:5173 and brugnoni.github.io with this one.
  it("never collide with the original game's", () => {
    for (const key of [
      SAVE_KEY,
      BACKUP_KEY,
      RUNS_KEY,
      PARTY_KEY,
      LANG_KEY,
      TUTORIAL_SEEN_KEY,
    ])
      expect(key).toMatch(/^catacomb-cats2\./);
  });
});

describe("remembered party", () => {
  it("defaults to the first three cats", () => {
    expect(loadParty()).toEqual(["miso", "luna", "pip"]);
  });
  it("restores a valid choice, even a partial one", () => {
    memory.set(PARTY_KEY, '["clover","ember","miso"]');
    expect(loadParty()).toEqual(["clover", "ember", "miso"]);
    memory.set(PARTY_KEY, '["pip"]');
    expect(loadParty()).toEqual(["pip"]);
  });
  it("ignores anything invalid", () => {
    for (const bad of [
      "not json",
      '["x","miso","pip"]',
      '["miso","miso","pip"]',
      '["miso","luna","pip","ember"]',
      '{"a":1}',
      "42",
    ]) {
      memory.set(PARTY_KEY, bad);
      expect(loadParty(), bad).toEqual(["miso", "luna", "pip"]);
    }
  });
});

describe("saved progress", () => {
  it("starts fresh when nothing or garbage is stored", () => {
    expect(loadProgress()).toEqual(initialProgress());
    memory.set(SAVE_KEY, "{broken");
    expect(loadProgress()).toEqual(initialProgress());
  });
  it("loads a valid save", () => {
    memory.set(
      SAVE_KEY,
      JSON.stringify({
        ...initialProgress(),
        fishbones: 77,
        expeditionWins: { catacombs: 2 },
      }),
    );
    expect(loadProgress()).toMatchObject({
      fishbones: 77,
      expeditionWins: { catacombs: 2 },
    });
  });
});

describe("backup of a save about to be reset", () => {
  it("keeps the latest unreadable save unchanged", () => {
    for (const bad of ["{broken", '{"version":2,"gold":-5}']) {
      memory.set(SAVE_KEY, bad);
      expect(loadProgress()).toEqual(initialProgress());
      expect(memory.get(BACKUP_KEY)).toBe(bad);
    }
  });
  it("backs up nothing for a valid save or an empty store", () => {
    loadProgress();
    memory.set(SAVE_KEY, JSON.stringify(initialProgress()));
    loadProgress();
    expect(memory.has(BACKUP_KEY)).toBe(false);
  });
});

describe("save file", () => {
  it("carries the loot seeds", () => {
    const progress = { ...initialProgress(), lootSeeds: { catacombs: 7 } };
    expect(importSave(exportSave(progress))?.progress.lootSeeds).toEqual({
      catacombs: 7,
    });
  });
  it("leaves the run record alone when the file's record is not a list", () => {
    for (const runs of ["x", null, 3, {}])
      expect(
        importSave(JSON.stringify({ ...initialProgress(), runs }))?.runs,
      ).toBeNull();
  });
  it("round-trips progress and rejects anything invalid", () => {
    const progress = { ...initialProgress(), fishbones: 99 };
    expect(importSave(exportSave(progress))?.progress).toMatchObject({
      fishbones: 99,
    });
    expect(importSave("nonsense")).toBeNull();
    expect(importSave('{"version":2}')).toBeNull();
  });
});

describe("run record", () => {
  const run = {
    id: "a",
    expedition: "catacombs",
    party: ["miso", "luna", "pip"].map((id) => ({
      id,
      abilities: [{ id: "strike" }, { id: "x1" }, { id: "x2" }],
    })),
    room: 2,
    status: "defeat",
    difficulty: "hard" as const,
    route: ["elite", "treasure", "treasure"],
    rounds: [4, 5, 3],
  };
  const record = {
    id: "a",
    expedition: "catacombs",
    party: ["miso", "luna", "pip"],
    room: 2,
    won: false,
    skills: { miso: ["x1", "x2"], luna: ["x1", "x2"], pip: ["x1", "x2"] },
    difficulty: "hard",
    route: ["elite", "treasure", "treasure"],
    rounds: [4, 5, 3],
    fell: false,
  };
  // What a record kept before the new fields looked like.
  const old = {
    id: "o",
    expedition: "catacombs",
    party: ["miso"],
    room: 1,
    won: true,
  };
  it("still reads records from before the Run map, which kept `paths`", () => {
    const legacy = { ...old, paths: [true, false], rounds: [3, 4] };
    expect(
      importSave(JSON.stringify({ ...initialProgress(), runs: [legacy] }))!
        .runs,
    ).toEqual([legacy]);
  });
  it("records each finished Run once, apart from the progress", () => {
    recordRun({ ...run, status: "playing" });
    recordRun(run);
    recordRun(run);
    expect(loadRunLog()).toEqual([record]);
    expect(memory.has(SAVE_KEY)).toBe(false);
  });
  it("ignores broken data without touching the progress", () => {
    memory.set(RUNS_KEY, "{broken");
    expect(loadRunLog()).toEqual([]);
    memory.set(RUNS_KEY, JSON.stringify([record, { id: 5 }, null]));
    expect(loadRunLog()).toEqual([record]);
  });
  it("keeps records from before the new fields and drops malformed new ones", () => {
    memory.set(
      RUNS_KEY,
      JSON.stringify([
        old,
        record,
        { ...record, id: "b", difficulty: "easy" },
        { ...record, id: "c", rounds: ["x"] },
        { ...record, id: "d", route: [1] },
        { ...record, id: "e", skills: { miso: [3] } },
      ]),
    );
    expect(loadRunLog()).toEqual([old, record]);
  });
  it("round-trips a record with the whole route, Events and Campfires", () => {
    const full = {
      ...record,
      id: "r",
      route: ["elite", "event", "campfire"],
      camps: ["rest"],
      events: ["saucer:0"],
    };
    const file = JSON.stringify({ ...initialProgress(), runs: [old, full] });
    const loaded = importSave(file)!;
    expect(loaded.runs).toEqual([old, full]);
    storeRunLog(loaded.runs!);
    expect(importSave(exportSave(initialProgress()))!.runs).toEqual([
      old,
      full,
    ]);
  });
  it("migrates a version 2 save to version 4", () => {
    const rest: Partial<Progress> = initialProgress();
    delete rest.unlockedGear;
    const v2 = JSON.stringify({
      ...rest,
      version: 2,
      gold: 7,
      equipment: {},
      inventory: ["Snack bag"],
    });
    expect(importSave(v2)?.progress).toMatchObject({
      version: 8,
      fishbones: 7,
      unlockedGear: ["Snack bag"],
    });
    expect(initialProgress().version).toBe(8);
    expect(
      importSave(JSON.stringify({ ...initialProgress(), version: 9 })),
    ).toBeNull();
  });
  it("migrates a version 7 save to 8 with no Achievements seen", () => {
    const v7: Partial<Progress> = initialProgress();
    delete v7.achievements;
    const p = importSave(JSON.stringify({ ...v7, version: 7 }))?.progress;
    expect(p?.version).toBe(8);
    expect(p?.achievements).toEqual([]);
    const kept = importSave(
      JSON.stringify({
        ...initialProgress(),
        achievements: ["a", "a", 3, "b"],
      }),
    )?.progress;
    expect(kept?.achievements).toEqual(["a", "b"]);
  });
  it("migrates version 4 gold to Fishbones one for one", () => {
    const rest: Partial<Progress> = initialProgress();
    delete rest.fishbones;
    const v4 = JSON.stringify({ ...rest, version: 4, gold: 321 });
    const p = importSave(v4)?.progress;
    expect(p?.version).toBe(8);
    expect(p?.fishbones).toBe(321);
    expect(p).not.toHaveProperty("gold");
    // A version 5 save reads back as it is, and a version 4 one without gold is refused.
    expect(
      importSave(JSON.stringify({ ...initialProgress(), fishbones: 9 }))
        ?.progress.fishbones,
    ).toBe(9);
    expect(importSave(JSON.stringify({ ...rest, version: 4 }))).toBeNull();
  });
  it("reads run records written before Fishbones", () => {
    const old = { ...record } as Record<string, unknown>;
    delete old.difficulty;
    expect(
      importSave(JSON.stringify({ ...initialProgress(), runs: [old] }))?.runs,
    ).toEqual([old]);
  });
  it("travels with the save file", () => {
    recordRun(run);
    const file = exportSave(initialProgress());
    expect(importSave(file)?.runs).toEqual([record]);
    // A file from before the record existed leaves the record alone.
    expect(importSave(JSON.stringify(initialProgress()))?.runs).toBeNull();
  });
});
