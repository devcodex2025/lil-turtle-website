import { SIM_VERSION } from "./config";
import { Simulation, type RecordedInput } from "./simulation";

/** Everything needed to recompute a score from scratch. */
export interface Replay {
  version: number;
  seed: number;
  ticks: number;
  inputs: RecordedInput[];
}

export interface RunSummary {
  score: number;
  distance: number;
  coins: number;
  smashed: number;
  bestMultiplier: number;
}

export function summarize(sim: Simulation): RunSummary {
  return {
    score: Math.floor(sim.score),
    distance: Math.floor(sim.d),
    coins: sim.coins,
    smashed: sim.smashed,
    bestMultiplier: sim.bestMultiplier,
  };
}

export function toReplay(sim: Simulation): Replay {
  return { version: SIM_VERSION, seed: sim.seed, ticks: sim.tick, inputs: sim.inputs.slice() };
}

export type ReplayVerdict = { ok: true; summary: RunSummary } | { ok: false; reason: string };

const MAX_TICKS = 60 * 60 * 60; // one hour
const ACTIONS = new Set(["left", "right", "jump", "slide", "turbo"]);

// A lightweight format check for local saves. Only verifyReplay establishes a score.
export function isCurrentReplay(value: unknown): value is Replay {
  const r = value as Replay | undefined;
  return r?.version === SIM_VERSION && Number.isInteger(r.seed) && r.seed >= 0 && r.seed <= 0xffffffff
    && Number.isInteger(r.ticks) && r.ticks >= 1 && r.ticks <= MAX_TICKS
    && Array.isArray(r.inputs) && r.inputs.length <= 12000
    && r.inputs.every((input, i) => Array.isArray(input) && input.length === 2
      && Number.isSafeInteger(input[0]) && input[0] >= 0 && input[0] < r.ticks
      && (!i || input[0] >= r.inputs[i-1][0]) && ACTIONS.has(input[1]));
}

/**
 * Recomputes a run from its inputs. The leaderboard server ranks
 * `summary.score` from here and ignores any score the client claims.
 */
export function verifyReplay(replay: Replay): ReplayVerdict {
  if (!isCurrentReplay(replay)) return { ok: false, reason: "invalid or incompatible replay" };

  const sim = new Simulation(replay.seed);
  let next = 0;
  while (sim.tick < replay.ticks) {
    while (next < replay.inputs.length && replay.inputs[next][0] === sim.tick) {
      const action = replay.inputs[next++][1];
      if (!ACTIONS.has(action)) return { ok: false, reason: "unknown action" };
      sim.input(action);
    }
    const before = sim.tick;
    sim.step();
    sim.events.length = 0;
    // A dead simulation stops ticking: the claimed run outlived itself.
    if (sim.dead && sim.tick < replay.ticks) return { ok: false, reason: "run ended early" };
    if (sim.tick === before) return { ok: false, reason: "stalled" };
  }
  if (next !== replay.inputs.length) return { ok: false, reason: "inputs out of order" };
  if (!sim.dead) return { ok: false, reason: "run did not finish" };
  return { ok: true, summary: summarize(sim) };
}
