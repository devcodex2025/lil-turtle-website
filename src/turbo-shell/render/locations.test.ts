import { peakPath } from "./peaks";
import { reefObstacle, reefArch } from "./reef";
import { readFileSync } from "node:fs";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { buildLibrary, disposeLibrary } from "./assets";
import { alignObstacle } from "./obstacles";
import { airGate, airGateFrame, rooftopSupport } from "./airplane";
import { launchPad } from "./skate";
import { sculpture, Waypoints } from "./waypoints";
import { MeshStandardMaterial } from "three";
import { swell } from "./waves";
import { CONFIG } from "../core/config";
import { it, expect } from "vitest";
import { LEVELS } from "../core/levels";
import { OBSTACLES } from "../core/types";
import { circuitObstacle, landmarks, snowDrift } from "./locations";

it("keeps level scenery clear of the entire playable corridor", () => {
  expect(new Set(LEVELS.map(l=>l.location)).size).toBe(LEVELS.length);
  for (const {location} of LEVELS) {
    if (location==="jungle" || location==="lagoon") continue;
    for (const i of [0,1]) {
      const g=landmarks(location,i);
      const p=g.attributes.position;
      expect(p.count).toBeGreaterThan(100);
      let nearest = Infinity;
      for (let j=0;j<p.count;j++) {
        if (p.getY(j)<4.3 && (location!=="peaks" || p.getY(j)>-8) && ((location!=="sky" && location!=="skyline" && location!=="reef") || p.getY(j)>-2.6)) nearest=Math.min(nearest,Math.abs(p.getX(j)));
      }
      expect(nearest).toBeGreaterThan(3.5);
      g.dispose();
    }
  }
});

it.each(["log","rock","barrier"] as const)("fits the circuit %s replacement to its collision box",kind=>{
  const g=circuitObstacle(kind), spec=OBSTACLES[kind];
  g.computeBoundingBox();
  const {min,max}=g.boundingBox!;
  expect(min.y).toBeCloseTo(0);
  expect(max.y).toBeCloseTo(spec.top);
  expect(max.x).toBeCloseTo(spec.halfWidth);
  expect(max.z).toBeCloseTo(spec.halfDepth);
  g.dispose();
});

it("leaves the full mountain ravine open between the two platform lips",()=>{
  const g=peakPath(true), p=g.attributes.position;
  const mid=CONFIG.track.segmentLength/2;
  let edge=Infinity;
  for(let i=0;i<p.count;i+=3) {
    const z=[p.getZ(i)+mid,p.getZ(i+1)+mid,p.getZ(i+2)+mid];
    if(Math.min(...z)<0 && Math.max(...z)>0) throw Error("Triangle spans the gap");
    const x=[p.getX(i),p.getX(i+1),p.getX(i+2)];
    const top=Math.min(p.getY(i),p.getY(i+1),p.getY(i+2))>=0;
    if(top && Math.min(...x)<3.6 && Math.max(...x)>-3.6) edge=Math.min(edge,...z.map(Math.abs));
  }
  expect(edge*2).toBeCloseTo(CONFIG.track.mountainGap);
  g.dispose();
});

it("grounds reef pillars and leaves room for a dive under the arch",()=>{
  const arch=reefArch(), coral=reefObstacle("log"), lintel=reefObstacle("branch");
  for(const g of [arch,coral,lintel]) g.computeBoundingBox();
  expect(arch.boundingBox!.min.y).toBeLessThan(-4.75);
  expect(coral.boundingBox!.min.y).toBeLessThan(-4.75);
  expect(coral.boundingBox!.max.y).toBeCloseTo(OBSTACLES.log.top);
  expect(lintel.boundingBox!.min.y).toBeCloseTo(OBSTACLES.branch.bottom);
  for(const g of [arch,coral,lintel]) g.dispose();
});

it("matches the snow bank obstacle to the jump hitbox",()=>{
  const g = snowDrift();
  g.computeBoundingBox();
  const box = g.boundingBox!;
  expect(box.max.y-0.05).toBeCloseTo(OBSTACLES.log.top);
  expect(box.max.x).toBeCloseTo(OBSTACLES.log.halfWidth);
  expect(box.max.z).toBeCloseTo(OBSTACLES.log.halfDepth);
  expect(g.attributes.color.count).toBe(g.attributes.position.count);
  g.dispose();
});

