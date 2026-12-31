import { expect, it } from "vitest";
import * as T from "three";
import { Simulation } from "../core/simulation";
import { TurtleRig } from "./turtle";

function setup() {
  const source = new T.Mesh(new T.BoxGeometry(0.6,1.6,0.5).translate(0,0.8,0), new T.MeshStandardMaterial());
  source.name = "model";
  const rig = new TurtleRig(source,{shadows:false});
  const sim = new Simulation(123);
  const frame = () => {
    rig.update("run",sim,1/60,0);
    rig.root.updateMatrixWorld();
  };
  // Settle the initial turn from the preview to the chase camera.
  for (let i=0;i<90;i++) frame();
  const mesh = rig.root.getObjectByProperty("isSkinnedMesh",true) as T.SkinnedMesh;
  return {rig,sim,frame,mesh};
}

it("folds the torso and neck, bends knees and keeps both feet planted", () => {
  const {rig,sim,frame,mesh} = setup();
  const [hips,neck,left,right,knee] = mesh.skeleton.bones;
  const point = (node:T.Object3D) => node.getWorldPosition(new T.Vector3());
  const start = point(neck), l = point(left), r = point(right);
  sim.input("slide");
  sim.step();
  for (let i=0;i<8;i++) frame();
  expect(point(neck).y).toBeLessThan(start.y-0.5);
  expect(hips.rotation.x).toBeGreaterThan(1);
  expect(knee.rotation.x).toBeLessThan(-0.5);
  expect(mesh.getWorldScale(new T.Vector3()).y).toBeCloseTo(1);
  expect(point(left).distanceTo(l)+point(right).distanceTo(r)).toBeLessThan(0.001);
  sim.slide=0;
  frame();
  expect(hips.rotation.x).toBeGreaterThan(1);
  for (let i=0;i<12;i++) frame();
  expect(point(neck).distanceTo(start)).toBeCloseTo(0);
  rig.dispose();
});
