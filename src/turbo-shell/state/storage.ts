import { CARS, carById, type CarId } from "../core/cars";
import { isCurrentReplay, type Replay } from "../core/replay";
import { LEVELS } from "../core/levels";
import { characterById, isCharacterId, readWardrobe, type Wardrobe, type CharacterId } from "../render/characters";
import { guessQuality, type QualityName } from "../render/quality";

export interface Settings {
  quality: QualityName;
  /** 0.5–1 render scale on top of the preset. */
  resolution: number;
  adaptive: boolean;
  music: number;
  sfx: number;
  reducedMotion: boolean;
  showStats: boolean;
}
export interface RunRecord {
  stage: number;
  score: number;
  distance: number;
  coins: number;
  character: CharacterId;
  /** Unix ms. */
  at: number;
}
export interface ShareableRun {
  score: number;
  distance: number;
  character: CharacterId;
  replay: Replay;
  submitted?: boolean;
}

export const COIN_GOAL = 2500;
export const clearedCourses = (distance:number) => LEVELS.filter(level=>distance>=level.end).length;

export interface SaveData {
  car: CarId;
  goals: { coins:number; courses:number };
  version: 1;
  wardrobe: Wardrobe;
  character: CharacterId;
  settings: Settings;
  /** Best first, at most MAX_RECORDS. This device only. */
  records: RunRecord[];
  /** Kept independently so ten higher scores from an older version cannot displace it. */
  shareableBest?: ShareableRun;
  runs: number;
}

export const SAVE_KEY = "lil-turtle:turbo-shell:v1";
export const MAX_RECORDS = 10;

export function defaultSave(): SaveData {
  const reduced = typeof window !== "undefined" && (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  return {
    version: 1,
    car: CARS[0].id,
    character: "mini-1",
    wardrobe: {},
    settings: { quality: guessQuality(), resolution: 1, adaptive: true, music: 0.5, sfx: 0.8, reducedMotion: reduced, showStats: false },
    goals: { coins:0, courses:0 },
    records: [],
    shareableBest: undefined,
    runs: 0,
  };
}

const num = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

// Local runs before the five-minute courses only saved distance.
const previousFinishes = [300,700,1300,2000,3000,4200,5600];

/** Accepts anything (old, corrupt or hand-edited) and always returns valid data. */
export function sanitize(raw: unknown): SaveData {
  const base = defaultSave(), o = obj(raw), s = obj(o.settings);
  const best = obj(o.shareableBest);
  const goals = obj(o.goals);
  const shareableBest = typeof best.score === "number" && Number.isSafeInteger(best.score) && best.score >= 0
    && typeof best.distance === "number" && Number.isSafeInteger(best.distance) && best.distance >= 0
    && isCharacterId(best.character) && isCurrentReplay(best.replay)
    ? { score: best.score, distance: best.distance, character: best.character,
        replay: best.replay, submitted: best.submitted === true }
    : undefined;
  const records = (Array.isArray(o.records) ? o.records : [])
    .map(obj)
    .filter((r) => [r.score, r.distance, r.coins].every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0))
    .map((r) => ({
      stage: typeof r.stage === "number" && Number.isInteger(r.stage) && r.stage >= 0 && r.stage <= LEVELS.length
        ? r.stage : previousFinishes.findIndex(end => (r.distance as number) < end) + 1,
      score: Math.floor(r.score as number), distance: Math.floor(r.distance as number), coins: Math.floor(r.coins as number),
      character: characterById(r.character).id, at: num(r.at, 0, 8.64e15, 0),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_RECORDS);
  return {
    version: 1,
    car: carById(o.car).id,
    character: characterById(o.character).id,
    wardrobe: readWardrobe(o.wardrobe),
    settings: {
      quality: (["low", "medium", "high", "ultra"] as const).find((q) => q === s.quality) ?? base.settings.quality,
      resolution: num(s.resolution, 0.5, 1, base.settings.resolution),
      adaptive: bool(s.adaptive, base.settings.adaptive),
      music: num(s.music, 0, 1, base.settings.music),
      sfx: num(s.sfx, 0, 1, base.settings.sfx),
      reducedMotion: bool(s.reducedMotion, base.settings.reducedMotion),
      showStats: bool(s.showStats, base.settings.showStats),
    },
    // Old leaderboards are a top ten, not a lifetime tally.
    goals: {
      coins: Math.floor(num(goals.coins,0,COIN_GOAL,0)),
      courses: Math.floor(num(goals.courses,0,LEVELS.length,0)),
    },
    records,
    shareableBest,
    runs: Math.floor(num(o.runs, 0, 1e9, 0)),
  };
}

type Store = Pick<Storage, "getItem" | "setItem">;
function browserStore(): Store | null {
  try {
    return window.localStorage;
  } catch {
    return null; // blocked by privacy settings
  }
}

export function load(store: Store | null = browserStore()): SaveData {
  try {
    const text = store?.getItem(SAVE_KEY);
    return text ? sanitize(JSON.parse(text)) : defaultSave();
  } catch {
    return defaultSave();
  }
}

/** Returns false when nothing could be written; the game then keeps state in memory. */
export function save(data: SaveData, store: Store | null = browserStore()): boolean {
  try {
    if (!store) return false;
    store.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function insertRecord(records: readonly RunRecord[], run: RunRecord): { records: RunRecord[]; rank: number | null } {
  const next = [...records, run].sort((a, b) => b.score - a.score || a.at - b.at).slice(0, MAX_RECORDS);
  const rank = next.indexOf(run);
  return { records: next, rank: rank < 0 ? null : rank + 1 };
}
