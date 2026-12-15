/**
 * Each Companion has a basic attack (its first ability) and a skill pool (the
 * rest). Two are free, the others are bought; the player equips two.
 */
import { type Cat, type Progress } from "./model";
import { CATS, SKILL_PRICE } from "./data";

export const skillPool = (cat: Cat) => cat.abilities.slice(1);

export const ownsSkill = (progress: Progress, cat: Cat, id: string) =>
  cat.free.includes(id) || progress.boughtSkills.includes(id);

export const equippedSkills = (
  progress: Progress,
  cat: Cat,
): readonly string[] => progress.skills[cat.id] ?? cat.free;

const forSale = (id: unknown): id is string =>
  CATS.some(
    (c) =>
      skillPool(c).some((a) => a.id === id) && !c.free.includes(id as string),
  );

/** Unlocks a locked skill; anything refused changes nothing. */
export function buySkill(progress: Progress, id: string): Progress {
  if (
    !forSale(id) ||
    progress.boughtSkills.includes(id) ||
    progress.fishbones < SKILL_PRICE
  )
    return progress;
  return {
    ...progress,
    fishbones: progress.fishbones - SKILL_PRICE,
    boughtSkills: [...progress.boughtSkills, id],
  };
}

/** Puts an owned skill where an equipped one was, so a cat always has two. */
export function equipSkill(
  progress: Progress,
  catId: string,
  id: string,
  replacing: string,
): Progress {
  const cat = CATS.find((c) => c.id === catId);
  if (!cat) return progress;
  const equipped = equippedSkills(progress, cat);
  if (
    !skillPool(cat).some((a) => a.id === id) ||
    !ownsSkill(progress, cat, id) ||
    equipped.includes(id) ||
    !equipped.includes(replacing)
  )
    return progress;
  return {
    ...progress,
    skills: {
      ...progress.skills,
      [catId]: equipped.map((x) => (x === replacing ? id : x)),
    },
  };
}

/** The usable skill entries of a save; bad ones are dropped, never a reset. */
export function readSkills(
  raw: Partial<Progress>,
): Pick<Progress, "boughtSkills" | "skills"> {
  const boughtSkills = Array.isArray(raw.boughtSkills)
    ? [...new Set(raw.boughtSkills.filter(forSale))]
    : [];
  const owned = { boughtSkills } as Progress;
  const skills = Object.fromEntries(
    CATS.flatMap((cat) => {
      const ids: unknown = raw.skills?.[cat.id];
      const usable =
        Array.isArray(ids) &&
        ids.length === 2 &&
        ids[0] !== ids[1] &&
        ids.every(
          (id) =>
            skillPool(cat).some((a) => a.id === id) &&
            ownsSkill(owned, cat, id as string),
        );
      return usable ? [[cat.id, [...(ids as string[])]]] : [];
    }),
  );
  return { boughtSkills, skills };
}
