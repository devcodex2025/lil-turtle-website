import { expect, it } from "vitest";
import * as T from "three";
import { LEVELS } from "../core/levels";
import { Simulation } from "../core/simulation";
import { Effects } from "./fx";

it("emits sparks at the wheels, powder on the slope and smaller droplets on water", () => {
  const sim = new Simulation(123);
  const chips = new T.MeshStandardMaterial();
  for (const level of LEVELS.slice(1,4)) {
    const d = level.start + 40;
    const fx = new Effects(110,chips);
    sim.d = d;
    fx.update(sim,true,0,0,0,0.06,1,true);
    expect(fx.live).toBe(0);
    fx.handle({type:"land",x:0,y:0,d},d,sim);
    fx.update(sim,true,0,0,0,0,1);
    const sprites = fx.root.children.find(o => o instanceof T.InstancedMesh && o.geometry.hasAttribute("aLook")) as T.InstancedMesh;
    const look = sprites.geometry.getAttribute("aLook");
    expect(sprites.count).toEqual(12);
    expect(look.getY(0)).toBe(level.ride === "skate" ? 3 : 1);
    if (level.ride === "snowboard") expect(look.getX(0)).toBeGreaterThan(0.25);
    if (level.ride === "surf") expect(look.getX(0)).toBeLessThan(0.22);
    fx.dispose();
  }
  chips.dispose();
});

it("keeps Turbo knockout stars near the rider and reserves debris for obstacles", () => {
  const sim = new Simulation(42);
  const chips = new T.MeshStandardMaterial();
  const event = {type: "break" as const, detail: "enemy", x: 0, y: 0.8, d: 0.7};
  for (const budget of [40, 110, 160]) {
    const fx = new Effects(budget, chips);
    const sprites = fx.root.children.find(o => o instanceof T.InstancedMesh && o.geometry.hasAttribute("aLook")) as T.InstancedMesh;
    const debris = fx.root.children.find(o => o instanceof T.InstancedMesh && o !== sprites)!;
    const shapes = sprites.geometry.getAttribute("aLook");
    const positions = sprites.geometry.getAttribute("aOffset");
    fx.handle({...event, type: "stun"}, 0, sim);
    fx.update(sim, false, 0, 0, 2, 0.1, 1);
    expect(debris.visible).toBe(false);
    expect(sprites.count).toBeGreaterThan(0);
    for (let i = 0; i < sprites.count; i++) {
      expect(shapes.getY(i)).toBe(4);
      expect(positions.getY(i)).toBeGreaterThan(event.y);
    }
    for (let i = 0; i < 6; i++) fx.update(sim, false, 0, 0, 2, .1, 1);
    expect(fx.live).toBe(0);
    fx.handle(event, 0, sim);
    fx.update(sim, false, 0, 0, 3.6, 0.1, 1);
    expect(debris.visible).toBe(false);
    expect(shapes.getY(0)).toBe(2);
    expect(shapes.getY(1)).toBe(0);
    expect(sprites.count).toBeGreaterThanOrEqual(8);
    for (let i = 2; i < sprites.count; i++) {
      expect(shapes.getY(i)).toBe(4);
      expect(positions.getZ(i)).toBeLessThan(0);
    }
    const height = positions.getY(2);
    fx.update(sim, false, 0, 0, 0, 0, 1);
    expect(positions.getY(2)).toBe(height);
    for (let i = 0; i < 6; i++) fx.update(sim, false, 0, 0, 2, .1, 1);
    expect(fx.live).toBe(0);
    fx.handle(event, 0, sim);
    fx.update(sim, false, 0, 0, 0, 0, 1, true);
    expect(fx.live).toBe(0);
    fx.handle(event, 0, sim);
    fx.update(new Simulation(42), false, 0, 0, 0, 0, 1);
    expect(fx.live).toBe(0);
    fx.handle({...event, detail:"barrier"}, 0, sim);
    fx.update(sim, false, 0, 0, 0, 0, 1);
    expect(debris.visible).toBe(true);
    expect(shapes.getY(2)).toBe(3);
    fx.dispose();
  }
  chips.dispose();
});
