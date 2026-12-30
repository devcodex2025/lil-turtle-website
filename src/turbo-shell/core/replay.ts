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

/**
 * Recomputes a run from its inputs. A future leaderboard server must rank
 * `summary.score` from here and ignore any score the client claims.
 */
export function verifyReplay(replay: Replay): ReplayVerdict {
  if (replay.version !== SIM_VERSION) return { ok: false, reason: "version mismatch" };
  if (!Number.isInteger(replay.seed) || !Number.isInteger(replay.ticks)) return { ok: false, reason: "malformed" };
  if (replay.ticks < 1 || replay.ticks > MAX_TICKS) return { ok: false, reason: "implausible length" };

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

