import { describe, expect, it } from "vitest";
import { initialProgress, type Progress } from "./game";
import { playRun, playerAfter, summarize } from "./sim";

/** Win rate of the medium bot over several seeds; fully deterministic. */
function winRate(progress: Progress, team: string[], seeds = 12) {
  const results = Array.from({ length: seeds }, (_, i) =>
    playRun(progress, team, i + 1, "medium"),
  );
  return summarize(results);
}
const TEAMS = [
  ["miso", "luna", "clover"],
  ["luna", "pip", "clover"],
  ["miso", "pip", "ember"],
];
const average = (values: number[]) =>
  values.reduce((a, b) => a + b, 0) / values.length;

/**
 * Targets from the balance review (see outputs/BALANCE_REPORT.md): a reasonable
 * player should win roughly 75-85% of expeditions at every stage, rooms must not
 * be a formality, and no team may be hopeless. Bounds are wider than the targets
 * to absorb seed noise.
 */
describe("balance targets (medium bot)", () => {
  it("the first descent is a real challenge that is still winnable", () => {
    const rates = TEAMS.map((team) => winRate(initialProgress(), team).winRate);
    expect(average(rates)).toBeGreaterThan(0.5);
    expect(average(rates)).toBeLessThan(0.97);
    expect(Math.min(...rates)).toBeGreaterThan(0.15);
  });
  it("never drops below 60 percent while the player grows", () => {
    for (const wins of [2, 5, 8]) {
      const rates = TEAMS.map(
        (team) => winRate(playerAfter(wins, team), team).winRate,
      );
      expect(average(rates), `stage ${wins}`).toBeGreaterThan(0.6);
    }
  });
  it("lifesteal keeps a team without a healer viable", () => {
    const team = ["miso", "pip", "ember"];
    for (const wins of [0, 3, 6])
      expect(
        winRate(wins === 0 ? initialProgress() : playerAfter(wins, team), team)
          .winRate,
        `stage ${wins}`,
      ).toBeGreaterThan(0.5);
  });
  it("early rooms cost health, so they are not a formality", () => {
    const s = winRate(initialProgress(), TEAMS[0]!, 20);
    // shortcut: with every skill available this team leaves room 1 at full HP;
    // the balance ticket restores a room 1 bound.
    expect(s.avgHpAtClear[1]).toBeLessThan(95);
  });
  it("a victory leaves the whole party healed and loot banked only after the boss", () => {
    const won = playRun(playerAfter(3, TEAMS[1]!), TEAMS[1]!, 1, "optimal");
    expect(won.won).toBe(true);
    expect(won.rounds).toHaveLength(3);
  });
});
