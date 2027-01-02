import * as T from "three";
import { expect, it } from "vitest";
import { isFlightRide, LEVELS } from "../core/levels";
import { FinishGate } from "./finish";
import { swell } from "./waves";

it("places a clear three-lane finish on all courses and retires it after crossing", () => {
  const solid = new T.MeshStandardMaterial(), glow = new T.MeshBasicMaterial();
  const gate = new FinishGate({solid,glow});
  const [frame,,line] = gate.root.children as T.Mesh[];
  const p = frame.geometry.attributes.position;
  let innerEdge = Infinity;
  for (let i=0; i<p.count; i++) {
    if (p.getY(i) < 4) innerEdge = Math.min(innerEdge,Math.abs(p.getX(i)));
  }
  expect(innerEdge).toBeGreaterThan(3.8);
  LEVELS.forEach(({end,ride},i) => {
    gate.update(i,end-101,0);
    expect(gate.root.visible).toBe(false);
    gate.update(i,end-100,0);
    expect(gate.root.visible).toBe(true);
    expect(gate.root.position.z).toBe(-100);
    gate.update(i,end-10,1);
    const point = line.geometry.attributes.position;
    const y = point.getY(0);
    if (isFlightRide(ride)) expect(y).toBeLessThan(-2.6);
    else if (ride === "surf") expect(y).toBeCloseTo(0.045 + swell(point.getX(0),end-point.getZ(0),1));
    else expect(y).toBeCloseTo(0.045);
    gate.update(i,end+0.59,2);
    expect(gate.root.visible).toBe(true);
    gate.update(i,end+1,2);
    expect(gate.root.visible).toBe(false);
  });
  gate.dispose();
  solid.dispose();
  glow.dispose();
});
