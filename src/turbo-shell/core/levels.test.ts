import { it, expect } from "vitest";
import { LEVELS, levelAt, FINISH } from "./levels";
import { Simulation } from "./simulation";
import { Autopilot } from "./autopilot";
import { speedAt, difficultyAt } from "./config";

it("awards all checkpoints once and continues into endless mode", () => {
  LEVELS.forEach((level,i) => {
    expect(levelAt(level.start)).toBe(i);
    expect(speedAt(level.start)).toBeGreaterThan(speedAt(level.start-1));
    expect(difficultyAt(level.start)).toBeGreaterThan(difficultyAt(level.start-1));
  });
  const sim = new Simulation(42), pilot = new Autopilot();
  while (sim.d < FINISH + 50 && !sim.dead) { pilot.update(sim); sim.step(); }
  expect(sim.events.filter(e=>e.type==="checkpoint").map(e=>e.detail)).toEqual(LEVELS.map((_,i)=>i+1));
  expect(sim.dead).toBe(false);
});

it("connects all stages without gaps",()=>{
  LEVELS.forEach((level,i) => {
    expect(level.start).toBe(i * 2000);
    expect(level.end - level.start).toBe(2000);
    expect(levelAt(level.end - 0.01)).toBe(i);
  });
  expect(FINISH).toBe(22000);
});
