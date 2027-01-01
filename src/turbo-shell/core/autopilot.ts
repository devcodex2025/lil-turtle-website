import { CONFIG } from "./config";
import type { Simulation } from "./simulation";
import type { RouteStep } from "./types";

/**
 * Plays the generator's guaranteed route using only legal inputs. Used to prove
 * fairness in tests, for soak/performance runs, and for the menu's demo run.
 *
 * It is deliberately no better than an attentive person: it reads one row at a
 * time, only after clearing the previous one, and waits `reaction` seconds.
 */
export class Autopilot {
  private done: RouteStep | null = null;
  private seenAt = 0;
  private seen: RouteStep | null = null;

  constructor(
    private readonly options: { useTurbo: boolean; reaction?: number } = { useTurbo: true },
  ) {}

  update(sim: Simulation): void {
    if (sim.dead || sim.falling) return;
    const step = sim.track.route.find((r) => r.to + CONFIG.player.halfDepth > sim.d);
    if (!step) return;
    if (step !== this.seen) {
      this.seen = step;
      this.seenAt = sim.tick;
    }
    if ((sim.tick - this.seenAt) * CONFIG.step < (this.options.reaction ?? 0.1)) return;

    if (this.options.useTurbo && sim.charge >= CONFIG.turbo.max && sim.turbo <= 0) sim.input("turbo");

    if (sim.lane !== step.lane) sim.input(sim.lane < step.lane ? "right" : "left");
    if (this.done === step || step.action === "free") return;

    const eta = (step.from - CONFIG.player.halfDepth - sim.d) / sim.speed;
    const hole = step.to - step.from > 2;
    // Logs need clearance at the leading edge; a hole just needs lift-off before it.
    const lead = sim.flying ? 0.24 : step.action === "slide" ? 0.16 : hole ? 0.08 : 0.17;
    if (eta <= lead && (sim.grounded || sim.flying)) {
      sim.input(step.action);
      this.done = step;
    }
  }
}
