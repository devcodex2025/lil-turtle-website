import * as T from "three";
import { expect, it } from "vitest";
import { ENEMIES, enemyDistance, enemyX } from "../core/enemies";
import { LEVELS } from "../core/levels";
import { Simulation } from "../core/simulation";
import { EnemyPool } from "./enemies";

it("animates the correct model at its collision position and hides it after a Turbo hit", () => {
  const parent = new T.Group();
  const material = new T.MeshStandardMaterial({vertexColors: true});
  const pool = new EnemyPool(parent, material, false);
  const sim = new Simulation(42);
  for (const [stage, level] of LEVELS.entries()) {
    const d = level.start + 160;
    sim.track.obstacles.length = 0;
    sim.track.obstacles.push({id: 7, lane: 1, type: "enemy", d, broken: false, passed: false});
    pool.update(sim, d - 7, stage, 0);
    const visible = parent.children.filter(model => model.visible);
    expect(visible.map(model => model.name)).toEqual(["enemy-" + ENEMIES[level.location]]);
    const model = visible[0];
    const angle = model.children[0].rotation.z;
    sim.tick += 7;
    pool.update(sim, d - 5, stage, 0.1);
    expect(model.position.x).toBeCloseTo(enemyX(1, 7, sim.tick));
    expect(model.position.z).toBeCloseTo(d - 5 - enemyDistance(d, d - 5));
    expect(model.children[0].rotation.z).not.toBeCloseTo(angle, 5);
    sim.track.obstacles[0].broken = true;
    pool.update(sim, d - 1, stage, 0.3);
    expect(model.visible).toBe(false);
  }
  pool.dispose();
  material.dispose();
});

it("tumbles the struck enemy away from the lane, freezes on pause and resets the reused model", () => {
  const parent = new T.Group();
  const material = new T.MeshStandardMaterial({vertexColors: true});
  const pool = new EnemyPool(parent, material, false);
  for (const [stage, level] of LEVELS.entries()) {
    const sim = new Simulation(42);
    sim.d = level.start + 120;
    sim.track.obstacles.length = 0;
    const side = stage % 2 ? -1 : 1;
    const hit = { type: "break" as const, detail: "enemy", x: side * 2.4, y: 0.8, d: sim.d + 0.7 };
    pool.knockAway(sim, hit);
    sim.tick += 12;
    pool.update(sim, sim.d, stage, 0.2);
    const model = parent.children[stage];
    expect(model.visible).toBe(true);
    expect(model.position.x * side).toBeGreaterThan(3);
    expect(model.position.y).toBeGreaterThan(1);
    expect(Math.abs(model.rotation.z)).toBeGreaterThan(1);
    const pose = model.position.clone();
    pool.update(sim, sim.d, stage, 0.9);
    expect(model.position).toEqual(pose);
    sim.tick += 16;
    pool.update(sim, sim.d, stage, 1);
    expect(model.scale.x).toBeLessThan(1);
    sim.tick += 7;
    pool.update(sim, sim.d, stage, 1.1);
    expect(model.visible).toBe(false);
    sim.track.obstacles.push({id: 8, lane: 0, d: sim.d+50, type:"enemy", broken:false, passed:false});
    pool.update(sim, sim.d, stage, 1.2);
    expect(model.visible).toBe(true);
    expect(model.scale.x).toBe(1);
    expect(model.rotation.z).toBe(0);
    sim.track.obstacles.length = 0;
    pool.knockAway(sim, hit);
    pool.update(sim, sim.d, stage, 1.3, true);
    expect(model.visible).toBe(false);
    pool.knockAway(sim, hit);
    pool.update(new Simulation(42), sim.d, stage, 1.4);
    expect(model.visible).toBe(false);
  }
  pool.dispose();
  material.dispose();
});

it("shows three orbiting stars over each stunned rival, respects pause and reduced motion, then resets", () => {
  const parent = new T.Group();
  const material = new T.MeshStandardMaterial({vertexColors: true});
  const pool = new EnemyPool(parent, material, false);
  const sim = new Simulation(42);
  for (const [stage, level] of LEVELS.entries()) {
    const d = level.start + 160;
    sim.tick = 100;
    sim.track.obstacles.length = 0;
    sim.track.obstacles.push({id: 7, type: "enemy", lane: 0, d,
      broken: false, passed: false, stunned: {tick: 100, x: 0.2, d}});
    pool.update(sim, d, stage, 0);
    const model = parent.children[stage];
    const stars = model.getObjectByName("stun-stars")!;
    expect(model.visible).toBe(true);
    expect(stars.visible).toBe(true);
    expect(stars.children).toHaveLength(3);
    expect(stars.children.every(star => star.position.y > 1.5)).toBe(true);
    const start = stars.children[0].position.clone();
    sim.tick += 10;
    pool.update(sim, d + 2, stage, 1);
    expect(model.position.x).toBe(0.2);
    expect(model.position.z).toBe(2);
    expect(stars.children[0].position).not.toEqual(start);
    const paused = stars.children[0].position.clone();
    pool.update(sim, d + 2, stage, 2);
    expect(stars.children[0].position).toEqual(paused);
    pool.update(sim, d + 2, stage, 2, true);
    const still = stars.children[0].position.clone();
    sim.tick += 10;
    pool.update(sim, d + 2, stage, 3, true);
    expect(stars.visible).toBe(true);
    expect(stars.children[0].position).toEqual(still);
    pool.update(sim, d + 15, stage, 4);
    expect(model.visible).toBe(false);
    sim.track.obstacles[0].stunned = undefined;
    pool.update(sim, d - 5, stage, 5);
    expect(stars.visible).toBe(false);
    expect(model.scale.y).toBe(1);
  }
  pool.dispose();
  material.dispose();
});
