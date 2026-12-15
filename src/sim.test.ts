import { appendFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ALL_TEAMS,
  legalActions,
  casualAction,
  tryhardPlan,
  playRun,
  playerAfter,
  summarize,
  withLoadout,
  type Loadout,
  type PlayOptions,
} from "./sim";
import { createRun, initialProgress } from "./game";

const report = process.env.BALANCE_REPORT === "1";
const out = (label: string, value: unknown) => {
  const line = `${label} ${JSON.stringify(value)}
`;
  if (process.env.SIM_OUT) appendFileSync(process.env.SIM_OUT, line);
  else console.log(line);
};
const pct = (x: number) => Math.round(x * 100);

describe("simulator", () => {
  it("lists the ten possible teams", () => {
    expect(ALL_TEAMS).toHaveLength(10);
    expect(new Set(ALL_TEAMS.map((t) => t.join())).size).toBe(10);
  });
  it("offers only legal actions and plans a whole round", () => {
    const run = createRun(initialProgress(), ["pip", "miso", "clover"]);
    expect(legalActions(run).length).toBeGreaterThan(0);
    expect(casualAction(run).abilityId).toBeDefined();
    const plan = tryhardPlan(run, 6, 6);
    expect(plan.length).toBeGreaterThan(0);
  });
  it("plays complete expeditions with both bots, deterministically", () => {
    const p = initialProgress();
    const a = playRun(p, ["miso", "luna", "clover"], 3, "casual");
    const b = playRun(p, ["miso", "luna", "clover"], 3, "casual");
    expect(a).toEqual(b);
    const o = playRun(p, ["miso", "luna", "clover"], 3, "tryhard");
    expect(o.rounds.length).toBeGreaterThan(0);
  });
  it("builds a plausible save after some wins", () => {
    const p = playerAfter(3);
    expect(p.expeditionWins).toEqual({ catacombs: 3 });
    expect(p.unlockedGear).toEqual([]);
  });
});

describe.skipIf(!report)("balance report (BALANCE_REPORT=1)", () => {
  const seeds = Number(process.env.SIM_SEEDS ?? 20);
  const bots = (process.env.SIM_BOTS ?? "casual").split(",") as (
    "casual" | "tryhard"
  )[];
  const stages = (process.env.SIM_STAGES ?? "0,1,2,4,6,9")
    .split(",")
    .map(Number);
  for (const bot of bots)
    it(`win rate by stage, ${bot} bot`, { timeout: 3_600_000 }, () => {
      for (const wins of stages) {
        const all = [];
        const perTeam: Record<string, number> = {};
        for (const team of ALL_TEAMS) {
          const progress = playerAfter(wins);
          const results = Array.from({ length: seeds }, (_, i) =>
            playRun(progress, team, i + 1, bot),
          );
          perTeam[team.join("+")] = pct(summarize(results).winRate);
          all.push(...results);
        }
        const s = summarize(all);
        out(`${bot} wins=${wins}`, {
          winRate: pct(s.winRate),
          avgRounds: Math.round(s.avgRounds * 10) / 10,
          avgFewestAlive: Math.round(s.avgFewestAlive * 100) / 100,
          hpAtClear: s.avgHpAtClear.map((x) => Math.round(x)),
          lostInRoom: s.lostInRoom,
          perTeam,
        });
      }
      expect(true).toBe(true);
    });
});

/** SIM_CONFIGS="normal:normal:free,hard:elite:bought": difficulty:route:loadout (route hp, elite or stop; "none" plays without the map). */
describe.skipIf(!report || !process.env.SIM_CONFIGS)(
  "balance by configuration",
  () => {
    const seeds = Number(process.env.SIM_SEEDS ?? 10);
    it("win rate and rounds per room", { timeout: 3_600_000 }, () => {
      for (const config of process.env.SIM_CONFIGS!.split(",")) {
        const [difficulty, path, loadout] = config.split(":");
        const options: PlayOptions = {
          difficulty: difficulty as PlayOptions["difficulty"],
          map: path !== "none",
          route: path === "none" ? undefined : (path as PlayOptions["route"]),
        };
        const all = [];
        const perTeam: Record<string, number> = {};
        for (const team of ALL_TEAMS) {
          const progress = withLoadout(
            playerAfter(0),
            team,
            loadout as Loadout,
          );
          const results = Array.from({ length: seeds }, (_, i) =>
            playRun(
              progress,
              team,
              i + 1,
              (process.env.SIM_BOT ?? "casual") as "casual",
              undefined,
              options,
            ),
          );
          perTeam[team.join("+")] = pct(summarize(results).winRate);
          all.push(...results);
        }
        const s = summarize(all);
        out(config, {
          winRate: pct(s.winRate),
          roundsByRoom: s.roundsByRoom.map((x) => Math.round(x * 10) / 10),
          hpAtClear: s.avgHpAtClear.map((x) => Math.round(x)),
          lostInRoom: s.lostInRoom,
          perTeam,
        });
      }
      expect(true).toBe(true);
    });
  },
);

describe("casual bot with Gear and the Vendor", () => {
  it("finishes Runs, visits Vendors and spends gold", () => {
    const results = [1, 2, 3, 4, 5, 6].map((seed) =>
      playRun(initialProgress(), ["miso", "luna", "clover"], seed, "casual"),
    );
    expect(results.every((r) => r.endRoom >= 0)).toBe(true);
    expect(results.some((r) => r.vendorVisits > 0)).toBe(true);
    expect(results.some((r) => r.goldSpent > 0)).toBe(true);
    expect(results.some((r) => r.gearWorn > 0)).toBe(true);
  });
});

describe("tryhard bot with Gear and the Vendor", () => {
  it("finishes Runs, shops by simulation and wears Gear", () => {
    const results = [1, 2, 3, 4, 5, 6].map((seed) =>
      playRun(initialProgress(), ["miso", "luna", "clover"], seed, "tryhard"),
    );
    expect(results.some((r) => r.vendorVisits > 0)).toBe(true);
    expect(results.some((r) => r.goldSpent > 0)).toBe(true);
    expect(results.some((r) => r.gearWorn > 0)).toBe(true);
  });
  it("wins at least as often as the casual bot on Hard", () => {
    const rate = (bot: "casual" | "tryhard") =>
      [1, 2, 3, 4, 5, 6, 7, 8].filter(
        (seed) =>
          playRun(
            { ...initialProgress(), unlockedDifficulty: 1 },
            ["miso", "luna", "clover"],
            seed,
            bot,
            undefined,
            {
              difficulty: "hard",
            },
          ).won,
      ).length;
    expect(rate("tryhard")).toBeGreaterThanOrEqual(rate("casual"));
  });
});
