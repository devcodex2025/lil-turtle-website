import { expect, it } from "vitest";
import { Autopilot } from "./autopilot";
import { CONFIG } from "./config";
import { TrackGenerator } from "./generator";
import { FINISH, FINISH_APPROACH, FLIGHT_START, LEVELS } from "./levels";
import { summarize, toReplay, verifyReplay } from "./replay";
import { Simulation } from "./simulation";
import type { Action } from "./types";

it("keeps encounters clear of lessons and finish lines, with high coin arcs on the jump route", () => {
  const track = new TrackGenerator(42);
  track.update(FINISH, 0);
  const encounters = track.obstacles.filter(o => o.type === "enemy");
  const route = new Map(track.route.map(step => [step.d, step]));
  for (const {start, end} of LEVELS) {
    const enemies = encounters.filter(o => o.d >= start && o.d < end);
    // Check density independently of course length, allowing for holes and safe zones.
    expect(enemies.length).toBeGreaterThanOrEqual((end - start) / 250);
    expect(enemies.every(o => o.d > start + 85 && o.d < end - FINISH_APPROACH)).toBe(true);
    const jumps = enemies.filter(o => route.get(o.d)?.lane === o.lane);
    expect(jumps.length).toBeGreaterThan(0);
    expect(jumps.length).toBeLessThan(enemies.length);
    const coins = [];
    for (const o of jumps) {
      expect(route.get(o.d)?.action).toBe("jump");
      coins.push(...track.pickups.filter(p => p.type === "coin" && p.lane === o.lane && Math.abs(p.d - o.d) < 4));
    }
    expect(coins.length).toBeGreaterThan(0);
    expect(coins.every(p => p.y > 2)).toBe(true);
  }
});

function encounter(action?: Action, flying = false) {
  const sim = new Simulation(42);
  sim.prevD = sim.d = flying ? FLIGHT_START + 110 : 0;
  sim.track.update(sim.d + CONFIG.track.ahead + 30, sim.d);
  sim.track.pickups.length = sim.track.obstacles.length = 0;
  sim.track.obstacles.push({ id: 7, type: "enemy", lane: 0,
    d: sim.d + (flying ? 7 : 3.3), passed: false, broken: false });
  if (action === "turbo") sim.charge = CONFIG.turbo.max;
  if (action) sim.input(action);
  for (let i = 0; i < 30; i++) sim.step();
  return sim;
}

it("requires a jump or a lane change on the ground and allows both flight manoeuvres", () => {
  for (const sim of [encounter(), encounter("slide"), encounter(undefined, true)]) {
    expect(sim.dead).toBe(true);
    expect(sim.events.at(-1)).toMatchObject({ type: "death", detail: "enemy" });
  }
  for (const sim of [encounter("jump"), encounter("right"), encounter("jump", true), encounter("slide", true)]) {
    expect(sim.dead).toBe(false);
    expect(sim.track.obstacles[0].passed).toBe(true);
  }
});

it("awards a single Turbo hit even across multiple overlapping frames", () => {
  const sim = encounter("turbo");
  expect(sim.dead).toBe(false);
  expect(sim.smashed).toBe(1);
  expect(sim.events.filter(e => e.type === "break" && e.detail === "enemy")).toHaveLength(1);
  const { perMetre, perBreak } = CONFIG.score;
  expect(sim.score).toBeCloseTo((sim.d * perMetre + perBreak) * CONFIG.turbo.scoreMultiplier);
});

it("replays a run ending in a moving enemy collision", () => {
  const sim = new Simulation(42);
  const pilot = new Autopilot({ useTurbo: false });
  const enemy = sim.track.obstacles.find(o => o.type === "enemy")!;
  while (!sim.dead && sim.tick < 1000) {
    if (sim.d < enemy.d - 10) pilot.update(sim);
    else if (sim.lane !== enemy.lane) sim.input(sim.lane < enemy.lane ? "right" : "left");
    sim.step();
  }
  expect(sim.events.at(-1)).toMatchObject({ type: "death", detail: "enemy" });
  expect(verifyReplay(toReplay(sim))).toEqual({ok: true, summary: summarize(sim)});
});
