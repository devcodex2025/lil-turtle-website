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