it("uses blue arrows and no red tint on snowdrifts", () => {
  const g = snowDrift();
  const { color, position } = g.attributes;
  let visibleArrow = false;
  for (let i = 0; i < color.count; i++) {
    const r = color.getX(i), green = color.getY(i), b = color.getZ(i);
    expect(r).toBeLessThanOrEqual(green);
    expect(green).toBeLessThanOrEqual(b);
    if (position.getZ(i) > 0 && b > 0.65 && green < 0.15) visibleArrow = true;
  }
  expect(visibleArrow).toBe(true);
  g.dispose();
});

it("grounds both posts on the shipped gate and keeps its slide opening clear",async()=>{
  const bytes=Uint8Array.from(readFileSync("public/turbo-shell/jungle.glb"));
  const model=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer,"");
  const library=buildLibrary(model.scene);
  const parts=library.ob_branch;
  alignObstacle("branch",parts);
  const wood=parts.find(p=>p.material==="solid")!.geometry.attributes.position;
  const sides=new Set<number>();
  for (let i=0; i<wood.count; i++) {
    if (wood.getY(i)<=0) sides.add(Math.sign(wood.getX(i)));
    if (wood.getY(i)<CONFIG.player.slideHeight) expect(Math.abs(wood.getX(i))).toBeGreaterThan(CONFIG.player.halfWidth);
  }
  expect(sides).toEqual(new Set([-1,1]));
  const leaves=parts.find(p=>p.material==="leaf")!.geometry.boundingBox!;
  expect(leaves.min.y).toBeCloseTo(OBSTACLES.branch.bottom);
  expect(leaves.max.y).toBeCloseTo(OBSTACLES.branch.top);
  expect(parts.some(p=>p.material==="glow")).toBe(false);
  disposeLibrary(library);
});

it("anchors Skyline obstacles to towers below the flight path",()=>{
  const support=rooftopSupport(), arch=airGateFrame(true), panel=airGate("log");
  for (const part of [support,arch,panel]) part.computeBoundingBox();
  expect(support.boundingBox!.max.y).toBeCloseTo(panel.boundingBox!.min.y,1);
  expect(support.boundingBox!.min.y).toBeLessThan(-18);
  expect(arch.boundingBox!.min.y).toBeLessThan(-18);
  for (const part of [support,arch,panel]) part.dispose();
});

it("keeps ramp arrows and supports unmarked flight panels outside the lanes",()=>{
  const pad=launchPad();
  expect(pad.children.filter(mesh=>mesh.rotation.y!==0)).toHaveLength(6);
  const frame=airGateFrame();
  frame.computeBoundingBox();
  const pos=frame.attributes.position;
  for(let i=0; i<pos.count; i++) {
    if (pos.getY(i)>-2.6 && pos.getY(i)<4) expect(Math.abs(pos.getX(i))).toBeGreaterThan(1.5*CONFIG.track.laneWidth);
  }
  for (const type of ["log","branch","barrier","rock"] as const) {
    const gate=airGate(type);
    gate.computeBoundingBox();
    const bounds=gate.boundingBox!;
    expect(bounds.max.z).toBeCloseTo(OBSTACLES[type].halfDepth+.01);
    if (type==="log") expect(bounds.max.y).toBeCloseTo(OBSTACLES.log.top);
    if (type==="branch") {
      expect(bounds.min.y).toBeCloseTo(OBSTACLES.branch.bottom);
      expect(frame.boundingBox!.max.y).toBeGreaterThan(bounds.max.y);
    }
    gate.dispose();
  }
  frame.dispose();
});

it("keeps the waves continuous across pooled segments and moving under the board",()=>{
  for(const x of [-2.4,0,2.4]) {
    const a=swell(x,0,0);
    expect(swell(x,CONFIG.track.segmentLength,0)).toBeCloseTo(a,8);
    expect(swell(x,0,1)).not.toBeCloseTo(a,4);
  }
});

it("keeps all sculptures outside the race and previews the next course at the line",()=>{
  const material = new MeshStandardMaterial();
  const markers = new Waypoints(material);
  for (const [i,{location,start,end}] of LEVELS.entries()) {
    for (const second of [false,true]) {
      const g = sculpture(location,second);
      g.computeBoundingBox();
      expect(g.boundingBox!.min.x,location).toBeGreaterThan(3.5);
      g.dispose();
      markers.update(i,start+(second?1000:0));
      expect(markers.root.children[i*2+Number(second)].visible).toBe(true);
    }
    markers.update(i,end-25);
    expect(markers.root.children.filter(m=>m.visible)).toHaveLength(i===LEVELS.length-1?0:1);
  }
  markers.dispose();
  material.dispose();
});
