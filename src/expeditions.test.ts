import { describe, it, expect } from "vitest";
import {
  act,
  claimRewards,
  createRun,
  initialProgress,
  nextRoom,
  parseProgress,
  type Progress,
  type Run,
  currentUnit,
} from "./game";
import { ENEMY_TRAITS } from "./engine/data";
import {
  EXPEDITIONS,
  expeditionById,
  expeditionUnlocked,
  ROOM_GOLD,
  ROOM_REWARD,
  roomGold,
  roomReward,
  roomTier,
  type Expedition,
} from "./expeditions";

const party = ["pip", "miso", "clover"];

describe("expedition choice", () => {
  it("defaults to the first Expedition", () => {
    const run = createRun(initialProgress(), party);
    expect(run.expedition).toBe(EXPEDITIONS[0]!.id);
    expect(run.enemies.map((e) => e.name)).toEqual(["Crypt rat", "Moss slime"]);
  });

  it("keeps the Expedition through every room", () => {
    const run = createRun(initialProgress(), party, 1, {
      expedition: EXPEDITIONS[0]!.id,
    });
    const next = nextRoom({ ...run, status: "reward" } as Run);
    expect(next.expedition).toBe(EXPEDITIONS[0]!.id);
    expect(next.enemies.map((e) => e.name)).toContain("Bone sentry");
  });

  it("rejects an unknown Expedition like an invalid party", () => {
    expect(() =>
      createRun(initialProgress(), party, 1, { expedition: "nowhere" }),
    ).toThrow("Choose a real expedition.");
  });
});

describe("victories per Expedition", () => {
  it("a win is counted for the Expedition it was played in", () => {
    const run = {
      ...createRun(initialProgress(), party),
      status: "victory",
    } as Run;
    const after = claimRewards(initialProgress(), run);
    expect(after.expeditionWins).toEqual({ [EXPEDITIONS[0]!.id]: 1 });
    expect(claimRewards(after, run)).toBe(after);
  });

  it("ignores Expedition ids from a newer build instead of resetting", () => {
    const newer = {
      ...initialProgress(),
      fishbones: 77,
      expeditionWins: { catacombs: 2, future: 9 },
    };
    const loaded = parseProgress(JSON.stringify(newer));
    expect(loaded.fishbones).toBe(77);
    expect(loaded.expeditionWins).toEqual({ catacombs: 2 });
  });

  it("rejects a save with a bad victory count", () => {
    const bad = { ...initialProgress(), expeditionWins: { catacombs: -1 } };
    expect(parseProgress(JSON.stringify(bad))).toEqual(initialProgress());
  });
});

describe("unlock rule", () => {
  const second: Expedition = {
    ...EXPEDITIONS[0]!,
    id: "second",
    unlock: { from: "catacombs", wins: 3 },
  };
  const wonFirst = (n: number) => ({
    ...initialProgress(),
    expeditionWins: { catacombs: n },
  });

  it("opens exactly at the required victories", () => {
    expect(expeditionUnlocked(wonFirst(2), second)).toBe(false);
    expect(expeditionUnlocked(wonFirst(3), second)).toBe(true);
  });

  it("the first Expedition is always open", () => {
    expect(expeditionUnlocked(initialProgress(), EXPEDITIONS[0]!)).toBe(true);
  });
});

describe("base enemies", () => {
  const owned: Progress = {
    ...initialProgress(),
    fishbones: 100000,
    expeditionWins: { catacombs: 30 },
  };
  const rooms = (progress: Progress) => {
    let run = createRun(progress, party);
    return [0, 1, 2].map((room) => {
      if (room) run = nextRoom({ ...run, status: "reward" } as Run);
      return run.enemies.map((e) => [
        e.name,
        e.maxHp,
        e.initiative,
        e.abilities[0]!.power,
        e.armor,
      ]);
    });
  };

  it("are the same whatever the player owns", () => {
    expect(rooms(owned)).toEqual(rooms(initialProgress()));
  });
});

