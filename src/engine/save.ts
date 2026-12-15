import { DEFEAT_GOLD_PCT, EXPEDITIONS, roomReward } from "../expeditions";
import { DIFFICULTIES } from "../progression";
import { type Progress, type Run } from "./model";
import { CATS, ITEMS, SKINS, initialProgress } from "./data";
import { readSkills } from "./skills";

/**
 * Gold a finished Run pays: all it carries on victory, a share of the cleared
 * Rooms' gold (not of drops) on defeat, nothing while unfinished.
 */
export function runPayout(run: Run): number {
  if (run.status === "victory") return run.gold;
  if (run.status !== "defeat") return 0;
  // On defeat, run.room is the Room that was lost, so those before it were cleared.
  let cleared = 0;
  for (let room = 0; room < run.room; room++)
    cleared += roomReward(room, run.expedition, run.difficulty).gold;
  return Math.floor((cleared * DEFEAT_GOLD_PCT) / 100);
}

export function claimRewards(progress: Progress, run: Run): Progress {
  const gold = runPayout(run);
  const won = run.status === "victory";
  if ((!won && !gold) || progress.claimedRuns.includes(run.id)) return progress;
  const claimed = {
    ...progress,
    claimedRuns: [...progress.claimedRuns, run.id].slice(-100),
    gold: progress.gold + gold,
  };
  if (!won) return claimed;
  return {
    ...claimed,
    unlockedDifficulty: Math.max(
      progress.unlockedDifficulty,
      Math.min(
        DIFFICULTIES.length - 1,
        DIFFICULTIES.indexOf(run.difficulty) + 1,
      ),
    ),
    inventory: [...new Set([...progress.inventory, ...run.items])],
    expeditionWins: {
      ...progress.expeditionWins,
      [run.expedition]: (progress.expeditionWins[run.expedition] ?? 0) + 1,
    },
  };
}

/** Keeps the Expedition's loot seed, taking `fresh` when it has none. */
export function holdLootSeed(
  progress: Progress,
  expedition: string,
  fresh: number,
): Progress {
  if (progress.lootSeeds?.[expedition] !== undefined) return progress;
  return {
    ...progress,
    lootSeeds: { ...progress.lootSeeds, [expedition]: fresh },
  };
}

/** A won or lost Run frees its Expedition's loot seed; anything else keeps it. */
export function releaseLootSeed(progress: Progress, run: Run): Progress {
  if (run.status !== "victory" && run.status !== "defeat") return progress;
  if (progress.lootSeeds?.[run.expedition] === undefined) return progress;
  const lootSeeds = { ...progress.lootSeeds };
  delete lootSeeds[run.expedition];
  return { ...progress, lootSeeds };
}

/** The usable loot seeds of a save; bad entries are dropped, never a reset. */
function readLootSeeds(raw: unknown): Pick<Progress, "lootSeeds"> {
  const entries = Object.entries(
    raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {},
  ).filter(
    ([id, n]) =>
      EXPEDITIONS.some((e) => e.id === id) &&
      Number.isInteger(n) &&
      (n as number) >= 0 &&
      (n as number) < 2 ** 32,
  );
  return entries.length
    ? { lootSeeds: Object.fromEntries(entries) as Record<string, number> }
    : {};
}

export const LAMP_BOOST_MAX = 5;
const LAMP_BOOST = 1000;

/** Burrow lantern easter egg: a testing shortcut worth up to 5000 gold in total. */
export function lampBoost(progress: Progress): Progress {
  if (progress.lampBoosts >= LAMP_BOOST_MAX) return progress;
  return {
    ...progress,
    gold: progress.gold + LAMP_BOOST,
    lampBoosts: progress.lampBoosts + 1,
  };
}

