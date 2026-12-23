import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BattleResult } from "./BattleParts";
import {
  claimRewards,
  createRun,
  initialProgress,
  nextRoom,
  type Run,
} from "./game";

const PARTY = ["miso", "luna", "pip"];
const open = {
  ...initialProgress(),
  expeditionWins: { catacombs: 3, warrens: 5, vault: 5 },
};

/** A won Run of an Expedition. */
function won(expedition: string, fishbones = 100): Run {
  const r = createRun(open, PARTY, 1, { expedition });
  r.status = "victory";
  r.fishbones = fishbones;
  return r;
}

describe("the Final Hall ending (M7, #167)", () => {
  it("pays 200 Fishbones on the first win only", () => {
    const first = claimRewards(open, won("hall"));
    expect(first.fishbones).toBe(open.fishbones + 100 + 200);
    expect(first.expeditionWins.hall).toBe(1);
    const run = { ...won("hall"), id: "second" };
    const again = claimRewards(first, run);
    expect(again.fishbones).toBe(first.fishbones + 100);
  });

  it("pays no bonus on a defeat, a practice-free Run elsewhere or the Vault", () => {
    const lost = createRun(open, PARTY, 1, { expedition: "hall" });
    lost.status = "defeat";
    expect(claimRewards(open, lost).fishbones).toBe(open.fishbones);
    expect(claimRewards(open, won("vault")).fishbones).toBe(
      open.fishbones + 100,
    );
  });

  it("shows the ending screen only for a Hall victory", () => {
    const show = (run: Run, first: boolean) =>
      renderToStaticMarkup(
        createElement(BattleResult, {
          run,
          practice: false,
          firstEnding: first,
          onContinue: () => {},
          onLeave: () => {},
        }),
      );
    const first = show(won("hall"), true);
    expect(first).toContain("THE END");
    expect(first).toContain("First time the story ends: +200 Fishbones.");
    expect(first).toContain("Back to camp");
    expect(show(won("hall"), false)).not.toContain("First time");
    const vault = show(won("vault"), true);
    expect(vault).toContain("THE CROWN HAS FALLEN");
    expect(vault).not.toContain("THE END");
    const room = nextRoom({ ...createRun(open, PARTY, 1), status: "reward" });
    expect(show(room, false)).not.toContain("THE END");
  });
});
