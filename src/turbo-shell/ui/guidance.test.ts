import { expect, it } from "vitest";
import * as T from "three";
import { Simulation } from "../core/simulation";
import { OBSTACLES } from "../core/types";
import { alignObstacle } from "../render/obstacles";
import type { PropPart } from "../render/assets";
import { guidance, impact } from "./guidance";

it("omits movement prompts until impact and keeps the Turbo lesson",()=>{
  const sim = new Simulation(42);
  for (const step of sim.track.route.slice(0,3)) {
    for (const distance of [11,4]) {
      sim.d = step.d-distance;
      for (const novice of [true,false]) {
        expect(guidance(sim,novice,false)).toBeNull();
        expect(guidance(sim,novice,true)).toBeNull();
      }
    }
    sim.lane=step.lane;
  }
  sim.charge=100;
  expect(guidance(sim,true,false)).toBe("Shift for Turbo");
  expect(guidance(sim,true,true)).toBe("Tap shell for Turbo");
  expect(guidance(sim,false,true)).toBeNull();
  const crash = new Simulation(42);
  for(let i=0;i<500 && !crash.dead;i++) crash.step();
  expect(crash.dead).toBe(true);
  expect(impact(crash)).toContain("Rock");
  expect(guidance(crash,false,true)).toBe(impact(crash));
});

it("aligns each ground silhouette with the swept collision bounds",()=>{
  for(const type of ["barrier","log","rock"] as const) {
    const spec = OBSTACLES[type];
    const parts:PropPart[]=[{geometry:new T.BoxGeometry(3,5,1).translate(1,1,2),material:"solid"}];
    alignObstacle(type,parts);
    const bounds = parts[0].geometry.boundingBox!;
    expect(bounds.min.y).toBeCloseTo(spec.bottom);
    expect(bounds.max.y).toBeCloseTo(spec.top);
    expect(bounds.max.x).toBeCloseTo(spec.halfWidth);
    expect(bounds.max.z).toBeCloseTo(spec.halfDepth);
    expect(parts.filter(p=>p.material==="glow")).toHaveLength(type==="log"?1:0);
    expect(parts[0].material).toBe("solid");
  }
});
