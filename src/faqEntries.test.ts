import { describe, expect, it } from "vitest";
import { GEAR_IDS, GEAR_PRICE, REROLL_START, REROLL_STEP } from "./game";
import { EXPEDITIONS, ROOM_GOLD, roomReward } from "./expeditions";
import { buildEntries } from "./faqEntries";
import { identityT } from "./i18n";
import { POISON_DAMAGE, POISON_TURNS } from "./progression";

describe("Field Guide numbers come from data", () => {
  const entry = (start: string) =>
    buildEntries(identityT).find(([q]) => q.startsWith(start))![1];
  it("has 17 entries, none with an unfilled placeholder", () => {
    const all = buildEntries(identityT);
    expect(all.length).toBe(17);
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
  it("says where Nightmare adds a foe in each Expedition", () => {
    const rooms = (id: string) =>
      Object.keys(EXPEDITIONS.find((e) => e.id === id)!.nightmare!).join();
    expect(rooms("catacombs")).toBe("0,1");
    expect(rooms("warrens")).toBe("1,2");
    expect(rooms("vault")).toBe("1,2");
    expect(entry("How do the difficulties")).toContain(
      "the first two in The Catacombs, the last two in Moss Warrens and in Bone Vault",
    );
  });
  it("quotes the Warrens poison, boss and content counts", () => {
    expect(entry("What is new in Moss Warrens")).toContain(
      `${POISON_DAMAGE} damage at the start of each of its next ${POISON_TURNS} turns`,
    );
    expect(entry("What is new in Moss Warrens")).toContain(
      "opens after 3 wins",
    );
    expect(entry("What is new in Moss Warrens")).toContain(
      "own 4 Events, 6 Gear pieces found nowhere else, and 3 Achievements",
    );
  });
  it("quotes the Vault reassemble threshold and content counts", () => {
    expect(entry("What is new in Bone Vault")).toContain(
      "opens after 5 wins in Moss Warrens",
    );
    expect(entry("What is new in Bone Vault")).toContain("drops to 50% HP");
    expect(entry("What is new in Bone Vault")).toContain(
      "own 4 Events, 6 Gear pieces found nowhere else, and 3 Achievements",
    );
  });
});
