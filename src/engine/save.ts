import { DEFEAT_FISHBONES_PCT, EXPEDITIONS, roomReward } from "../expeditions";
import { DIFFICULTIES } from "../progression";
import { type Progress, type Run } from "./model";
import { GEAR, GEAR_IDS, GOLDEN_SKIN, SKINS, initialProgress } from "./data";
import { readSkills } from "./skills";
import { RELICS } from "./relics";
import {
  DECORATION_PRICE,
  REWARD_DECORATIONS,
  SERVICE_PRICE,
  skinKey,
  skinOwned,
} from "./shop";

/**
 * Fishbones a finished Run pays: all it carries on victory, a share of the cleared
 * Rooms' Fishbones (not of drops) on defeat, nothing while unfinished.
 */
export function runPayout(run: Run): number {
  if (run.status === "victory") return run.fishbones;
  if (run.status !== "defeat") return 0;
  // On defeat, run.room is the Room that was lost, so those before it were cleared.
  let cleared = 0;
  for (let room = 0; room < run.room; room++)
    cleared += roomReward(room, run.expedition, run.difficulty).fishbones;
  return Math.floor((cleared * DEFEAT_FISHBONES_PCT) / 100) + run.keptFishbones;
}

export function claimRewards(progress: Progress, run: Run): Progress {
  const won = run.status === "victory";
  // The ending of the story pays once, on the Expedition's first win.
  const ending = EXPEDITIONS.find((e) => e.id === run.expedition)?.ending;
  const bonus =
    won && ending && !(progress.expeditionWins[run.expedition] ?? 0)
      ? ending.fishbones
      : 0;
  const fishbones = runPayout(run) + bonus;
  if ((!won && !fishbones) || progress.claimedRuns.includes(run.id))
    return progress;
  const claimed = {
    ...progress,
    claimedRuns: [...progress.claimedRuns, run.id].slice(-100),
    fishbones: progress.fishbones + fishbones,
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

/** Burrow lantern easter egg: a testing shortcut worth up to 5000 Fishbones in total. */
export function lampBoost(progress: Progress): Progress {
  if (progress.lampBoosts >= LAMP_BOOST_MAX) return progress;
  return {
    ...progress,
    fishbones: progress.fishbones + LAMP_BOOST,
    lampBoosts: progress.lampBoosts + 1,
  };
}

/** Wears Skin 1 or 2 once bought, or the original with 0; an unknown Companion or a Skin not owned changes nothing. */
export function setSkin(
  progress: Progress,
  catId: string,
  skin: number,
): Progress {
  if (
    !(catId in SKINS) ||
    ![0, 1, 2, GOLDEN_SKIN].includes(skin) ||
    !skinOwned(progress, catId, skin)
  )
    return progress;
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
    const x = parsed as Progress & { inventory?: string[]; gold?: number };
    // Version 5 renamed the permanent gold to Fishbones, one for one.
    const fishbones = (x.version as number) < 5 ? x.gold : x.fishbones;
    // Version 4 replaced Trinkets with Gear: the ones owned are unlocked, who wore what is dropped.
    const owned = (x.version as number) >= 4 ? x.unlockedGear : x.inventory;
    const lockedRelics = Object.keys(RELICS).filter((n) => RELICS[n]!.locked);
    const relics = Array.isArray(x.unlockedRelics) ? x.unlockedRelics : [];
    const services = Array.isArray(x.services) ? x.services : [];
    const num = (n: unknown) =>
      typeof n === "number" &&
      Number.isSafeInteger(n) &&
      n >= 0 &&
      n <= 1000000;
    if (
      // Older saves migrate (see below) and are rewritten as 8.
      ![2, 3, 4, 5, 6, 7, 8].includes(x.version as number) ||
      !Array.isArray(x.claimedRuns) ||
      x.claimedRuns.length > 100 ||
      x.claimedRuns.some((id) => typeof id !== "string" || id.length > 100) ||
      !num(fishbones) ||
      !Array.isArray(owned) ||
      owned.some((i) => !GEAR_IDS.includes(i)) ||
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
    const skins = Object.fromEntries(
      Object.entries(
        x.skins && typeof x.skins === "object" && !Array.isArray(x.skins)
          ? x.skins
          : {},
      ).filter(
        ([id, n]) =>
          id in SKINS &&
          (n === 1 ||
            n === 2 ||
            // The Gilded Skin stays worn only while The Final Hall has a win.
            (n === GOLDEN_SKIN &&
              Number((x.expeditionWins as Record<string, number>)?.hall) > 0)),
      ),
    ) as Record<string, number>;
    const strings = (v: unknown): string[] =>
      Array.isArray(v) ? v.filter((s) => typeof s === "string") : [];
    // Version 7 made Skins a purchase: the ones already worn stay unlocked.
    const unlockedSkins = new Set([
      ...Object.entries(skins).map(([id, n]) => skinKey(id, n)),
      ...strings(x.unlockedSkins).filter((k) => {
        const [id, n] = k.split(":");
        return id! in SKINS && (n === "1" || n === "2");
      }),
    ]);
    const decorations = [
      ...new Set(
        strings(x.decorations).filter(
          (d) =>
            d in DECORATION_PRICE ||
            (REWARD_DECORATIONS as readonly string[]).includes(d),
        ),
      ),
    ];
    return {
      version: 8,
      fishbones: fishbones as number,
      unlockedGear: [...new Set(owned)],
      // Version 6 added the camp shop; bad entries are dropped, never a reset.
      unlockedRelics: [
        ...new Set(relics.filter((n) => lockedRelics.includes(n))),
      ],
      services: [
        ...new Set(services.filter((s) => s in SERVICE_PRICE)),
      ] as string[],
      ...(typeof x.satchelGear === "string" &&
      GEAR[x.satchelGear]?.rarity === "common" &&
      GEAR[x.satchelGear]!.expedition === "catacombs" &&
      (GEAR[x.satchelGear]!.starter || owned.includes(x.satchelGear))
        ? { satchelGear: x.satchelGear }
        : {}),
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
      skins,
      unlockedSkins: [...unlockedSkins],
      decorations,
      decorationsOn: strings(x.decorationsOn).filter((d) =>
        decorations.includes(d),
      ),
      // Version 8 added Achievements; ids from a newer build are kept out, never a reset.
      achievements: [...new Set(strings(x.achievements))].slice(0, 200),
    };
  } catch {
    return null;
  }
}

export function parseProgress(raw: string | null): Progress {
  return readProgress(raw) ?? initialProgress();
}
