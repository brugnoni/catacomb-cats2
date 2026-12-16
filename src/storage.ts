import {
  CATS,
  DIFFICULTIES,
  initialProgress,
  readProgress,
  type Difficulty,
  type Progress,
} from "./game";

declare global {
  interface Window {
    /** Optional fixed seed so browser tests get reproducible enemy marks. */
    __CATACOMB_SEED__?: number;
    /** Browser tests: false skips the Relic offers. */
    __CATACOMB_RELICS__?: boolean;
    __CATACOMB_BOONS__?: boolean;
    /** Browser tests: Gear already in the Run bag. */
    __CATACOMB_GEAR__?: string[];
    /** Browser tests: Run gold at the start. */
    __CATACOMB_GOLD__?: number;
    /** Browser tests: false plays without the Run map. */
    __CATACOMB_MAP__?: boolean;
    /** Browser tests: "off" disables critical hits, a number fixes the chance. */
    __CATACOMB_CRIT__?: "off" | number;
    /** Browser tests: removes the pauses of the battle animations. */
    __CATACOMB_FAST__?: boolean;
  }
}
/** A battle pause in milliseconds; zero when browser tests ask for speed. */
export const pace = (ms: number) => (window.__CATACOMB_FAST__ ? 0 : ms);
export const runSeed = () =>
  window.__CATACOMB_SEED__ ?? crypto.getRandomValues(new Uint32Array(1))[0]!;
export const runCrit = () => window.__CATACOMB_CRIT__ ?? "on";
export const runBoons = () => window.__CATACOMB_BOONS__ ?? true;
export const runRelics = () => window.__CATACOMB_RELICS__ ?? true;
export const runGold = () => window.__CATACOMB_GOLD__ ?? 0;
export const runGear = () => window.__CATACOMB_GEAR__ ?? [];
export const runMap = () => window.__CATACOMB_MAP__ ?? true;
export const SAVE_KEY = "catacomb-cats2.progress.v1";
/** The last save the game could not read, kept before a fresh one replaces it. */
export const BACKUP_KEY = "catacomb-cats2.progress.backup";
export const PARTY_KEY = "catacomb-cats2.party";
export const EXPEDITION_KEY = "catacomb-cats2.expedition";
const defaultParty = () => CATS.slice(0, 3).map((cat) => cat.id);
/** The last chosen party, or the default when nothing valid was saved. */
export function loadParty(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(PARTY_KEY) ?? "null");
    if (
      Array.isArray(raw) &&
      raw.length <= 3 &&
      new Set(raw).size === raw.length &&
      raw.every((id) => CATS.some((cat) => cat.id === id))
    )
      return raw as string[];
  } catch {
    /* Fall back to the default party. */
  }
  return defaultParty();
}
export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    const saved = readProgress(raw);
    if (saved) return saved;
    if (raw !== null) localStorage.setItem(BACKUP_KEY, raw);
  } catch {
    /* Start fresh when storage is unavailable. */
  }
  return initialProgress();
}
/** Finished Runs, for tuning difficulty. It never leaves this browser. */
export const RUNS_KEY = "catacomb-cats2.runs";
export interface RunRecord {
  id: string;
  expedition: string;
  party: string[];
  /** Room where the Run ended, from 0. */
  room: number;
  won: boolean;
  /** The two equipped skills of each Companion. Missing in records from before. */
  skills?: Record<string, string[]>;
  difficulty?: Difficulty;
  /** Records from before the Run map: per Room played, was it the dangerous path. */
  paths?: boolean[];
  /** Per Room played with a map: the node kind taken ("elite" or a stop). */
  route?: string[];
  /** Per Campfire reached: "rest" or "study". Absent in older records. */
  camps?: string[];
  /** Per Event met: "event:choice". Absent in older records. */
  events?: string[];
  /** Per Room played: the rounds it took. */
  rounds?: number[];
  /** Did any Companion fall. Absent in older records, which count as unknown. */
  fell?: boolean;
}
const isList = (x: unknown, ok: (v: unknown) => boolean) =>
  Array.isArray(x) && x.every(ok);
const isText = (x: unknown) => typeof x === "string";
const isRecord = (x: unknown): x is RunRecord => {
  const r = x as RunRecord | null;
  return (
    isText(r?.id) &&
    isText(r!.expedition) &&
    isList(r!.party, isText) &&
    Number.isInteger(r!.room) &&
    typeof r!.won === "boolean" &&
    // The fields added later may be absent, never malformed.
    (r!.fell === undefined || typeof r!.fell === "boolean") &&
    (r!.skills === undefined ||
      (typeof r!.skills === "object" &&
        r!.skills !== null &&
        Object.values(r!.skills).every((ids) => isList(ids, isText)))) &&
    (r!.difficulty === undefined || DIFFICULTIES.includes(r!.difficulty)) &&
    (r!.paths === undefined ||
      isList(r!.paths, (v) => typeof v === "boolean")) &&
    (r!.route === undefined || isList(r!.route, isText)) &&
    (r!.camps === undefined || isList(r!.camps, isText)) &&
    (r!.events === undefined || isList(r!.events, isText)) &&
    (r!.rounds === undefined || isList(r!.rounds, Number.isInteger))
  );
};
const records = (x: unknown) => (Array.isArray(x) ? x.filter(isRecord) : []);
export function loadRunLog(): RunRecord[] {
  try {
    return records(JSON.parse(localStorage.getItem(RUNS_KEY) ?? "[]"));
  } catch {
    return [];
  }
}
export function storeRunLog(log: RunRecord[]) {
  try {
    // shortcut: keeps the last 1000 Runs; raise it if older history matters.
    localStorage.setItem(RUNS_KEY, JSON.stringify(log.slice(-1000)));
  } catch {
    /* The record is only a convenience; the progress is what matters. */
  }
}
/** Adds a won or lost Run to the record, once. */
export function recordRun(run: {
  id: string;
  expedition: string;
  party: { id: string; abilities: { id: string }[] }[];
  room: number;
  status: string;
  difficulty: Difficulty;
  route: string[];
  camps?: string[];
  tales?: string[];
  rounds: number[];
  fell?: true;
}) {
  if (run.status !== "victory" && run.status !== "defeat") return;
  const log = loadRunLog();
  if (log.some((r) => r.id === run.id)) return;
  storeRunLog([
    ...log,
    {
      id: run.id,
      expedition: run.expedition,
      party: run.party.map((u) => u.id),
      room: run.room,
      won: run.status === "victory",
      // The first ability is the basic attack every Companion carries.
      skills: Object.fromEntries(
        run.party.map((u) => [u.id, u.abilities.slice(1).map((a) => a.id)]),
      ),
      difficulty: run.difficulty,
      route: run.route,
      camps: run.camps,
      events: run.tales,
      rounds: run.rounds,
      fell: run.fell ?? false,
    },
  ]);
}
/** The downloadable save file: the progress plus the run record. */
export const exportSave = (progress: Progress) =>
  JSON.stringify({ ...progress, runs: loadRunLog() });
/** What a save file holds, or null when its progress cannot be trusted. */
export function importSave(raw: string) {
  const progress = readProgress(raw);
  if (!progress) return null;
  const { runs } = JSON.parse(raw) as { runs?: unknown };
  // Only a real list replaces the record: anything else would wipe the history.
  return { progress, runs: Array.isArray(runs) ? records(runs) : null };
}