export function equip(
  progress: Progress,
  catId: string,
  itemId: string,
): Progress {
  if (!CATS.some((c) => c.id === catId)) return progress;
  const equipment = { ...progress.equipment };
  if (itemId === "") {
    delete equipment[catId];
    return { ...progress, equipment };
  }
  if (!progress.inventory.includes(itemId)) return progress;
  for (const id of Object.keys(equipment))
    if (equipment[id] === itemId) delete equipment[id];
  equipment[catId] = itemId;
  return { ...progress, equipment };
}

/** Wears Skin 1 or 2, or the original with 0; an unknown Companion or Skin changes nothing. */
export function setSkin(
  progress: Progress,
  catId: string,
  skin: number,
): Progress {
  if (!(catId in SKINS) || ![0, 1, 2].includes(skin)) return progress;
  const skins = { ...progress.skins };
  if (skin === 0) delete skins[catId];
  else skins[catId] = skin;
  return { ...progress, skins };
}

/** The save in raw, or null when there is none or it cannot be trusted. */
export function readProgress(raw: string | null): Progress | null {
  try {
    const parsed: unknown = JSON.parse(raw ?? "null");
    if (!parsed || typeof parsed !== "object") return null;
    const x = parsed as Progress;
    const num = (n: unknown) =>
      typeof n === "number" &&
      Number.isSafeInteger(n) &&
      n >= 0 &&
      n <= 1000000;
    if (
      // Version 2 saves migrate: nothing in them changes, they are rewritten as 3.
      ((x.version as number) !== 2 && (x.version as number) !== 3) ||
      !Array.isArray(x.claimedRuns) ||
      x.claimedRuns.length > 100 ||
      x.claimedRuns.some((id) => typeof id !== "string" || id.length > 100) ||
      Array.isArray(x.equipment) ||
      !num(x.gold) ||
      !x.equipment ||
      typeof x.equipment !== "object" ||
      !Array.isArray(x.inventory) ||
      x.inventory.some((i) => !ITEMS.includes(i)) ||
      Object.keys(x.equipment).some(
        (id) =>
          !CATS.some((c) => c.id === id) ||
          !x.inventory.includes(x.equipment[id]!),
      ) ||
      new Set(Object.values(x.equipment)).size !==
        Object.values(x.equipment).length ||
      !x.expeditionWins ||
      typeof x.expeditionWins !== "object" ||
      Array.isArray(x.expeditionWins) ||
      // Ids from a newer build are ignored below, not a reason to reset the save.
      Object.entries(x.expeditionWins).some(
        ([id, n]) => EXPEDITIONS.some((e) => e.id === id) && !num(n),
      ) ||
      (x.lampBoosts !== undefined && !num(x.lampBoosts))
    )
      return null;
    return {
      version: 3,
      gold: x.gold,
      equipment: { ...x.equipment },
      inventory: [...new Set(x.inventory)],
      claimedRuns: [...x.claimedRuns],
      expeditionWins: Object.fromEntries(
        Object.entries(x.expeditionWins).filter(([id]) =>
          EXPEDITIONS.some((e) => e.id === id),
        ),
      ),
      lampBoosts: Math.min(LAMP_BOOST_MAX, x.lampBoosts ?? 0),
      unlockedDifficulty:
        Number.isInteger(x.unlockedDifficulty) &&
        x.unlockedDifficulty >= 0 &&
        x.unlockedDifficulty < DIFFICULTIES.length
          ? x.unlockedDifficulty
          : 0,
      ...readLootSeeds(x.lootSeeds),
      ...readSkills(x),
      // Older saves have no Skins; bad entries are dropped instead of resetting the save.
      skins: Object.fromEntries(
        Object.entries(
          x.skins && typeof x.skins === "object" && !Array.isArray(x.skins)
            ? x.skins
            : {},
        ).filter(([id, n]) => id in SKINS && (n === 1 || n === 2)),
      ),
    };
  } catch {
    return null;
  }
}

export function parseProgress(raw: string | null): Progress {
  return readProgress(raw) ?? initialProgress();
}
