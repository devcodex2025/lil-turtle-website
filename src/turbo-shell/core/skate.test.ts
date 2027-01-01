import { CONFIG, speedAt } from "./config";
import { FINISH, LAGOON } from "./levels";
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
    while (!sim.dead && sim.d < FINISH) { pilot.update(sim); sim.step(); sim.events.length = 0; }
    expect(sim.d, "seed " + seed).toBeGreaterThanOrEqual(FINISH);
  }
}, 20000);


it("lands safely from a dive and uses the classic launch ramp even at full Turbo", () => {
  const sim = new Simulation(9);
  sim.d = LAGOON.start - 0.1;
  sim.track.update(sim.d + 170, sim.d);
  sim.y = -1.9;
  sim.vy = -3;
  sim.grounded = false;
  sim.turbo = 4;
  sim.turboBlend = 1;
  sim.step();
  expect(sim.flying).toBe(false);
  expect(sim.grounded).toBe(true);
  expect([sim.y,sim.vy]).toEqual([0,0]);
  expect(sim.track.ramps[0]).toBe(LAGOON.start + 22);
  const maxSteps = Math.ceil(52 / (speedAt(LAGOON.start) * CONFIG.turbo.speedMultiplier * CONFIG.step));
  for (let i=0;i<maxSteps && sim.d<LAGOON.start+52;i++) sim.step();
  expect(sim.events.some(event=>event.type==="ramp")).toBe(true);
  expect(sim.dead).toBe(false);
  expect(sim.grounded).toBe(true);
  expect(sim.d).toBeGreaterThanOrEqual(LAGOON.start + 52);
});
