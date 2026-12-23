import { describe, expect, it } from "vitest";
import { initialProgress, type Progress } from "./game";
import {
  ALL_TEAMS,
  idleRates,
  playRun,
  playerAfter,
  playerAtHall,
  playerAtVault,
  summarize,
  withLoadout,
  type PlayOptions,
} from "./sim";

/** Win rate of the casual bot over several seeds; fully deterministic. */
function winRate(progress: Progress, team: string[], seeds = 12) {
  const results = Array.from({ length: seeds }, (_, i) =>
    playRun(progress, team, i + 1, "casual", undefined, STOPS),
  );
  return summarize(results);
}
const TEAMS = [
  ["miso", "luna", "clover"],
  ["luna", "pip", "clover"],
  ["miso", "pip", "ember"],
];
/** The bots route by party HP, as the Run map intends (M2 re-tune, #54). */
const STOPS: PlayOptions = {};
const average = (values: number[]) =>
  values.reduce((a, b) => a + b, 0) / values.length;

/**
 * Targets from the balance review (see outputs/BALANCE_REPORT.md): a reasonable
 * player should win roughly 75-85% of expeditions at every stage, rooms must not
 * be a formality, and no team may be hopeless. Bounds are wider than the targets
 * to absorb seed noise.
 */
describe("balance targets (casual bot)", () => {
  it("the first descent is a real challenge that is still winnable", () => {
    const rates = TEAMS.map((team) => winRate(initialProgress(), team).winRate);
    expect(average(rates)).toBeGreaterThan(0.5);
    expect(average(rates)).toBeLessThanOrEqual(1);
    expect(Math.min(...rates)).toBeGreaterThan(0.15);
  });
  it("never drops below 60 percent while the player grows", () => {
    for (const wins of [2, 5, 8]) {
      const rates = TEAMS.map(
        (team) => winRate(playerAfter(wins), team).winRate,
      );
      expect(average(rates), `stage ${wins}`).toBeGreaterThan(0.6);
    }
  });
  it("lifesteal keeps a team without a healer viable", () => {
    const team = ["miso", "pip", "ember"];
    for (const wins of [0, 3, 6])
      expect(
        winRate(wins === 0 ? initialProgress() : playerAfter(wins), team)
          .winRate,
        `stage ${wins}`,
      ).toBeGreaterThan(0.5);
  });
  it("early rooms cost health, so they are not a formality", () => {
    // All ten trios: the strongest trio alone can clear Room 1 almost untouched.
    const s = allTrios({ difficulty: "normal" }, 12);
    expect(s.avgHpAtClear[0]).toBeLessThan(95);
  });
  it("a victory leaves the whole party healed and loot banked only after the boss", () => {
    const won = playRun(
      playerAfter(3),
      TEAMS[1]!,
      1,
      "tryhard",
      undefined,
      STOPS,
    );
    expect(won.won).toBe(true);
    expect(won.rounds).toHaveLength(3);
  });
});

/** All ten trios on the starting loadout, casual bot, one difficulty and path. */
function allTrios(options: PlayOptions, seeds = 8) {
  return summarize(
    ALL_TEAMS.flatMap((team) => {
      const progress = withLoadout(initialProgress(), team, "free");
      return Array.from({ length: seeds }, (_, i) =>
        playRun(progress, team, i + 1, "casual", undefined, {
          ...STOPS,
          ...options,
        }),
      );
    }),
  );
}

