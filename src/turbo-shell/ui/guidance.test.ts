import { expect, it } from "vitest";
import * as T from "three";
import { Simulation } from "../core/simulation";
import { OBSTACLES } from "../core/types";
import { alignObstacle } from "../render/obstacles";
import type { PropPart } from "../render/assets";
import { guidance, impact } from "./guidance";

it("announces threats before prompting input and explains a fatal hit",()=>{
  const sim = new Simulation(42);
  const [first,second,third] = sim.track.route;
  sim.d = first.d-11;
  expect(guidance(sim,false,false)).toMatch(/Move/);
  expect(guidance(sim,false,true)).toMatch(/Swipe/);
  sim.lane=first.lane;
  for (const [step,action] of [[second,"Jump"],[third,"Slide"]] as const) {
    sim.d=step.d-10;
    expect(guidance(sim,false,false)).toBe(action+" ahead");
    sim.d=step.d-4;
    expect(guidance(sim,false,true)).toContain("Swipe");
    sim.turbo=2;
    expect(guidance(sim,false,true)).toBeNull();
    sim.turbo=0;
  }
  const crash = new Simulation(42);
  for(let i=0;i<500 && !crash.dead;i++) crash.step();
  expect(crash.dead).toBe(true);
  expect(impact(crash)).toContain("Rock");
  expect(guidance(crash,false,true)).toBe(impact(crash));
});

it("aligns each ground silhouette with the swept collision bounds",()=>{
  for(const type of ["branch","barrier","log","rock"] as const) {
    const spec = OBSTACLES[type];
    const parts:PropPart[]=[{geometry:new T.BoxGeometry(3,5,1).translate(1,1,2),material:"solid"}];
    alignObstacle(type,parts);
    const bounds = parts[0].geometry.boundingBox!;
    expect(bounds.min.y).toBeCloseTo(spec.bottom);
    expect(bounds.max.y).toBeCloseTo(spec.top);
    expect(bounds.max.x).toBeCloseTo(spec.halfWidth);
    expect(bounds.max.z).toBeCloseTo(spec.halfDepth);
    expect(parts[1].material).toBe("glow");
  }
});
