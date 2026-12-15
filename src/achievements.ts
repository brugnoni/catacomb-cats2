import { CATS, type Difficulty, type Progress } from "./game";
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

/** The Catacombs Achievements: data only, so a new one needs no engine change. */
export const ACHIEVEMENTS: readonly Achievement[] = [
  {
    id: "first-win",
    name: "First victory",
    description: "Win a Run.",
    goal: 1,
    progressOf: (f) => won(f).length,
  },
  {
    id: "five-wins",
    name: "Seasoned explorers",
    description: "Win 5 Runs.",
    goal: 5,
    progressOf: (f) => won(f).length,
  },
  {
    id: "ten-wins",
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
    name: "Hard-boiled",
    description: "Win a Run on Hard.",
    goal: 1,
    progressOf: wonOn("hard"),
  },
  {
    id: "nightmare-win",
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
    id: "interior-decorator",
    name: "Interior decorator",
    description: "Buy all 6 camp decorations.",
    goal: 6,
    progressOf: ({ progress }) => progress.decorations.length,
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
    name: "Expedition veteran",
    description: "Win 3 times in the Catacombs.",
    goal: 3,
    progressOf: ({ progress }) =>
      progress.expeditionWins[EXPEDITIONS[0]!.id] ?? 0,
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

/** The ids of every Achievement earned so far; it only grows as Runs and purchases add up. */
export function earnedAchievements(
  progress: Progress,
  runs: RunRecord[],
): string[] {
  return ACHIEVEMENTS.filter(
    (a) => progressOf(a, progress, runs) >= a.goal,
  ).map((a) => a.id);
}

/** Marks everything earned as seen; returns the same object when nothing is new. */
export function claimAchievements(
  progress: Progress,
  runs: RunRecord[],
): Progress {
  const fresh = earnedAchievements(progress, runs).filter(
    (id) => !progress.achievements.includes(id),
  );
  return fresh.length
    ? { ...progress, achievements: [...progress.achievements, ...fresh] }
    : progress;
}