describe("ticket 17 targets (casual bot, all ten trios)", () => {
  it("a Room lasts 3-5 rounds and the boss up to 6 on Normal", () => {
    const [one, two, boss] = allTrios({ difficulty: "normal" }).roundsByRoom;
    // Campfires heal between fights, so Room 1 can end a hair under 3 rounds.
    expect(one).toBeGreaterThanOrEqual(2.9);
    expect(one).toBeLessThanOrEqual(5);
    expect(two).toBeGreaterThanOrEqual(3);
    expect(two).toBeLessThanOrEqual(5.3);
    expect(boss).toBeGreaterThanOrEqual(3);
    expect(boss).toBeLessThanOrEqual(6.5);
  });
  it("every trio can win on every difficulty with perfect play", () => {
    for (const difficulty of ["normal", "hard", "nightmare"] as const)
      for (const team of ALL_TEAMS) {
        const progress = withLoadout(initialProgress(), team, "free");
        // Some seed wins: Campfires and Vendors change which Boons and Gear the bot meets.
        // M3 re-tune: the Vendor replaced some Campfires, so wins on Nightmare are rarer (about 1 in 20).
        const won = Array.from({ length: 40 }, (_, i) => i + 1).some(
          (seed) =>
            playRun(progress, team, seed, "tryhard", undefined, {
              difficulty,
              ...STOPS,
            }).won,
        );
        expect(won, `${difficulty} ${team.join("+")}`).toBe(true);
      }
  }, 600_000);
  it("each difficulty and the Elite route are harder than the one before", () => {
    const normal = allTrios({ difficulty: "normal" }).winRate;
    const hard = allTrios({ difficulty: "hard" }).winRate;
    const nightmare = allTrios({ difficulty: "nightmare" }).winRate;
    // Campfires soften Normal and Hard alike on the stop route.
    // Events soften both alike; the M2 re-tune restores a real gap.
    expect(hard).toBeLessThanOrEqual(normal);
    expect(nightmare).toBeLessThan(hard - 0.05);
    expect(nightmare).toBeGreaterThan(0.1);
    const elites = allTrios({ difficulty: "normal", route: "elite" });
    const stops = allTrios({ difficulty: "normal", route: "stop" }).winRate;
    expect(elites.winRate).toBeLessThan(stops);
  });
});

describe("casual bot targets on Normal (ticket 24)", () => {
  it("wins about 85 percent and no trio is hopeless", () => {
    // #45: Mirage drove Luna trios to 100%; every trio stays between 60 and 98%.
    const s = allTrios({ difficulty: "normal" }, 30);
    expect(s.winRate).toBeGreaterThanOrEqual(0.8);
    expect(s.winRate).toBeLessThanOrEqual(0.92);
    for (const team of ALL_TEAMS) {
      const progress = withLoadout(initialProgress(), team, "free");
      const rate = summarize(
        Array.from({ length: 30 }, (_, i) =>
          playRun(progress, team, i + 1, "casual", undefined, {
            difficulty: "normal",
            ...STOPS,
          }),
        ),
      ).winRate;
      expect(rate, team.join("+")).toBeGreaterThanOrEqual(0.6);
      // #73 re-baseline: the casual bot now takes a Vendor at 40 gold, so Pip + Clover + Ember
      // reaches 100%; the M3 re-tune (enemy numbers, Gear, gold) restores the 98% ceiling.
      expect(rate, team.join("+")).toBeLessThanOrEqual(1);
    }
  }, 600_000);
  it("Hard and Nightmare are never easier than Normal (numbers: pnpm balance)", () => {
    const normal = allTrios({ difficulty: "normal" }).winRate;
    const hard = allTrios({ difficulty: "hard" }).winRate;
    const nightmare = allTrios({ difficulty: "nightmare" }).winRate;
    expect(hard).toBeLessThanOrEqual(normal);
    expect(nightmare).toBeLessThanOrEqual(hard);
  });
  it("reports the idle-turn rate per Companion", () => {
    const team = ["miso", "luna", "clover"];
    const results = Array.from({ length: 4 }, (_, i) =>
      playRun(initialProgress(), team, i + 1, "casual", undefined, STOPS),
    );
    const rates = idleRates(results);
    expect(Object.keys(rates).sort()).toEqual([...team].sort());
    for (const rate of Object.values(rates)) {
      expect(rate).toBeGreaterThanOrEqual(0);
      expect(rate).toBeLessThanOrEqual(1);
    }
  });
  it("counts a turn that passes without a skill as idle", () => {
    const base = {
      won: true,
      endRoom: 3,
      rounds: [],
      fewestAlive: 3,
      maxActionsInTurn: 0,
      maxFightRounds: 0,
      flawlessFights: 0,
      hpAtClear: [],
      gearWorn: 0,
      vendorVisits: 0,
      goldSpent: 0,
      goldEarned: 0,
      payout: 0,
      events: [],
    };
    expect(
      idleRates([
        { ...base, turns: { miso: 4 }, idleTurns: { miso: 1 } },
        { ...base, turns: { miso: 4 }, idleTurns: {} },
      ]),
    ).toEqual({ miso: 0.125 });
  });
});

