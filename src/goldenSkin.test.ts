import { describe, expect, it } from "vitest";
import {
  claimRewards,
  createRun,
  initialProgress,
  parseProgress,
  setSkin,
  skinOwned,
  SKINS,
  type Run,
} from "./game";
import { GOLDEN_SKIN } from "./engine/data";
import { priceOf, spendFishbones } from "./engine/shop";

const withHall = (wins: number) => ({
  ...initialProgress(),
  expeditionWins: { catacombs: 3, warrens: 5, vault: 5, hall: wins },
});

describe("the Gilded Skin (M7, #168)", () => {
  it("is locked until The Final Hall is won, then free for every cat", () => {
    for (const cat of Object.keys(SKINS)) {
      expect(skinOwned(withHall(0), cat, GOLDEN_SKIN)).toBe(false);
      expect(skinOwned(withHall(1), cat, GOLDEN_SKIN)).toBe(true);
    }
  });

  it("is worn through setSkin only once owned, and the originals are unchanged", () => {
    const locked = withHall(0);
    expect(setSkin(locked, "miso", GOLDEN_SKIN)).toBe(locked);
    const won = setSkin(withHall(1), "miso", GOLDEN_SKIN);
    expect(won.skins.miso).toBe(GOLDEN_SKIN);
    expect(setSkin(won, "miso", 0).skins.miso).toBeUndefined();
    expect(skinOwned(initialProgress(), "miso", 1)).toBe(false);
  });

  it("cannot be bought with Fishbones", () => {
    const rich = { ...withHall(0), fishbones: 9999 };
    expect(priceOf(rich, { kind: "skin", id: "miso:3" })).toBeUndefined();
    expect(spendFishbones(rich, { kind: "skin", id: "miso:3" })).toBe(rich);
  });

  it("is unlocked by the first Hall win itself", () => {
    const run = createRun(withHall(0), ["miso", "luna", "pip"], 1, {
      expedition: "hall",
    }) as Run;
    run.status = "victory";
    const after = claimRewards(withHall(0), run);
    expect(skinOwned(after, "luna", GOLDEN_SKIN)).toBe(true);
  });

  it("survives a reload while worn, and falls back to the original without a win", () => {
    const worn = setSkin(withHall(1), "pip", GOLDEN_SKIN);
    const reloaded = parseProgress(JSON.stringify(worn));
    expect(reloaded?.skins.pip).toBe(GOLDEN_SKIN);
    const forged = parseProgress(
      JSON.stringify({ ...worn, expeditionWins: { catacombs: 3 } }),
    );
    expect(forged?.skins.pip).toBeUndefined();
  });
});
