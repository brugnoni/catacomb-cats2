import { beforeEach, describe, expect, it } from "vitest";
import {
  act,
  buyVendorItem,
  chooseNode,
  currentUnit,
  endTurn,
  equipGear,
  pickBoon,
} from "./game";
import { TUTORIAL_SEEN_KEY, loadTutorialSeen, saveTutorialSeen } from "./i18n";
import {
  TUTORIAL_STEPS,
  gateDone,
  practiceMapRun,
  practiceRun,
} from "./tutorialSteps";

const memory = new Map<string, string>();
beforeEach(() => {
  memory.clear();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => void memory.set(key, value),
    },
  });
});

describe("tutorial steps", () => {
  it("has 12 unique steps: 3 in camp, 6 in the practice battle, 3 on the practice map", () => {
    expect(new Set(TUTORIAL_STEPS.map((s) => s.id)).size).toBe(12);
    expect(TUTORIAL_STEPS.map((s) => s.phase)).toEqual([
      ...Array(3).fill("lobby"),
      ...Array(6).fill("battle"),
      ...Array(3).fill("map"),
    ]);
  });
  it("starts the battle and the map from the step before, and finishes on the last", () => {
    const at = (kind: string) =>
      TUTORIAL_STEPS.findIndex((s) => s.next === kind);
    expect(at("practice")).toBe(2);
    expect(at("map")).toBe(8);
    expect(at("finish")).toBe(11);
  });
  it("teaches the whole loop", () => {
    const text = TUTORIAL_STEPS.map((s) => `${s.title} ${s.body}`)
      .join(" ")
      .toLowerCase();
    for (const word of [
      "add to party",
      "skill pool",
      "fishbones shop",
      "energy",
      "basic attack",
      "threat",
      "boon",
      "shield",
      "run map",
      "vendor",
      "gold",
      "gear",
      "slot",
    ])
      expect(text, word).toContain(word);
  });
  it("only asks the player to act in the practice parts", () => {
    for (const step of TUTORIAL_STEPS)
      if (step.gate) expect(step.phase).not.toBe("lobby");
    expect(TUTORIAL_STEPS.map((s) => s.gate).filter(Boolean)).toEqual([
      "attack",
      "support",
      "reward",
      "boon",
      "node",
      "buy",
      "equip",
    ]);
  });
});

describe("practice battle", () => {
  it("is a weak first room that a beginner cannot lose", () => {
    const run = practiceRun();
    expect(run.room).toBe(0);
    expect(run.party.map((c) => c.id)).toEqual(["miso", "luna", "pip"]);
    expect(run.enemies.every((e) => e.abilities[0]!.power === 3)).toBe(true);
    expect(run.enemies.every((e) => e.maxHp < 35)).toBe(true);
  });
  it("opens each gate on the player's action, ending in a Boon pick", () => {
    let run = practiceRun();
    expect(gateDone("attack", run)).toBe(false);
    expect(gateDone("support", run)).toBe(false);
    for (let i = 0; i < 80 && run.status === "combat"; i++) {
      const actor = currentUnit(run)!;
      const foe = run.enemies.find((e) => e.hp > 0)!;
      const guard = actor.abilities.find((a) => a.effect === "guard");
      let next = guard ? act(run, guard.id, actor.id) : run;
      if (guard && next !== run) expect(gateDone("support", next)).toBe(true);
      if (next === run) {
        next = act(run, actor.abilities[0]!.id, foe.id);
        if (next !== run && next.status === "combat")
          expect(gateDone("attack", next)).toBe(true);
      }
      run = next === run ? endTurn(run) : next;
    }
    expect(run.status).toBe("boon");
    expect(gateDone("reward", run)).toBe(true);
    expect(gateDone("boon", run)).toBe(false);
    run = pickBoon(run, run.boonOffer[0]!);
    expect(run.status).toBe("reward");
    expect(gateDone("boon", run)).toBe(true);
  });
});

describe("practice map", () => {
  it("guides to a Vendor, a purchase and an equip, in order", () => {
    let run = practiceMapRun();
    expect(run.status).toBe("map");
    expect(run.gold).toBe(100);
    expect(run.gear).toEqual(["Snack bag"]);
    expect(gateDone("node", run)).toBe(false);
    run = chooseNode(run, 0);
    expect(run.status).toBe("vendor");
    expect(gateDone("node", run)).toBe(true);
    expect(gateDone("buy", run)).toBe(false);
    run = buyVendorItem(run, 0);
    expect(gateDone("buy", run)).toBe(true);
    expect(gateDone("equip", run)).toBe(false);
    run = equipGear(run, "miso", "Snack bag", 0);
    expect(gateDone("equip", run)).toBe(true);
  });
});

describe("tutorial seen flag", () => {
  it("is unset on a first visit, ignores junk and lives outside progress", () => {
    expect(loadTutorialSeen()).toBe(false);
    memory.set(TUTORIAL_SEEN_KEY, "yes please");
    expect(loadTutorialSeen()).toBe(false);
    saveTutorialSeen();
    expect(loadTutorialSeen()).toBe(true);
    expect(TUTORIAL_SEEN_KEY).not.toContain("progress");
  });
  it("offers the tutorial again to a save that only had the old answer", () => {
    memory.set("catacomb-cats2.tutorial", "done");
    expect(loadTutorialSeen()).toBe(false);
  });
});
