import { create } from "zustand";
import type { RunSummary } from "../core/replay";
import type { DeathCause } from "../core/types";
import type { CharacterId } from "../render/characters";
import { insertRecord, load, save, type RunRecord, type SaveData, type Settings } from "./storage";

export type Phase = "menu" | "running" | "cleared" | "paused" | "over";
export type Panel = "settings" | "leaderboard" | "riders" | null;

export interface FinishedRun extends RunSummary {
  cause: DeathCause;
  best: number;
  isBest: boolean;
  rank: number | null;
}

/** UI state only. Anything that changes every frame lives in the engine and is read there. */
interface GameState extends SaveData {
  preview: number;
  phase: Phase;
  panel: Panel;
  ready: boolean;
  lastRun: FinishedRun | null;
  storageOk: boolean;
  setPhase(phase: Phase): void;
  setPanel(panel: Panel): void;
  setReady(): void;
  setCharacter(character: CharacterId): void;
  setSettings(patch: Partial<Settings>): void;
  finishRun(summary: RunSummary, cause: DeathCause): void;
  clearRecords(): void;
}

export const useGame = create<GameState>((set, get) => {
  const persist = () => {
    const { character, settings, records, runs } = get();
    set({ storageOk: save({ version: 1, character, settings, records, runs }) });
  };
  return {
    ...load(),
    preview: 0,
    phase: "menu",
    panel: null,
    ready: false,
    lastRun: null,
    storageOk: true,
    setPhase: (phase) => set({ phase }),
    setPanel: (panel) => set({ panel }),
    setReady: () => set({ ready: true }),
    setCharacter: (character) => {
      set({ character });
      persist();
    },
    setSettings: (patch) => {
      set({ settings: { ...get().settings, ...patch } });
      persist();
    },
    finishRun: (summary, cause) => {
      const { records, runs, character } = get();
      const previousBest = records[0]?.score ?? 0;
      const run: RunRecord = { score: summary.score, distance: summary.distance, coins: summary.coins, character, at: Date.now() };
      const next = insertRecord(records, run);
      set({
        phase: "over",
        records: next.records,
        runs: runs + 1,
        lastRun: { ...summary, cause, best: Math.max(previousBest, summary.score), isBest: summary.score > previousBest, rank: next.rank },
      });
      persist();
    },
    clearRecords: () => {
      set({ records: [] });
      persist();
    },
  };
});
