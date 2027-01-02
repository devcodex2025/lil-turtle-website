import type { CarId } from "../core/cars";
import { stageNumber } from "../core/levels";
import { create } from "zustand";
import { isCurrentReplay, type Replay, type RunSummary } from "../core/replay";
import type { DeathCause } from "../core/types";
import { dressed, type Outfit, type CharacterId } from "../render/characters";
import { COIN_GOAL, clearedCourses, insertRecord, load, save, type RunRecord, type SaveData, type Settings } from "./storage";

export type Phase = "menu" | "running" | "cleared" | "paused" | "over";
export type Panel = "settings" | "leaderboard" | "riders" | "lessons" | null;

export interface FinishedRun extends RunSummary {
  cause: DeathCause;
  replay?: Replay;
  character: CharacterId;
  best: number;
  isBest: boolean;
  rank: number | null;
}

/** UI state only. Anything that changes every frame lives in the engine and is read there. */
interface GameState extends SaveData {
  preview: number;
  editingOutfit: boolean;
  phase: Phase;
  panel: Panel;
  ready: boolean;
  lastRun: FinishedRun | null;
  storageOk: boolean;
  setPhase(phase: Phase): void;
  setPanel(panel: Panel): void;
  setReady(): void;
  setCar(car: CarId): void;
  setCharacter(character: CharacterId): void;
  styleRider(patch: Partial<Outfit> | null): void;
  setSettings(patch: Partial<Settings>): void;
  finishRun(summary: RunSummary, cause: DeathCause, replay?: Replay): void;
  markSubmitted(replay: Replay): void;
  clearRecords(): void;
}

export const useGame = create<GameState>((set, get) => {
  const persist = () => {
    const { car, character, wardrobe, settings, goals, records, shareableBest, runs } = get();
    set({ storageOk: save({ version: 1, car, character, wardrobe, settings, goals, records, shareableBest, runs }) });
  };
  return {
    ...load(),
    preview: 0,
    editingOutfit: false,
    phase: "menu",
    panel: null,
    ready: false,
    lastRun: null,
    storageOk: true,
    setPhase: (phase) => set({ phase }),
    setPanel: (panel) => set({ panel }),
    setReady: () => set({ ready: true }),
    setCar: car => { set({car}); persist(); },
    setCharacter: (character) => {
      set({ character });
      persist();
    },
    styleRider: (patch) => {
      const { character, wardrobe } = get();
      const updated = { ...wardrobe };
      if (patch) {
        const {skin = "Original", hat, shades, moustache} = dressed(character,wardrobe);
        updated[character] = {skin,hat,shades,moustache,...patch};
      } else delete updated[character];
      set({wardrobe:updated});
      persist();
    },
    setSettings: (patch) => {
      set({ settings: { ...get().settings, ...patch } });
      persist();
    },
    finishRun: (summary, cause, replay) => {
      const { records, shareableBest, runs, character, goals } = get();
      const previousBest = records[0]?.score ?? 0;
      const run: RunRecord = { stage: stageNumber(summary.distance), score: summary.score, distance: summary.distance, coins: summary.coins, character, at: Date.now() };
      const next = insertRecord(records, run);
      const eligible = isCurrentReplay(replay) ? replay : undefined;
      const better = !shareableBest || run.score > shareableBest.score
        || (run.score === shareableBest.score && run.distance > shareableBest.distance);
      set({
        phase: "over",
        records: next.records,
        goals: eligible ? {
          coins:Math.min(COIN_GOAL,goals.coins+summary.coins),
          courses:Math.max(goals.courses,clearedCourses(summary.distance)),
        } : goals,
        shareableBest: eligible && better
          ? {score: run.score, distance: run.distance, character, replay: eligible}
          : shareableBest,
        runs: runs + 1,
        lastRun: { ...summary, cause, replay: eligible, character, best: Math.max(previousBest, summary.score), isBest: summary.score > previousBest, rank: next.rank },
      });
      persist();
    },
    markSubmitted: (replay) => {
      const { shareableBest } = get();
      if (shareableBest?.replay !== replay) return;
      set({ shareableBest: { ...shareableBest, submitted: true } });
      persist();
    },
    clearRecords: () => {
      set({ records: [], shareableBest: undefined });
      persist();
    },
  };
});