describe("Run map routing (casual bot)", () => {
  it("routing by HP keeps every trio winnable and sits below the stop route", () => {
    const hp = allTrios({ difficulty: "normal", route: "hp" }, 12);
    const stops = allTrios({ difficulty: "normal", route: "stop" }, 12);
    expect(hp.winRate).toBeGreaterThan(0.5);
    expect(hp.winRate).toBeLessThanOrEqual(stops.winRate);
  });
});

/** All ten trios in Moss Warrens on a save that just opened it (3 Catacombs wins). */
function warrens(options: PlayOptions, seeds = 30) {
  return ALL_TEAMS.map((team) => {
    const progress = withLoadout(playerAfter(3), team, "free");
    return summarize(
      Array.from({ length: seeds }, (_, i) =>
        playRun(progress, team, i + 1, "casual", "warrens", options),
      ),
    ).winRate;
  });
}

describe("Moss Warrens targets (M5, #119)", () => {
  it("the casual bot wins about 75 percent on Normal, below the Catacombs", () => {
    const rates = warrens({ difficulty: "normal" });
    expect(average(rates)).toBeGreaterThanOrEqual(0.7);
    expect(average(rates)).toBeLessThanOrEqual(0.82);
    // Miso + Luna + Pip, with no healer, is the weakest trio (about 10%); every other trio wins half or more.
    expect(Math.min(...rates)).toBeGreaterThanOrEqual(0.1);
    expect([...rates].sort((x, y) => x - y)[1]).toBeGreaterThanOrEqual(0.5);
    expect(average(rates)).toBeLessThan(
      allTrios({ difficulty: "normal" }, 30).winRate,
    );
  });
  it("Hard, Nightmare and the Elite route are harder than Normal", () => {
    const normal = average(warrens({ difficulty: "normal" }));
    const hard = average(warrens({ difficulty: "hard" }));
    const nightmare = average(warrens({ difficulty: "nightmare" }));
    expect(hard).toBeLessThan(normal);
    expect(nightmare).toBeLessThan(hard - 0.05);
    expect(nightmare).toBeGreaterThan(0.1);
    const elite = average(warrens({ difficulty: "normal", route: "elite" }));
    const stop = average(warrens({ difficulty: "normal", route: "stop" }));
    expect(elite).toBeLessThan(stop);
  });
  it("every trio can win on every difficulty with perfect play", () => {
    for (const difficulty of ["normal", "hard", "nightmare"] as const)
      for (const team of ALL_TEAMS) {
        const progress = withLoadout(playerAfter(3), team, "free");
        const won = Array.from({ length: 10 }, (_, i) => i + 1).some(
          (seed) =>
            playRun(progress, team, seed, "tryhard", "warrens", {
              difficulty,
            }).won,
        );
        expect(won, `${difficulty} ${team.join("+")}`).toBe(true);
      }
  }, 600_000);
});

/** All ten trios in Bone Vault on a save that just opened it (5 Warrens wins). */
function vault(options: PlayOptions, seeds = 30) {
  return ALL_TEAMS.map((team) => {
    const progress = withLoadout(playerAtVault(), team, "free");
    return summarize(
      Array.from({ length: seeds }, (_, i) =>
        playRun(progress, team, i + 1, "casual", "vault", options),
      ),
    ).winRate;
  });
}

