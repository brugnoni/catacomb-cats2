import { createRun, initialProgress, type Run } from "./game";

/** What the player must do before the tutorial moves on by itself. */
export type TutorialGate =
  "attack" | "support" | "reward" | "boon" | "node" | "buy" | "equip";
export interface TutorialStep {
  id: string;
  /** Camp steps highlight the camp; battle steps run in the practice battle; map steps on the practice map. */
  phase: "lobby" | "battle" | "map";
  /** CSS selector of what to highlight. */
  spot: string;
  title: string;
  body: string;
  /** A gated step moves on by itself once the action is done, unless it has a `next` button. */
  gate?: TutorialGate;
  /** What the button does on this step: begin a practice part, or end the tutorial. */
  next?: "practice" | "map" | "finish";
}

/** English text is the translation key, like everywhere else in the game. */
export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: "party",
    phase: "lobby",
    spot: ".roster",
    title: "Welcome to the Burrow",
    body: "This is your camp. You lead a company of five cats, and every expedition takes three of them underground. Choose who goes with Add to party or Remove from party. HP is a cat's health and INIT decides who acts first.",
  },
  {
    id: "skills",
    phase: "lobby",
    spot: ".skill-pool",
    title: "Skills",
    body: "Every cat always carries its basic attack, the first skill. It also equips 2 more skills from its skill pool: equip them in place of another, and unlock new ones in the Fishbones shop.",
  },
  {
    id: "shop",
    phase: "lobby",
    spot: ".camp-shop",
    title: "The Fishbones shop",
    body: "Fishbones are permanent: every Run pays some, more the deeper you get. Spend them here on skills, Gear and Relics that can turn up in later Runs, services and cosmetics. Gold is different: you earn and spend it inside a Run, and lose it when the Run ends. Press Start practice battle to try combat; nothing in it is saved.",
    next: "practice",
  },
  {
    id: "energy",
    phase: "battle",
    spot: ".energy-pips",
    title: "Energy",
    body: "Each cat gets 3 energy when its turn begins, and every skill shows its cost. Unspent energy is lost when the turn ends, so use it. Cats and enemies act one at a time, by initiative.",
  },
  {
    id: "attack",
    phase: "battle",
    spot: ".battle-team.enemies",
    title: "Pick a target and attack",
    body: "Click an enemy to choose it, then press the basic attack, the first skill, such as Claw strike. Try it now.",
    gate: "attack",
  },
  {
    id: "threats",
    phase: "battle",
    spot: ".battlefield",
    title: "Threat threads",
    body: "When a round starts, every enemy chooses its target: red threads attack a cat, green help an ally, violet curse. Hover an enemy or a cat to see them again. Shields, healing and Taunt change what hurts.",
  },
  {
    id: "support",
    phase: "battle",
    spot: ".actions",
    title: "Shield or heal",
    body: "Not every skill hurts: a shield absorbs damage and a heal restores HP. Use a Shield or Heal skill when a cat that has one acts, such as Miso's Guard. Press the turn button to pass to the next cat.",
    gate: "support",
  },
  {
    id: "win",
    phase: "battle",
    spot: ".battle-team.enemies",
    title: "Defeat the enemies",
    body: "Keep attacking and passing the turn until both enemies fall. Critical hits, misses and ready skills are announced over the cats as you play.",
    gate: "reward",
  },
  {
    id: "boon",
    phase: "battle",
    spot: ".relic-pick",
    title: "Pick a Boon",
    body: "Winning a room offers a Boon: pick 1 of 3. A Boon is a bonus that lasts the whole Run. Press Start practice map to see what comes between fights.",
    gate: "boon",
    next: "map",
  },
  {
    id: "node",
    phase: "map",
    spot: ".run-map .map-cards",
    title: "Choose a node",
    body: "Before each room you choose a node on the Run map: an Elite, an Event, a Campfire, a Vendor or a Treasure. Take the Vendor here.",
    gate: "node",
  },
  {
    id: "vendor",
    phase: "map",
    spot: ".vendor-stock",
    title: "The Vendor",
    body: "A Vendor sells Gear, Relics, Boons and a heal for gold, with the price on each item. You have 100 practice gold: buy anything.",
    gate: "buy",
  },
  {
    id: "gear",
    phase: "map",
    spot: ".gear-panel",
    title: "Equip Gear",
    body: "Gear lasts one Run. Pick a piece from the Run bag, then the slot that wears it; each cat has 2 slots. Equip your practice Gear now.",
    gate: "equip",
    next: "finish",
  },
];

/** A safe, weak first room so a new player cannot lose while learning. */
export function practiceRun(): Run {
  const run = createRun(initialProgress(), ["miso", "luna", "pip"], 1, {
    boons: true,
  });
  for (const enemy of run.enemies) {
    enemy.hp = enemy.maxHp = Math.round(enemy.maxHp * 0.6);
    enemy.abilities[0]!.power = 3;
  }
  return run;
}

/** A guided map: its first step offers a Vendor, and a practice piece of Gear waits in the bag. */
export function practiceMapRun(): Run {
  const run = createRun(initialProgress(), ["miso", "luna", "pip"], 1, {
    map: true,
    gold: 100,
    gear: ["Snack bag"],
  });
  run.map[0]!.nodes = [
    { kind: "stop", stop: "vendor" },
    { kind: "stop", stop: "treasure" },
  ];
  return run;
}

/** The player has done what a gated step asks. */
export function gateDone(gate: TutorialGate, run: Run): boolean {
  switch (gate) {
    case "attack":
      // A hit or a miss from the player's side, not from an enemy's turn.
      return (
        run.status !== "combat" ||
        run.events.some(
          (e) => !e.actorId && (e.type === "hit" || e.type === "avoid"),
        )
      );
    case "support":
      return (
        run.status !== "combat" ||
        run.party.some((u) => u.guard > 0 || u.armor > 0) ||
        run.events.some((e) => e.type === "heal")
      );
    case "reward":
      return run.status !== "combat";
    case "boon":
      return run.status !== "combat" && run.status !== "boon";
    case "node":
      return run.status !== "map";
    case "buy":
      return !!run.shop?.items.some((i) => i.sold);
    case "equip":
      return Object.values(run.worn).some((slots) => slots.some(Boolean));
  }
}
