import {
  CATS,
  type Difficulty,
  type Progress,
  type RewardDecoration,
} from "./game";
import type { Translate } from "./i18n";
import { EXPEDITIONS } from "./expeditions";
import type { RunRecord } from "./storage";

/** Everything an Achievement's condition may read: permanent progress and the Run records. */
interface Facts {
  progress: Progress;
  runs: RunRecord[];
}

export interface Achievement {
  id: string;
  /** English text, translated where it is shown. A `{name}` slot takes the Companion's name. */
  name: string;
  description: string;
  /** The Companion that fills the `{name}` slot. */
  catId?: string;
  /** How much of the goal is done (it can pass the goal); earned once it reaches `goal`. */
  /** The camp decoration it unlocks, if any. */
  reward?: RewardDecoration;
  goal: number;
  progressOf: (facts: Facts) => number;
}

const won = ({ runs }: Facts) => runs.filter((r) => r.won);
const count = (n: number, goal: number) => Math.min(n, goal);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

const wonOn =
  (difficulty: Difficulty): Achievement["progressOf"] =>
  (f) =>
    won(f).filter((r) => r.difficulty === difficulty).length;

const wonWarrens = (f: Facts) =>
  won(f).filter((r) => r.expedition === "warrens");
const wonVault = (f: Facts) => won(f).filter((r) => r.expedition === "vault");
const wonHall = (f: Facts) => won(f).filter((r) => r.expedition === "hall");

/** The Achievements: data only, so a new one needs no engine change. */
export const ACHIEVEMENTS: readonly Achievement[] = [
  {
    id: "first-win",
    reward: "candle",
    name: "First victory",
    description: "Win a Run.",
    goal: 1,
    progressOf: (f) => won(f).length,
  },
  {
    id: "five-wins",
    reward: "trophy",
    name: "Seasoned explorers",
    description: "Win 5 Runs.",
    goal: 5,
    progressOf: (f) => won(f).length,
  },
  {
    id: "ten-wins",
    reward: "stars",
    name: "Catacomb legends",
    description: "Win 10 Runs.",
    goal: 10,
    progressOf: (f) => won(f).length,
  },
  ...CATS.map((cat): Achievement => ({
    id: `win-with-${cat.id}`,
    name: "Victory with {name}",
    description: "Win a Run with {name} in the party.",
    catId: cat.id,
    goal: 1,
    progressOf: (f) => won(f).filter((r) => r.party.includes(cat.id)).length,
  })),
  {
    id: "hard-win",
    reward: "shield",
    name: "Hard-boiled",
    description: "Win a Run on Hard.",
    goal: 1,
    progressOf: wonOn("hard"),
  },
  {
    id: "nightmare-win",
    reward: "moon",
    name: "Nightmare cleared",
    description: "Win a Run on Nightmare.",
    goal: 1,
    progressOf: wonOn("nightmare"),
  },
  {
    id: "elite-hunter",
    name: "Elite hunter",
    description: "Face 5 Elites.",
    goal: 5,
    progressOf: ({ runs }) =>
      sum(runs.map((r) => (r.route ?? []).filter((k) => k === "elite").length)),
  },
  {
    id: "campfire-regular",
    name: "Campfire regular",
    description: "Stop at 5 Campfires.",
    goal: 5,
    progressOf: ({ runs }) => sum(runs.map((r) => (r.camps ?? []).length)),
  },
  {
    id: "storyteller",
    name: "Storyteller",
    description: "Meet 10 Events.",
    goal: 10,
    progressOf: ({ runs }) => sum(runs.map((r) => (r.events ?? []).length)),
  },
  {
    id: "swift-victory",
    name: "Swift victory",
    description: "Win a Run where every Room took 4 rounds or fewer.",
    goal: 1,
    progressOf: (f) =>
      won(f).filter(
        (r) => (r.rounds ?? []).length > 0 && r.rounds!.every((n) => n <= 4),
      ).length,
  },
  {
    id: "skill-collector",
    name: "Skill collector",
    description: "Unlock 5 skills with Fishbones.",
    goal: 5,
    progressOf: ({ progress }) => progress.boughtSkills.length,
  },
  {
    id: "gear-collector",
    name: "Gear collector",
    description: "Unlock 8 Gear with Fishbones.",
    goal: 8,
    progressOf: ({ progress }) => progress.unlockedGear.length,
  },
  {
    id: "relic-collector",
    name: "Relic collector",
    description: "Unlock 6 Relics with Fishbones.",
    goal: 6,
    progressOf: ({ progress }) => progress.unlockedRelics.length,
  },
  {
    id: "wardrobe",
    name: "Wardrobe",
    description: "Own 5 Skins.",
    goal: 5,
    progressOf: ({ progress }) => progress.unlockedSkins.length,
  },
  {
    id: "camp-services",
    name: "Full service",
    description: "Buy both camp services.",
    goal: 2,
    progressOf: ({ progress }) => progress.services.length,
  },
  {
    id: "expedition-veteran",
    reward: "pennant",
    name: "Expedition veteran",
    description: "Win 3 times in the Catacombs.",
    goal: 3,
    progressOf: ({ progress }) =>
      progress.expeditionWins[EXPEDITIONS[0]!.id] ?? 0,
  },
  {
    id: "warrens-win",
    reward: "mushroom",
    name: "Into the moss",
    description: "Win a Run in Moss Warrens.",
    goal: 1,
    progressOf: ({ progress }) => progress.expeditionWins["warrens"] ?? 0,
  },
  {
    id: "warrens-hard-win",
    name: "Deep roots",
    description: "Win a Run in Moss Warrens on Hard.",
    goal: 1,
    progressOf: (f) =>
      wonWarrens(f).filter((r) => r.difficulty === "hard").length,
  },
  {
    id: "warrens-no-fall",
    name: "Everyone home",
    description: "Win a Run in Moss Warrens with no Companion falling.",
    goal: 1,
    progressOf: (f) => wonWarrens(f).filter((r) => r.fell === false).length,
  },
  // No decoration reward here: the CSS decorations were hidden (#146) until they have pixel art.
  {
    id: "vault-win",
    name: "Bones and all",
    description: "Win a Run in Bone Vault.",
    goal: 1,
    progressOf: ({ progress }) => progress.expeditionWins["vault"] ?? 0,
  },
  {
    id: "vault-hard-win",
    name: "Hard bones",
    description: "Win a Run in Bone Vault on Hard.",
    goal: 1,
    progressOf: (f) =>
      wonVault(f).filter((r) => r.difficulty === "hard").length,
  },
  {
    id: "vault-no-fall",
    name: "Not one nap",
    description: "Win a Run in Bone Vault with no Companion falling.",
    goal: 1,
    progressOf: (f) => wonVault(f).filter((r) => r.fell === false).length,
  },
  // M7 (#169): no decoration reward either; the Hall's reward is the Gilded Skin.
  {
    id: "hall-win",
    name: "Squeaky clean",
    description: "Win a Run in The Final Hall.",
    goal: 1,
    progressOf: ({ progress }) => progress.expeditionWins["hall"] ?? 0,
  },
  {
    id: "hall-hard-win",
    name: "Soaked to the bone",
    description: "Win a Run in The Final Hall on Hard.",
    goal: 1,
    progressOf: (f) => wonHall(f).filter((r) => r.difficulty === "hard").length,
  },
];

