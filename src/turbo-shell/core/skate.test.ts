import { FINISH } from "./levels";
import { expect, it } from "vitest";
import { Simulation } from "./simulation";
import { summarize, toReplay, verifyReplay } from "./replay";
import { Autopilot } from "./autopilot";

it("launches only from the centre of a pad, then lands and replays exactly", () => {
  const sim = new Simulation(42), side = new Simulation(42);
  side.input("left");
  while (sim.d < 23) { sim.step(); side.step(); }
  expect(sim.grounded).toBe(false);
  expect(sim.charge).toBe(20);
  expect(side.grounded).toBe(true);
  expect(side.charge).toBe(0);
  while (!sim.dead && sim.tick < 1000) sim.step();
  expect(sim.grounded).toBe(true);
  expect(verifyReplay(toReplay(sim))).toEqual({ok:true, summary:summarize(sim)});
});
it("keeps routes passable across gap ramps", () => {
  for (let seed=1; seed<=10; seed++) {
    const sim = new Simulation(seed), pilot = new Autopilot();
    while (!sim.dead && sim.d < FINISH) { pilot.update(sim); sim.step(); }
    expect(sim.d, "seed " + seed).toBeGreaterThanOrEqual(FINISH);
  }
});
