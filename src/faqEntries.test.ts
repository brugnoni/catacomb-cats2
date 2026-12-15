import { describe, expect, it } from "vitest";
import { GEAR_IDS, GEAR_PRICE, REROLL_START, REROLL_STEP } from "./game";
import { EXPEDITIONS, ROOM_GOLD, roomReward } from "./expeditions";
import { buildEntries } from "./faqEntries";
import { identityT } from "./i18n";

describe("Field Guide numbers come from data", () => {
  const entry = (start: string) =>
    buildEntries(identityT).find(([q]) => q.startsWith(start))![1];
  it("has about 14 entries, none with an unfilled placeholder", () => {
    const all = buildEntries(identityT);
    expect(all.length).toBe(14);
    for (const [q, a] of all) expect(`${q} ${a}`).not.toMatch(/\{\w+\}/);
  });
  it("quotes the Vendor, Gear and stop numbers the engine uses", () => {
    expect(entry("How does the Vendor")).toContain(
      `Common ${GEAR_PRICE.common} or Rare ${GEAR_PRICE.rare}`,
    );
    expect(entry("How does the Vendor")).toContain(
      `costs ${REROLL_START} gold and ${REROLL_STEP} more`,
    );
    expect(entry("How does Gear")).toContain(`${GEAR_IDS.length} pieces`);
    const weights = EXPEDITIONS[0]!.stops;
    const total = weights.reduce((n, s) => n + s.weight, 0);
    const vendor = weights.find((s) => s.kind === "vendor")!.weight;
    expect(entry("What are the map")).toContain(
      `Vendor ${Math.round((vendor / total) * 100)}%`,
    );
  });
  it("quotes the gold and Fishbones payouts", () => {
    expect(entry("What is the difference")).toContain(
      `Room 1 pays ${ROOM_GOLD[0]}, Room 2 ${ROOM_GOLD[1]}`,
    );
    expect(entry("What is the difference")).toContain(
      `Rooms pay ${roomReward(0).fishbones}, ${roomReward(1).fishbones} and ${roomReward(2).fishbones}`,
    );
  });
});