describe("later Expeditions", () => {
  const won = (catacombs: number, warrens = 0) => ({
    ...initialProgress(),
    expeditionWins: { catacombs, warrens },
  });

  it("stay locked until the previous one is won enough times", () => {
    expect(() =>
      createRun(won(2), party, 1, { expedition: "warrens" }),
    ).toThrow("That expedition is still locked.");
    expect(() =>
      createRun(won(3, 4), party, 1, { expedition: "vault" }),
    ).toThrow("That expedition is still locked.");
    expect(
      createRun(won(3), party, 1, { expedition: "warrens" }).expedition,
    ).toBe("warrens");
    expect(
      createRun(won(3, 5), party, 1, { expedition: "vault" }).expedition,
    ).toBe("vault");
  });

  it("Bone Vault has Hard, Nightmare and Elite teams", () => {
    const vault = (difficulty: "hard" | "nightmare") =>
      createRun({ ...won(3, 5), unlockedDifficulty: 2 }, party, 1, {
        expedition: "vault",
        difficulty,
      }).enemies.map((e) => e.name);
    expect(vault("nightmare")).toHaveLength(3);
    expect(vault("hard")).toHaveLength(3);
    expect(Object.keys(expeditionById("vault").nightmare!)).toEqual(["1", "2"]);
    expect(Object.keys(expeditionById("vault").elite!)).toEqual(["0", "1"]);
  });

  it("have their own enemies", () => {
    const names = (id: string, room: number) => {
      let run = createRun(won(3, 5), party, 1, { expedition: id });
      for (let i = 0; i < room; i++)
        run = nextRoom({ ...run, status: "reward" } as Run);
      return run.enemies.map((e) => e.name);
    };
    expect(names("warrens", 2)[0]).toBe("Royal wisp");
    expect(names("vault", 2)[0]).toBe("Bone sentry");
    expect(names("vault", 0)).not.toEqual(names("warrens", 0));
  });

  it("pay more for every room", () => {
    const loot = (id: string) => {
      const run = createRun(won(3, 5), party, 1, { expedition: id });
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
    };
    expect(loot("catacombs").fishbones).toBe(roomReward(0).fishbones);
    expect(loot("warrens").fishbones).toBe(roomReward(0, "warrens").fishbones);
    expect(loot("vault").fishbones).toBe(roomReward(0, "vault").fishbones);
    expect(roomReward(0, "vault").fishbones).toBe(80);
  });
});

describe("enemy traits", () => {
  it("every trait names an enemy that exists, so a rename cannot silently drop a behaviour", () => {
    const names = new Set(
      EXPEDITIONS.flatMap((e) => e.rooms.flat().map(([name]) => name)),
    );
    names.add("Bone sentry");
    for (const name of Object.keys(ENEMY_TRAITS)) expect(names).toContain(name);
  });
});

describe("The Final Hall (M7, #165)", () => {
  const hall = (vault: number) => ({
    ...initialProgress(),
    expeditionWins: { catacombs: 3, warrens: 5, vault },
  });

  it("stays locked until Bone Vault is won five times", () => {
    expect(() => createRun(hall(4), party, 1, { expedition: "hall" })).toThrow(
      "That expedition is still locked.",
    );
    expect(
      createRun(hall(5), party, 1, { expedition: "hall" }).expedition,
    ).toBe("hall");
  });

  it("has a warm-up Room and a boss Room, and the boss Room pays the last tier", () => {
    expect(expeditionById("hall").rooms).toHaveLength(2);
    expect(roomTier(0, "hall")).toBe(0);
    expect(roomTier(1, "hall")).toBe(2);
    expect(roomTier(1, "vault")).toBe(1);
    expect(roomReward(1, "hall").fishbones).toBe(
      Math.round(
        ROOM_REWARD.fishbones[2] * expeditionById("hall").rewardMultiplier,
      ),
    );
    expect(roomGold(1, false, "normal", "hall")).toBe(0);
    expect(roomGold(1, false, "normal", "vault")).toBe(ROOM_GOLD[1]);
  });

  it("maps one step before the boss: an Elite or a Treasure", () => {
    const run = createRun(hall(5), party, 1, {
      expedition: "hall",
      map: true,
    });
    expect(run.map).toHaveLength(1);
    const kinds = run.map[0]!.nodes.map((n) =>
      n.kind === "elite" ? "elite" : n.stop,
    );
    expect(kinds.sort()).toEqual(["elite", "treasure"]);
  });

  it("is won by clearing both Rooms", () => {
    let run = createRun(hall(5), party, 1, { expedition: "hall" });
    run = nextRoom({ ...run, status: "reward" } as Run);
    expect(run.room).toBe(1);
    expect(run.enemies.map((e) => e.name)).toContain("Dr. Soggybottom");
  });
});