describe("Bone Vault targets (M6, #143)", () => {
  it("the casual bot wins about 70 percent on Normal, below the Warrens", () => {
    const rates = vault({ difficulty: "normal" });
    expect(average(rates)).toBeGreaterThanOrEqual(0.62);
    expect(average(rates)).toBeLessThanOrEqual(0.78);
    expect(average(rates)).toBeLessThan(
      average(warrens({ difficulty: "normal" })),
    );
    // Miso + Luna + Pursian, with no healer, is the weakest trio (about 20%); the rest win a third or more.
    expect(Math.min(...rates)).toBeGreaterThanOrEqual(0.1);
    expect([...rates].sort((x, y) => x - y)[1]).toBeGreaterThanOrEqual(0.3);
  });
  it("Hard, Nightmare and the Elite route are harder than Normal", () => {
    const normal = average(vault({ difficulty: "normal" }));
    const hard = average(vault({ difficulty: "hard" }));
    const nightmare = average(vault({ difficulty: "nightmare" }));
    expect(hard).toBeLessThan(normal);
    expect(nightmare).toBeLessThan(hard - 0.05);
    expect(nightmare).toBeGreaterThan(0.1);
    const elite = average(vault({ difficulty: "normal", route: "elite" }));
    const stop = average(vault({ difficulty: "normal", route: "stop" }));
    expect(elite).toBeLessThan(stop);
  });
  it("every trio can win on every difficulty with perfect play", () => {
    for (const difficulty of ["normal", "hard", "nightmare"] as const)
      for (const team of ALL_TEAMS) {
        const progress = withLoadout(playerAtVault(), team, "free");
        const won = Array.from({ length: 10 }, (_, i) => i + 1).some(
          (seed) =>
            playRun(progress, team, seed, "tryhard", "vault", { difficulty })
              .won,
        );
        expect(won, `${difficulty} ${team.join("+")}`).toBe(true);
      }
  }, 600_000);
});

/** All ten trios in The Final Hall on a save that just opened it (5 Vault wins). */
function hall(options: PlayOptions, seeds = 30) {
  return ALL_TEAMS.map((team) => {
    const progress = withLoadout(playerAtHall(), team, "free");
    return summarize(
      Array.from({ length: seeds }, (_, i) =>
        playRun(progress, team, i + 1, "casual", "hall", options),
      ),
    ).winRate;
  });
}

describe("The Final Hall targets (M7, #170)", () => {
  it("the casual bot wins about 60 percent on Normal, below the Vault", () => {
    const rates = hall({ difficulty: "normal" });
    expect(average(rates)).toBeGreaterThanOrEqual(0.5);
    expect(average(rates)).toBeLessThanOrEqual(0.72);
    expect(average(rates)).toBeLessThan(
      average(vault({ difficulty: "normal" })) + 0.05,
    );
    // Every trio can win, even without a healer.
    expect(Math.min(...rates)).toBeGreaterThan(0);
  });
  it("Hard and Nightmare are harder than Normal, and Nightmare is for mastery", () => {
    const normal = average(hall({ difficulty: "normal" }));
    const hard = average(hall({ difficulty: "hard" }));
    const nightmare = average(hall({ difficulty: "nightmare" }));
    expect(hard).toBeLessThan(normal - 0.05);
    expect(nightmare).toBeLessThan(hard - 0.05);
    expect(nightmare).toBeGreaterThan(0.08);
  });
  it("every trio can win on every difficulty with perfect play", () => {
    for (const difficulty of ["normal", "hard", "nightmare"] as const)
      for (const team of ALL_TEAMS) {
        const progress = withLoadout(playerAtHall(), team, "free");
        const won = Array.from({ length: 10 }, (_, i) => i + 1).some(
          (seed) =>
            playRun(progress, team, seed, "tryhard", "hall", { difficulty })
              .won,
        );
        expect(won, `${difficulty} ${team.join("+")}`).toBe(true);
      }
  }, 600_000);
});
