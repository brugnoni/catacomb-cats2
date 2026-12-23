import { describe, expect, it } from "vitest";
import {
  ACHIEVEMENTS,
  claimAchievements,
  earnedAchievements,
  isEarned,
  unlockMessage,
} from "./achievements";
import { initialProgress, readProgress } from "./game";
import { makeT } from "./i18n";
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

  it("earns the Warrens goals from wins there, the no-fall one only when recorded", () => {
    const warrens = (extra: Partial<RunRecord>) =>
      earnedAchievements(
        { ...initialProgress(), expeditionWins: { warrens: 1 } },
        [run({ expedition: "warrens", ...extra })],
      ).filter((id) => id.startsWith("warrens"));
    expect(warrens({})).toEqual(["warrens-win"]);
    expect(warrens({ difficulty: "hard", fell: true })).toEqual([
      "warrens-win",
      "warrens-hard-win",
    ]);
    expect(warrens({ fell: false })).toEqual([
      "warrens-win",
      "warrens-no-fall",
    ]);
    expect(
      earnedAchievements(initialProgress(), [run({ fell: false })]),
    ).not.toContain("warrens-no-fall");
  });

  it("earns the Vault goals from wins there, the no-fall one only when recorded", () => {
    const vault = (extra: Partial<RunRecord>) =>
      earnedAchievements(
        { ...initialProgress(), expeditionWins: { vault: 1 } },
        [run({ expedition: "vault", ...extra })],
      ).filter((id) => id.startsWith("vault"));
    expect(vault({})).toEqual(["vault-win"]);
    expect(vault({ difficulty: "hard", fell: true })).toEqual([
      "vault-win",
      "vault-hard-win",
    ]);
    expect(vault({ fell: false })).toEqual(["vault-win", "vault-no-fall"]);
    // A Warrens win counts for none of them.
    expect(
      earnedAchievements(initialProgress(), [
        run({ expedition: "warrens", fell: false }),
      ]).filter((id) => id.startsWith("vault")),
    ).toEqual([]);
  });

  it("earns the Hall goals from wins there, and a Vault win counts for none", () => {
    const hall = (extra: Partial<RunRecord>, wins = 1) =>
      earnedAchievements(
        { ...initialProgress(), expeditionWins: { hall: wins } },
        [run({ expedition: "hall", ...extra })],
      ).filter((id) => id.startsWith("hall"));
    expect(hall({})).toEqual(["hall-win"]);
    expect(hall({ difficulty: "hard" })).toEqual(["hall-win", "hall-hard-win"]);
    expect(
      earnedAchievements(initialProgress(), [
        run({ expedition: "vault", difficulty: "hard" }),
      ]).filter((id) => id.startsWith("hall")),
    ).toEqual([]);
  });

  it("claims what is earned once and returns the same object when nothing is new", () => {
    const runs = [run()];
    const claimed = claimAchievements(initialProgress(), runs);
    expect(claimed.achievements).toContain("first-win");
    expect(claimAchievements(claimed, runs)).toBe(claimed);
  });

  it("gives each reward decoration once, shown at once, and the save keeps it", () => {
    const claimed = claimAchievements(initialProgress(), [run()]);
    expect(claimed.decorations).toEqual(["candle"]);
    expect(claimed.decorationsOn).toEqual(["candle"]);
    const reread = readProgress(JSON.stringify(claimed));
    expect(reread?.decorations).toEqual(["candle"]);
    // Taking it off the wall keeps it owned and is not undone by a later claim.
    const hidden = { ...claimed, decorationsOn: [] };
    expect(claimAchievements(hidden, [run()])).toBe(hidden);
  });

  it("words the notice by name for one and by count for several", () => {
    const t = makeT("en");
    const before = initialProgress();
    const one = { ...before, achievements: ["first-win"] };
    expect(unlockMessage(before, one, t)).toBe(
      "Achievement unlocked: First victory",
    );
    const cat = { ...before, achievements: ["win-with-miso"] };
    expect(unlockMessage(before, cat, t)).toBe(
      "Achievement unlocked: Victory with Miso",
    );
    const many = { ...before, achievements: ["first-win", "five-wins"] };
    expect(unlockMessage(before, many, t)).toBe("2 Achievements unlocked.");
  });

  it("keeps an Achievement earned once it was seen, even if the Run log is gone", () => {
    const seen = { ...initialProgress(), achievements: ["first-win"] };
    const first = ACHIEVEMENTS.find((a) => a.id === "first-win")!;
    expect(isEarned(first, seen, [])).toBe(true);
    expect(isEarned(first, initialProgress(), [])).toBe(false);
  });
});