/** What an Achievement stands at: done count capped at its goal. */
export function progressOf(
  a: Achievement,
  progress: Progress,
  runs: RunRecord[],
) {
  return count(a.progressOf({ progress, runs }), a.goal);
}

/** Earned now, or already seen earned (the Run log can be cleared; a seen Achievement stays). */
export function isEarned(
  a: Achievement,
  progress: Progress,
  runs: RunRecord[],
) {
  return (
    progress.achievements.includes(a.id) ||
    progressOf(a, progress, runs) >= a.goal
  );
}

/** The ids of every Achievement earned so far; it only grows as Runs and purchases add up. */
export function earnedAchievements(
  progress: Progress,
  runs: RunRecord[],
): string[] {
  return ACHIEVEMENTS.filter(
    (a) => progressOf(a, progress, runs) >= a.goal,
  ).map((a) => a.id);
}

/** Marks everything earned as seen and gives its reward decoration (shown at once); returns the same object when nothing is new. */
export function claimAchievements(
  progress: Progress,
  runs: RunRecord[],
): Progress {
  const fresh = earnedAchievements(progress, runs).filter(
    (id) => !progress.achievements.includes(id),
  );
  if (!fresh.length) return progress;
  const rewards = ACHIEVEMENTS.filter((a) => fresh.includes(a.id))
    .map((a) => a.reward)
    .filter(
      (d): d is RewardDecoration => !!d && !progress.decorations.includes(d),
    );
  return {
    ...progress,
    achievements: [...progress.achievements, ...fresh],
    decorations: [...progress.decorations, ...rewards],
    decorationsOn: [...progress.decorationsOn, ...rewards],
  };
}

/** The notice for Achievements just unlocked: the name when there is one, a count when several. */
export function unlockMessage(
  before: Progress,
  after: Progress,
  t: Translate,
): string {
  const ids = after.achievements.filter(
    (id) => !before.achievements.includes(id),
  );
  const one = ACHIEVEMENTS.find((a) => a.id === ids[0]);
  if (ids.length !== 1 || !one)
    return t("{n} Achievements unlocked.", { n: ids.length });
  const cat = CATS.find((c) => c.id === one.catId);
  return t("Achievement unlocked: {name}", {
    name: t(one.name, cat ? { name: t(cat.name) } : undefined),
  });
}
