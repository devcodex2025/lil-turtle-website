import { readFileSync } from "node:fs";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { characterById } from "./characters";
import { expect, it } from "vitest";
import * as T from "three";
import { Simulation } from "../core/simulation";
import { TurtleRig } from "./turtle";

function setup(classic?: T.Object3D) {
  const source = new T.Mesh(new T.BoxGeometry(0.6,1.6,0.5).translate(0,0.8,0), new T.MeshStandardMaterial());
  source.name = "model";
  const rig = new TurtleRig(source,{shadows:false,classic});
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
  sim.d = 340;
  frame();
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

it("equips the rocket skate in Coral City and Classic Lagoon", () => {
  const {rig,sim,frame} = setup();
  const deck = rig.root.getObjectByName("skate")!;
  for (const d of [0,299.99,300,699.99,700,1300,2000,3400,4199.99,4200,5601]) {
    sim.d = d;
    frame();
    expect(deck.visible).toBe((d>=300 && d<700) || d>=4200);
  }
  rig.dispose();
});

it("fits a snowboard and two bindings only in the third leg", () => {
  const {rig,sim,frame} = setup();
  const snow = rig.root.getObjectByName("snowboard")!;
  expect(snow.children).toHaveLength(3);
  for (const d of [0,699.99,700,810,1299.99,1300,2002]) {
    sim.d = d;
    frame();
    expect(snow.visible).toBe(d>=700 && d<1300);
    if (snow.visible) expect(rig.root.getObjectByName("skate")!.visible).toBe(false);
  }
  rig.dispose();
});

it("swaps the snowboard for a surfboard with a wake only on water", () => {
  const {rig,sim,frame} = setup();
  const board = rig.root.getObjectByName("surf")!;
  const wake = board.children[board.children.length-1];
  for (const d of [0,1299.99,1300,1999.99,2000,3200]) {
    sim.d = d;
    frame();
    expect(board.visible).toBe(d>=1300 && d<2000);
    expect(wake.visible).toBe(board.visible);
    if (board.visible) expect(rig.root.getObjectByName("snowboard")!.visible).toBe(false);
  }
  sim.d = 1450;
  sim.grounded = false;
  frame();
  expect(wake.visible).toBe(false);
  rig.dispose();
});

it("spins the closed shell independently of the board and unfolds after Turbo", () => {
  const {rig,sim,frame,mesh} = setup();
  const shell = rig.root.getObjectByName("turbo-shell")!;
  const skate = rig.root.getObjectByName("skate")!;
  const neck = mesh.skeleton.bones[1];
  const outfit = neck.children[0];
  sim.d = 400;
  sim.turbo = 3;
  for (let i=0;i<10;i++) frame();
  expect(shell.visible).toBe(true);
  expect(mesh.parent!.visible).toBe(false);
  expect(outfit.parent).toBe(shell);
  const angle = shell.rotation.y;
  frame();
  expect(shell.rotation.y).not.toEqual(angle);
  expect(skate.rotation.y).toBe(0);
  sim.turbo = 0;
  for (let i=0;i<14;i++) frame();
  expect(shell.visible).toBe(false);
  expect(outfit.parent).toBe(neck);
  expect(mesh.parent!.visible).toBe(true);
  expect(mesh.parent!.scale.y).toBe(1);
  rig.dispose();
});

it("keeps the Turbo pose still with reduced motion and resets on menu", () => {
  const {rig,sim,mesh} = setup();
  sim.turbo = 3;
  const shell = rig.root.getObjectByName("turbo-shell")!;
  for (let i=0;i<20;i++) rig.update("run",sim,1/60,0,0,true);
  expect(shell.visible).toBe(true);
  expect(shell.rotation.y).toBe(0);
  rig.update("menu",sim,1/60,0);
  expect(shell.visible).toBe(false);
  expect(mesh.parent!.visible).toBe(true);
  rig.dispose();
});

it("plays both legacy models on a board and switches back to a Mini",async()=>{
  const bytes = Uint8Array.from(readFileSync("public/turbo-shell/turtle.glb"));
  const model = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer,"");
  const {rig,mesh,sim,frame}=setup(model.scene);
  sim.d = 340;
  for (const id of ["bowler","wizard","mini-9"]) {
    rig.wear(characterById(id).loadout);
    frame();
    expect(mesh.visible).toBe(id==="mini-9");
    expect(rig.root.getObjectByName("skate")!.visible).toBe(true);
    expect(rig.root.getObjectByName("hat_"+(id==="bowler"?"bowler":"wizard"))!.visible).toBe(true);
    expect(rig.root.getObjectByName("glasses_blue")!.visible).toBe(id!=="bowler");
  }
  rig.dispose();
});

it("follows wave crests on the surf stage only",()=>{
  const {rig,sim,frame}=setup();
  const pivot = rig.root.getObjectByName("surf")!.parent!;
  sim.d=1315;
  for(let i=0;i<30;i++) frame();
  expect(pivot.position.y).toBeCloseTo(0.21);
  sim.d=1325;
  for(let i=0;i<30;i++) frame();
  expect(pivot.position.y).toBeCloseTo(0);
  sim.d=715;
  for(let i=0;i<30;i++) frame();
  expect(pivot.position.y).toBeCloseTo(0);
  rig.dispose();
});


it("banks the airplane and spins the propeller only in Sky Islands",()=>{
  const { rig, sim, frame } = setup();
  const plane = rig.root.getObjectByName("airplane")!;
  const prop = plane.getObjectByName("propeller")!;
  expect(plane.visible).toBe(false);
  sim.d = 3000;
  sim.lane = 1;
  frame();
  expect(plane.visible).toBe(true);
  expect(plane.parent!.rotation.z).toBeGreaterThan(0);
  const before = prop.rotation.z;
  frame();
  expect(prop.rotation.z).not.toBe(before);
  const still = prop.rotation.z;
  rig.update("run",sim,1/60,1,5,true);
  expect(prop.rotation.z).toBe(still);
  sim.d = 2999;
  frame();
  expect(plane.visible).toBe(false);
  rig.dispose();
});
