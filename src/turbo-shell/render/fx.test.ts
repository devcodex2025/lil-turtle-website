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
    fx.handle({type:"land",x:0,y:0,d},d);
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
