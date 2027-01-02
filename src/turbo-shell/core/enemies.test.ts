import { expect, it } from "vitest";
import { Autopilot } from "./autopilot";
import { CONFIG } from "./config";
import { TrackGenerator } from "./generator";
import { FINISH, FINISH_APPROACH, FLIGHT_START, LEVELS } from "./levels";
import { summarize, toReplay, verifyReplay } from "./replay";
import { Simulation } from "./simulation";
import { OBSTACLES, type Action } from "./types";

it("keeps encounters clear of lessons and finish lines, with high coin arcs on the jump route", () => {
  const track = new TrackGenerator(42);
  track.update(FINISH, 0);
  const encounters = track.obstacles.filter(o => o.type === "enemy");
  const route = new Map(track.route.map(step => [step.d, step]));
  for (const {start, end, location} of LEVELS) {
    const enemies = encounters.filter(o => o.d >= start && o.d < end);
    // Check density independently of course length, allowing for holes and safe zones.
    expect(enemies.length).toBeGreaterThanOrEqual((end - start) / 250);
    expect(enemies.every(o => o.d > start + 85 && o.d < end - FINISH_APPROACH)).toBe(true);
    const jumps = enemies.filter(o => route.get(o.d)?.lane === o.lane);
    expect(jumps.length).toBeGreaterThan(0);
    if (location==="peaks") expect(jumps.length).toBe(enemies.length);
    else expect(jumps.length).toBeLessThan(enemies.length);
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

it("stuns an enemy once when a jump lands on its head and bounces the rider safely", () => {
  const sim = new Simulation(42);
  sim.track.obstacles.length = sim.track.pickups.length = 0;
  const enemy = { id: 7, type: "enemy" as const, lane: 0 as const,
    d: 6.5, passed: false, broken: false };
  sim.track.obstacles.push(enemy);
  sim.input("jump");
  for (let i = 0; i < 45 && !sim.events.some(e => e.type === "stun"); i++) sim.step();
  expect(sim.dead).toBe(false);
  expect(sim.track.obstacles[0].stunned).toMatchObject({ tick: sim.tick });
  expect(sim.y).toBe(OBSTACLES.enemy.top);
  expect(sim.vy).toBeGreaterThan(0);
  expect(sim.grounded).toBe(false);
  expect(enemy.broken).toBe(false);
  const position = { ...sim.track.obstacles[0].stunned };
  for (let i = 0; i < 40; i++) sim.step();
  expect(sim.dead).toBe(false);
  expect(sim.track.obstacles[0].stunned).toEqual(position);
  expect(sim.events.filter(e => e.type === "stun")).toHaveLength(1);
  expect(sim.smashed).toBe(0);
});

it("does not stun on an ascending, low descending, sideways or flight collision", () => {
  for (const [y, vy, flying] of [[0.3, 8, false], [0.8, -8, false], [1.2, -8, true]] as const) {
    const sim = new Simulation(42);
    if (flying) sim.prevD = sim.d = FLIGHT_START + 110;
    sim.track.update(sim.d + CONFIG.track.ahead, sim.d);
    sim.track.obstacles.length = sim.track.pickups.length = 0;
    sim.track.obstacles.push({id: 7, type: "enemy", lane: 0, d: sim.d + 0.3, passed: false, broken: false});
    sim.y = y;
    sim.vy = vy;
    sim.grounded = false;
    sim.step();
    expect(sim.dead).toBe(true);
    expect(sim.events.some(e => e.type === "stun")).toBe(false);
  }
  expect(encounter().events.some(e => e.type === "stun")).toBe(false);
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
