import { expect, it } from "vitest";
import { FLIGHT_START, FLIGHT, SKYLINE, REEF } from "./levels";
import { Simulation } from "./simulation";
import type { Action, ObstacleType } from "./types";

function approach(type: ObstacleType, action?: Action) {
  const sim = new Simulation(42);
  sim.d = FLIGHT_START + 60;
  sim.track.update(sim.d+180,sim.d);
  sim.track.obstacles.length = sim.track.pickups.length = 0;
  sim.track.obstacles.push({id:1,type,lane:0,d:sim.d+5,broken:false,passed:false});
  if (action) sim.input(action);
  for (let i=0;i<18;i++) sim.step();
  return sim;
}

it("flies above and below gates, then smoothly returns to cruise altitude", () => {
  const climb = approach("log","jump"), dive = approach("branch","slide");
  expect(climb.y).toBeGreaterThan(1.8);
  expect(dive.y).toBeLessThan(-1.8);
  for (const sim of [climb,dive]) {
    expect(sim.dead).toBe(false);
    expect(sim.grounded).toBe(false);
    for (let i=0;i<35;i++) sim.step();
    expect(sim.y).toBe(0);
    expect(sim.falling).toBe(false);
  }
});

it("requires the marked direction and lateral steering at full height towers", () => {
  expect(approach("log","slide").dead).toBe(true);
  expect(approach("branch","jump").dead).toBe(true);
  expect(approach("rock","slide").dead).toBe(true);
  expect(approach("rock","right").dead).toBe(false);
});

it.each([FLIGHT, SKYLINE, REEF])("$name starts with a climb and dive and has no airborne gaps or ramps", (course) => {
  for (let seed=1;seed<=100;seed++) {
    const { track } = new Simulation(seed);
    track.update(course.end,course.start);
    expect(track.route.slice(0,2).map(step=>step.action), "seed " + seed).toEqual(["jump","slide"]);
    expect(track.segments.every(s=>!s.hole || s.hole.to < course.start || s.hole.from >= course.end)).toBe(true);
    expect(track.ramps.every(end=>end >= course.end)).toBe(true);
    expect(track.pickups.some(p=>p.y < 0)).toBe(true);
  }
});
