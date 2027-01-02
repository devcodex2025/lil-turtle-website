import { readFileSync } from "node:fs";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { characterById, CHARACTERS } from "./characters";
import { expect, it } from "vitest";
import * as T from "three";
import { FINISH, LEVELS, FLIGHT, LAGOON, CIRCUIT, REEF, SKYLINE } from "../core/levels";
import { Simulation } from "../core/simulation";
import { TurtleRig } from "./turtle";

const [,city,slope,ocean] = LEVELS;
const boundaries = [0, ...LEVELS.flatMap(l => [l.end - 0.01, l.end]), FINISH + 1];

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
  sim.d = city.start + 40;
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
  for (const d of boundaries) {
    sim.d = d;
    frame();
    expect(deck.visible).toBe((d>=city.start && d<city.end) || (d>=LAGOON.start && d<LAGOON.end));
  }
  rig.dispose();
});

it("fits a snowboard and two bindings on both snowy courses", () => {
  const {rig,sim,frame} = setup();
  const snow = rig.root.getObjectByName("snowboard")!;
  expect(snow.children).toHaveLength(3);
  for (const d of boundaries) {
    sim.d = d;
    frame();
    expect(snow.visible).toBe((d>=slope.start && d<slope.end) || (d>=LAGOON.end && d<SKYLINE.start));
    if (snow.visible) expect(rig.root.getObjectByName("skate")!.visible).toBe(false);
  }
  rig.dispose();
});

