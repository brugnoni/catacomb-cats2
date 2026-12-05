import { describe, expect, it } from "vitest";
import { buildCat, CATS, initialProgress } from "./game";
import { buildEntries } from "./faqEntries";
import { identityT } from "./i18n";

const answers = buildEntries(identityT)
  .map(([, answer]) => answer)
  .join("\n");

describe("Field Guide answers", () => {
  it("name the cooldowns the skills really have", () => {
    const cooldown = (id: string, ability: string) =>
      buildCat(initialProgress(), id).abilities.find((a) => a.id === ability)!
        .cooldownTurns;
    expect([
      cooldown("clover", "revive"),
      cooldown("ember", "slam"),
      cooldown("ember", "cleave"),
      CATS.find((c) => c.id === "ember")!.abilities.find(
        (a) => a.id === "roar",
      )!.cooldownTurns,
    ]).toEqual([2, 1, 1, 1]);
    expect(answers).toContain(
      "Mei's revival has two turns; Tuntun's Flame paw, Sweeping embers and War roar have one.",
    );
  });
  it("name everything that raises the critical chance", () => {
    expect(answers).toContain("only the Lucky whisker Relic raises it");
  });
});
