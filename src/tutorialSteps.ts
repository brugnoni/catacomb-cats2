import { createRun, initialProgress, type Run } from "./game";

export const TUTORIAL_KEY = "catacomb-cats2.tutorial";
export type TutorialFlag = "done" | "skipped";

export function loadTutorialFlag(): TutorialFlag | null {
  try {
    const value = localStorage.getItem(TUTORIAL_KEY);
    return value === "done" || value === "skipped" ? value : null;
  } catch {
    return null;
  }
}
export function saveTutorialFlag(flag: TutorialFlag) {
  try {
    localStorage.setItem(TUTORIAL_KEY, flag);
  } catch {
    /* It will simply be offered again next visit. */
  }
}

/** What the player must do before the tutorial moves on by itself. */
export type TutorialGate = "attack" | "pass" | "reward";
export interface TutorialStep {
  id: string;
  /** Lobby steps highlight the camp; battle steps run inside the practice battle. */
  phase: "lobby" | "battle";
  /** CSS selector of what to highlight. */
  spot: string;
  title: string;
  body: string;
  gate?: TutorialGate;
  /** What the Next button does on this step. */
  next?: "practice" | "finish";
}

/** English text is the translation key, like everywhere else in the game. */
export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: "welcome",
    phase: "lobby",
    spot: ".roster",
    title: "Welcome to the Burrow",
    body: "This is your camp. You lead a company of five cats, and every expedition takes three of them underground. Choose who goes with Add to party or Remove from party. HP is a cat's health and INIT decides who acts first.",
  },
  {
    id: "loadout",
    phase: "lobby",
    spot: ".skill-pool",
    title: "Skills and gold",
    body: "Every cat always carries its basic attack, the first skill. It also equips 2 more skills from its skill pool: buy new ones with gold and equip them in place of another. You earn gold by clearing rooms. It is banked in full when you beat the boss; a defeat pays only a small share.",
  },
  {
    id: "difficulty",
    phase: "lobby",
    spot: ".difficulty-pick",
    title: "Difficulty",
    body: "Choose the difficulty before you enter: Normal, Hard and Nightmare. Only Normal is open at first; winning on one opens the next. Harder difficulties bring tougher enemies and pay more gold.",
  },
  {
    id: "paths",
    phase: "lobby",
    spot: ".expedition-gate",
    title: "Rooms and the map",
    body: "An expedition has three chambers: two rooms and then the boss. Before each room you choose a node on the Run map: an Elite swaps in a harder enemy and pays a Boon and then a Relic, while a Treasure gives a Relic before a normal fight. You will meet this choice in a real expedition, not in the practice battle.",
  },
  {
    id: "rooms",
    phase: "lobby",
    spot: ".expedition-gate",
    title: "Try combat first",
    body: "Press Start practice battle to try combat; nothing in it is saved.",
    next: "practice",
  },
  {
    id: "order",
    phase: "battle",
    spot: ".initiative",
    title: "Turn order",
    body: "Cats and enemies act one at a time, by initiative. The arrow over a unit marks whose turn it is, and the TURN ORDER bar shows who comes next.",
  },
  {
    id: "ap",
    phase: "battle",
    spot: ".round-counter",
    title: "Shared ability points",
    body: "Your whole team shares 6 ability points (AP) each round. Any cat can spend them on its turn, and every skill shows its cost. When they run out, the turn ends by itself.",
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
    id: "skills",
    phase: "battle",
    spot: ".actions",
    title: "Skills",
    body: "Each cat shows its basic attack and its 2 equipped skills. Each skill says what it does (Damage, Heal, Shield, Buff or Utility) and who it reaches. Hover a skill to outline its targets in yellow. Skills have uses per turn, and a skill on cooldown shows a badge above its cat.",
  },
  {
    id: "pass",
    phase: "battle",
    spot: '[data-testid="end-turn"]',
    title: "Passing the turn",
    body: "When a cat is done, press the turn button. It says Pass to the next cat, and End turn for the last one, when the enemies act. Unspent AP stay for the next cat. Pass the turn now.",
    gate: "pass",
  },
  {
    id: "threats",
    phase: "battle",
    spot: ".battlefield",
    title: "Enemy threats",
    body: "When a round starts, every enemy chooses its target: red threads attack a cat, green help an ally, violet curse. Hover an enemy or a cat to see them again. Shields, healing and Taunt change what hurts.",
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
    id: "loot",
    phase: "battle",
    spot: ".result",
    title: "Loot and what comes next",
    body: "Clearing a room gives gold and sometimes a Trinket, but they are only banked in full when the boss falls; a defeat pays a small share of the gold. Practice rewards are not kept. You can open this tutorial again any time from the Tutorial button.",
    next: "finish",
  },
];

/** A safe, weak first room so a new player cannot lose while learning. */
export function practiceRun(): Run {
  const run = createRun(initialProgress(), ["miso", "luna", "pip"], 1);
  for (const enemy of run.enemies) {
    enemy.hp = enemy.maxHp = Math.round(enemy.maxHp * 0.6);
    enemy.abilities[0]!.power = 3;
  }
  return run;
}