it("swaps the snowboard for a surfboard with a wake only on water", () => {
  const {rig,sim,frame} = setup();
  const board = rig.root.getObjectByName("surf")!;
  const wake = board.children[board.children.length-1];
  for (const d of boundaries) {
    sim.d = d;
    frame();
    expect(board.visible).toBe(d>=ocean.start && d<ocean.end);
    expect(wake.visible).toBe(board.visible);
    if (board.visible) expect(rig.root.getObjectByName("snowboard")!.visible).toBe(false);
  }
  sim.d = ocean.start + 150;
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
  sim.d = city.start + 100;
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

it("rides as Rocket, tucks the cap into Turbo and switches back without duplicate models",()=>{
  const {rig,mesh,sim,frame}=setup();
  rig.wear(characterById("rocket").loadout);
  sim.d=city.start+30;
  frame();
  const rider=rig.root.getObjectByName("rocket-rider")!;
  const cap=rider.getObjectByName("red-cap")!;
  expect(mesh.visible).toBe(false);
  expect(rider.visible).toBe(true);
  expect(cap.parent!.visible).toBe(true);
  expect(rig.root.getObjectByName("skate")!.visible).toBe(true);
  sim.turbo=1;
  for(let i=0;i<12;i++) frame();
  expect(rig.root.getObjectByName("turbo-shell")!.getObjectByName("red-cap")).toBe(cap);
  sim.turbo=0;
  for(let i=0;i<18;i++) frame();
  expect(rider.getObjectByName("red-cap")).toBe(cap);
  rig.wear(characterById("mini-1").loadout);
  frame();
  expect(rider.visible).toBe(false);
  expect(mesh.visible).toBe(true);
  expect(cap.parent!.visible).toBe(false);
  rig.wear(characterById("rocket").loadout);
  frame();
  expect(rig.root.getObjectsByProperty("name","rocket-rider")).toEqual([rider]);
  rig.dispose();
});

it("plays both legacy models on a board and switches back to a Mini",async()=>{
  const bytes = Uint8Array.from(readFileSync("public/turbo-shell/turtle.glb"));
  const model = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer,"");
  const {rig,mesh,sim,frame}=setup(model.scene);
  for (const rider of CHARACTERS) {
    rig.wear(rider.loadout);
    sim.d = LAGOON.end;
    frame();
    const outfits: T.Object3D[] = [];
    rig.root.traverseVisible(node => { if (node.name === "holiday-outfit") outfits.push(node); });
    expect(outfits).toHaveLength(1);
    sim.d = city.start;
    frame();
    expect(outfits[0].visible).toBe(false);
  }
  sim.d = city.start + 40;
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
  sim.d = ocean.start + 15;
  for(let i=0;i<30;i++) frame();
  expect(pivot.position.y).toBeCloseTo(0.21);
  sim.d = ocean.start + 25;
  for(let i=0;i<30;i++) frame();
  expect(pivot.position.y).toBeCloseTo(0);
  sim.d = slope.start + 15;
  for(let i=0;i<30;i++) frame();
  expect(pivot.position.y).toBeCloseTo(0);
  rig.dispose();
});


it("shows one car with four spinning wheels on the circuit and restores the wizard on Skyline",()=>{
  const {rig,sim,mesh}=setup();
  sim.d=CIRCUIT.start;
  for (const id of ["blaze","volt","baja","blaze"] as const) {
    rig.update("run",sim,1/60,0,9,false,id);
    const racer=rig.root.getObjectByName("dash")!;
    expect(racer.visible).toBe(true);
    expect(mesh.parent!.visible).toBe(false);
    expect(racer.children.filter(m=>m.visible && m.name.startsWith("car-")).map(m=>m.name)).toEqual(["car-"+id]);
    const wheels=racer.children.filter(m=>m.name==="wheel");
    expect(wheels).toHaveLength(4);
    const angle=wheels[0].rotation.x;
    sim.d+=1;
    rig.update("run",sim,1/60,1,9,false,id);
    expect(wheels[0].rotation.x).not.toBe(angle);
    rig.update("run",sim,1/60,1,9,true,id);
    expect(wheels[0].rotation.x).toBe(0);
  }
  sim.d=SKYLINE.start;
  rig.update("run",sim,1/60,1);
  expect(rig.root.getObjectByName("dash")!.visible).toBe(false);
  expect(rig.root.getObjectByName("sky-wizard")!.visible).toBe(true);
  rig.dispose();
});

it("flies as Sky Wizard on Skyline only and keeps the selected rider for other courses",()=>{
  const {rig,sim,frame,mesh}=setup();
  rig.wear(characterById("rocket").loadout);
  sim.d=SKYLINE.start;
  frame();
  const hero=rig.root.getObjectByName("sky-wizard")!;
  const cape=hero.getObjectByName("wizard-cape") as T.Mesh;
  const positions=()=>Array.from(cape.geometry.attributes.position.array);
  expect(hero.visible).toBe(true);
  expect(mesh.parent!.visible).toBe(false);
  expect(rig.root.getObjectByName("airplane")!.visible).toBe(false);
  const initial=positions();
  rig.update("run",sim,1/60,1);
  expect(positions()).not.toEqual(initial);
  rig.update("run",sim,1/60,2,8,true);
  expect(positions()).toEqual(initial);
  sim.d=FLIGHT.start;
  frame();
  expect(hero.visible).toBe(false);
  expect(rig.root.getObjectByName("airplane")!.visible).toBe(true);
  expect(mesh.parent!.visible).toBe(true);
  expect(rig.root.getObjectByName("rocket-rider")!.visible).toBe(true);
  rig.dispose();
});

it("keeps the selected rider in the submarine and stops the propeller in reduced motion",()=>{
  const {rig,sim,frame,mesh}=setup();
  sim.d=REEF.start;
  sim.turbo=2;
  for(let i=0;i<12;i++) frame();
  const sub=rig.root.getObjectByName("submarine")!;
  const prop=sub.getObjectByName("sub-propeller")!;
  expect(sub.visible).toBe(true);
  expect(mesh.parent!.visible).toBe(true);
  expect(rig.root.getObjectByName("airplane")!.visible).toBe(false);
  expect(prop.rotation.z).toBeGreaterThan(0);
  const angle=prop.rotation.z;
  rig.update("run",sim,1/60,1,10,true);
  expect(prop.rotation.z).toBe(angle);
  sim.d=CIRCUIT.start;
  frame();
  expect(sub.visible).toBe(false);
  rig.dispose();
});

it("banks the airplane and spins the propeller only in Sky Islands",()=>{
  const { rig, sim, frame } = setup();
  const plane = rig.root.getObjectByName("airplane")!;
  const prop = plane.getObjectByName("propeller")!;
  expect(plane.visible).toBe(false);
  sim.d = FLIGHT.start;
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
  sim.d = FLIGHT.start - 1;
  frame();
  expect(plane.visible).toBe(false);
  rig.dispose();
});


it("rounds the exposed head on Mini #12 without changing the face or other hats", async () => {
  const bytes = Uint8Array.from(readFileSync("public/turbo-shell/riders/lil-turtle.glb"));
  const loader = new GLTFLoader().register(parser => ({
    name: "geometry-only",
    beforeRoot() {
      delete parser.json.materials[0].pbrMetallicRoughness.baseColorTexture;
      return null;
    },
  }));
  const model = await loader.parseAsync(bytes.buffer, "");
  const rig = new TurtleRig(model.scene, {shadows:false});
  const mesh = rig.root.getObjectByProperty("isSkinnedMesh",true) as T.SkinnedMesh;
  const look = characterById("mini-12").loadout;
  rig.wear(look);
  expect(mesh.morphTargetInfluences).toEqual([0,1]);
  const base = mesh.geometry.attributes.position;
  const rounded = mesh.geometry.morphAttributes.position?.[1];
  const normal = mesh.geometry.morphAttributes.normal?.[1];
  if (!rounded || !normal) throw new Error("Missing rounded head morph");
  const point = new T.Vector3(), original = new T.Vector3();
  let peak = 0, side = 0, faceChange = 0, normalError = 0;
  for (let i = 0; i < rounded.count; i++) {
    point.fromBufferAttribute(rounded,i);
    original.fromBufferAttribute(base,i);
    if (original.y <= 1.29) faceChange = Math.max(faceChange,point.distanceTo(original));
    if (original.y >= 1.39) {
      normalError = Math.max(normalError,Math.abs(original.fromBufferAttribute(normal,i).length()-1));
    }
    peak = Math.max(peak,point.y);
    if (Math.abs(point.x) > 0.24) side = Math.max(side,point.y);
  }
  expect(peak).toBeCloseTo(1.54, 2);
  expect(peak-side).toBeGreaterThan(0.06);
  expect(faceChange).toBe(0);
  expect(normalError).toBeLessThan(0.001);
  rig.wear({...look,hat:"bowler-hat"});
  expect(mesh.morphTargetInfluences).toEqual([1,0]);
  rig.wear({...look,hat:"mohawk"});
  expect(mesh.morphTargetInfluences).toEqual([0,0]);
  rig.wear({...look,skin:"Lilac"});
  expect(mesh.morphTargetInfluences).toEqual([0,1]);
  rig.dispose();
});
