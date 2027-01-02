import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { CONFIG } from "../core/config";
import { Parts } from "./parts";
import { OBSTACLES, type StaticObstacle } from "../core/types";

const cream = "#fff7de", red = "#ed3024", gold = "#ffb612", ink = "#122540";
const round = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w,h,d,2,r);
const oval = (w: number, h: number, d: number) => new T.SphereGeometry(1,24,14).scale(w,h,d);

export function airplane() {
  const root = new T.Group();
  root.name = "airplane";
  const paint = new T.MeshStandardMaterial({ vertexColors:true, roughness:0.35, metalness:0.14 });
  const hull = new Parts();
  // Local +Z points towards the nose. Low wings leave the cockpit open.
  hull.add(oval(0.43,0.39,1.14),gold,0,0.38,0);
  hull.add(oval(0.445,0.19,0.53),ink,0,0.63,-0.09);
  hull.add(oval(0.41,0.17,0.49),"#853225",0,0.67,-0.09);
  hull.add(oval(0.36,0.33,0.23),"#80e7fa",0,0.64,0.48);
  hull.add(round(2.74,0.14,0.73,0.07),gold,0,0.32,0.23);
  hull.add(round(1.16,0.1,0.36,0.05),red,0,0.49,-0.96);
  hull.add(oval(0.074,0.4,0.25).rotateX(-0.34),red,0,0.61,-0.97);
  for (const side of [-1,1]) {
    hull.add(round(0.24,0.15,0.74,0.074),red,side*1.28,0.32,0.23);
    hull.add(round(0.11,0.151,0.74,0.053),cream,side*1.11,0.32,0.23);
    hull.add(new T.CylinderGeometry(0.19,0.19,0.014,20),cream,side*0.8,0.393,0.24);
    hull.add(new T.CylinderGeometry(0.123,0.123,0.012,20),red,side*0.8,0.404,0.24);
    hull.add(oval(0.033,0.084,0.086),cream,side*0.066,0.76,-1.01);
    hull.add(oval(0.05,0.043,0.06),side < 0 ? "#35ff8a" : "#ff4b35",side*1.37,0.38,0.37);
  }
  for (const [z,r,d,c] of [[0.83,0.334,0.12,cream],[0.97,0.339,0.18,red],[1.083,0.299,0.06,ink]] as const) {
    hull.add(new T.CylinderGeometry(r,r,d,24).rotateX(Math.PI/2),c,0,0.39,z);
  }
  const rotor = new Parts();
  for (const side of [-1,1]) {
    rotor.add(oval(0.086,0.34,0.037).rotateY(0.36),ink,0,side*0.33,0);
    rotor.add(oval(0.056,0.082,0.041),gold,0,side*0.604,0);
  }
  rotor.add(oval(0.145,0.145,0.19),red,0,0,0.065);
  const propeller = new T.Mesh(rotor.finish(),paint);
  propeller.name = "propeller";
  propeller.position.set(0,0.39,1.16);
  root.add(new T.Mesh(hull.finish(),paint),propeller);
  return {root,propeller};
}

const gateTop = 4.3;
const gateBase = -2.6;

export function rooftopSupport() {
  const parts = new Parts();
  parts.add(new T.BoxGeometry(1.55,18,.93),"#28567d",0,gateBase-9,0);
  parts.add(new T.BoxGeometry(1.77,.22,1.06),ink,0,gateBase-.095,0);
  for (let i=0;i<8;i++) {
    parts.add(new T.BoxGeometry(1.34,.28,.04),"#85d4f4",0,gateBase-.68-i*1.6,.47);
  }
  return parts.finish();
}

// A shared arch spans the entire row so the plane can steer under any panel.
export function airGateFrame(city=false) {
  const parts = new Parts();
  const span = CONFIG.track.laneWidth * 1.5 + .4;
  const foot = -2.8;
  parts.add(new T.BoxGeometry(2*span,.22,.42),ink,0,gateTop,0);
  for (const x of [-span,span]) {
    parts.add(new T.BoxGeometry(.23,gateTop-foot,.38),ink,x,(gateTop+foot)/2,0);
    for (const y of [foot+.18,gateTop]) parts.add(round(.42,.38,.52,.06),gold,x,y,0);
    if (city) {
      parts.add(new T.BoxGeometry(.82,16,1.28),"#28567d",x,foot-8,0);
      parts.add(new T.BoxGeometry(.14,15,.05),"#71e4ff",x,foot-7.55,.65);
      continue;
    }
    parts.add(new T.CylinderGeometry(.95,.9,.24,9),"#70d056",x,foot,0);
    parts.add(new T.ConeGeometry(.9,1.6,9).rotateZ(Math.PI),"#886376",x,foot-.9,0);
  }
  return parts.finish();
}

export function airGate(kind: StaticObstacle) {
  const parts = new Parts();
  const spec = OBSTACLES[kind];
  const up = kind === "log", down = kind === "branch";
  const bottom = down ? spec.bottom : gateBase;
  const top = up ? spec.top : gateTop;
  const mid = (bottom + top) / 2;
  const width = spec.halfWidth * 2, depth = spec.halfDepth * 2;
  const color = up ? "#f87312" : down ? "#0059ee" : kind === "rock" ? "#e22436" : "#be3778";
  parts.add(round(width,top-bottom,depth,0.14),color,0,mid,0);
  for (const y of [bottom+0.19,top-0.19]) {
    parts.add(new T.BoxGeometry(width,0.14,depth+0.02),cream,0,y,0);
  }
  return parts.finish();
}
