import { describe, expect, it } from "vitest";
import {
  ACHIEVEMENTS,
  claimAchievements,
  earnedAchievements,
} from "./achievements";
import { initialProgress } from "./game";
import type { RunRecord } from "./storage";

const run = (extra: Partial<RunRecord> = {}): RunRecord => ({
  id: "r",
  expedition: "catacombs",
  party: ["miso", "luna", "pip"],
  room: 2,
  won: true,
  difficulty: "normal",
  ...extra,
});

describe("Achievements", () => {
  it("has unique ids and a positive goal each", () => {
    const ids = ACHIEVEMENTS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(20);
    for (const a of ACHIEVEMENTS) expect(a.goal).toBeGreaterThan(0);
  });

  it("earns nothing on a fresh save", () => {
    expect(earnedAchievements(initialProgress(), [])).toEqual([]);
  });

  it("earns from the Run records an old save already has", () => {
    const earned = earnedAchievements(initialProgress(), [
      run({ route: ["elite", "vendor"], camps: ["rest"], rounds: [3, 4, 4] }),
    ]);
    expect(earned).toEqual(
      expect.arrayContaining([
        "first-win",
        "win-with-miso",
        "win-with-luna",
        "win-with-pip",
        "swift-victory",
      ]),
    );
    expect(earned).not.toContain("five-wins");
    expect(earned).not.toContain("hard-win");
  });

  it("counts only won Runs for victories and the Difficulty chosen", () => {
    const earned = earnedAchievements(initialProgress(), [
      run({ won: false }),
      run({ difficulty: "hard" }),
    ]);
    expect(earned).toContain("hard-win");
    expect(earned).not.toContain("nightmare-win");
    expect(earned).not.toContain("five-wins");
  });

  it("earns from permanent progress", () => {
    const p = { ...initialProgress(), services: ["fortune", "satchel"] };
    expect(earnedAchievements(p, [])).toEqual(["camp-services"]);
  });

  it("claims what is earned once and returns the same object when nothing is new", () => {
    const runs = [run()];
    const claimed = claimAchievements(initialProgress(), runs);
    expect(claimed.achievements).toContain("first-win");
    expect(claimAchievements(claimed, runs)).toBe(claimed);
  });
});
