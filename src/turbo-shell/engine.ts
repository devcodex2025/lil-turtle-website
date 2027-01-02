import { FINISH, type FLIGHT, type LAGOON, type NOEL, type SKYLINE, type CIRCUIT, type REEF, PEAKS, levelAt } from "./core/levels";
import { Autopilot } from "./core/autopilot";
import { CONFIG } from "./core/config";
import { summarize, toReplay } from "./core/replay";
import { randomSeed } from "./core/rng";
import { Simulation } from "./core/simulation";
import type { Action, GameEvent } from "./core/types";
import { useGame } from "./state/store";

type Listener = (events: readonly GameEvent[], sim: Simulation) => void;

/** How long the crash plays out before the results appear. */
const CRASH_TIME = 1.15;

/**
 * Owns the simulation and the clock. Rendering calls `frame()` once per displayed
 * frame and reads interpolated values back; React is only told about phase changes.
 */
export class Engine {
  sim: Simulation;
  /** Interpolated values for this frame. */
  distance = 0;
  x = 0;
  y = 0;
  /** Metres the world moved since the previous frame. */
  travelled = 0;
  /** Seconds of un-paused time. */
  time = 0;
  practice: typeof FLIGHT | typeof LAGOON | typeof NOEL | typeof SKYLINE | typeof CIRCUIT | typeof REEF | typeof PEAKS | null = null;
  autopilot: Autopilot | null = null;

  private accumulator = 0;
  private crash = 0;
  private ease = 1;
  private fixedSeed: number | null = null;
  private readonly listeners = new Set<Listener>();

  constructor(options: { seed?: number | null; autopilot?: boolean } = {}) {
    this.fixedSeed = options.seed ?? null;
    if (options.autopilot) this.autopilot = new Autopilot({ useTurbo: true });
    this.sim = new Simulation(this.fixedSeed ?? 20251204);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Starts, or restarts, with completely fresh state. */
  start(practice: Engine["practice"] = null): void {
    this.practice = practice;
    this.sim = new Simulation(this.fixedSeed ?? randomSeed());
    if (this.autopilot) this.autopilot = new Autopilot({ useTurbo: true });
    this.accumulator = this.crash = this.distance = this.x = this.y = this.travelled = 0;
    this.ease = 1;
    if (practice) {
      const { sim } = this;
      sim.track.update(practice.start + CONFIG.track.ahead, practice.start);
      sim.prevD = sim.d = this.distance = practice.start;
      sim.grounded = !sim.flying;
      sim.lane = sim.track.route[0].lane;
      sim.prevX = sim.x = this.x = sim.lane * CONFIG.track.laneWidth;
      // Allow a moment to read the course before accelerating.
      this.ease = 0;
    }
    useGame.setState({ phase: "running", panel: null, lastRun: null });
  }

  pause(): void {
    if (useGame.getState().phase === "running" && !this.sim.dead) useGame.getState().setPhase("paused");
  }

  /** Time eases back in over a moment, so resuming at 24 m/s is not an instant loss. */
  resume(): void {
    const phase = useGame.getState().phase;
    if (phase !== "paused" && phase !== "cleared") return;
    this.ease = 0;
    this.accumulator = 0;
    useGame.getState().setPhase("running");
  }

  toMenu(): void {
    this.practice = null;
    this.sim = new Simulation(this.fixedSeed ?? 20251204);
    this.accumulator = this.crash = this.distance = this.x = this.y = this.travelled = 0;
    useGame.setState({ phase: "menu", panel: null, editingOutfit:false });
  }

  input(action: Action): void {
    if (useGame.getState().phase === "running") this.sim.input(action);
  }

  frame(delta: number): void {
    const { phase } = useGame.getState();
    const dt = Math.min(delta, CONFIG.maxFrame);
    const before = this.distance;
    if (phase !== "paused" && phase !== "cleared") this.time += dt;
    if (phase === "running") {
      if (this.sim.dead) this.stepCrash(dt);
      else this.stepSimulation(dt);
    }
    const alpha = this.sim.dead || useGame.getState().phase === "cleared" ? 1 : this.accumulator / CONFIG.step;
    this.distance = this.sim.prevD + (this.sim.d - this.sim.prevD) * alpha;
    this.x = this.sim.prevX + (this.sim.x - this.sim.prevX) * alpha;
    this.y = this.sim.prevY + (this.sim.y - this.sim.prevY) * alpha;
    this.travelled = Math.max(0, this.distance - before);
    if (this.travelled > 20) this.travelled = 0;
  }

  private stepSimulation(dt: number): void {
    this.ease = Math.min(1, this.ease + dt / 0.9);
    // Side view has a shorter sight line. Keep the same jump physics and replay ticks.
    const rate = this.sim.d >= PEAKS.start ? 0.65 : 1;
    this.accumulator += dt * rate * (0.15 + 0.85 * this.ease * this.ease);
    while (this.accumulator >= CONFIG.step) {
      this.accumulator -= CONFIG.step;
      this.autopilot?.update(this.sim);
      this.sim.step();
      if (this.sim.dead) break;
      const { d, prevD } = this.sim;
      if (levelAt(prevD) !== levelAt(d) || (prevD < FINISH && d >= FINISH)) {
        // Freeze on the exact simulation tick, even if this frame spans several.
        this.accumulator = 0;
        useGame.getState().setPhase("cleared");
        break;
      }
    }
    if (this.sim.events.length > 0) {
      const events = this.sim.events.splice(0);
      for (const listener of this.listeners) listener(events, this.sim);
    }
  }

  private stepCrash(dt: number): void {
    this.crash += dt;
    if (this.crash < CRASH_TIME || !this.sim.cause) return;
    if (this.practice) useGame.getState().setPhase("over");
    else useGame.getState().finishRun(summarize(this.sim), this.sim.cause, this.autopilot ? undefined : toReplay(this.sim));
  }
}
