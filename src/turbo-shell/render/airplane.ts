import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { OBSTACLES, type ObstacleType } from "../core/types";

// Bake each assembly into one mesh. The propeller spins independently.
class Parts {
  private pieces: T.BufferGeometry[] = [];

  add(shape: T.BufferGeometry, paint: string, x: number, y: number, z: number) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    g.deleteAttribute("uv");
    g.translate(x, y, z);
    const color = new T.Color(paint);
    const data = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < data.length; i += 3) color.toArray(data, i);
    g.setAttribute("color", new T.BufferAttribute(data, 3));
    this.pieces.push(g);
  }

  finish() {
    return mergeGeometries(this.pieces);
  }
}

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

/** Chevron gates indicate altitude. Red towers close a lane at every height. */
export function airGate(kind: ObstacleType) {
  const parts = new Parts();
  const spec = OBSTACLES[kind];
  const up = kind === "log", down = kind === "branch";
  const bottom = down ? spec.bottom : -2.6;
  const top = up ? spec.top : 4.3;
  const mid = (bottom + top) / 2;
  const width = spec.halfWidth * 2, depth = spec.halfDepth * 2;
  const color = up ? "#f87312" : down ? "#0059ee" : kind === "rock" ? "#e22436" : "#be3778";
  parts.add(round(width,top-bottom,depth,0.14),color,0,mid,0);
  for (const y of [bottom+0.19,top-0.19]) {
    parts.add(new T.BoxGeometry(width,0.14,depth+0.02),cream,0,y,0);
  }
  const symbolY = up ? top-0.82 : down ? bottom+0.82 : mid;
  for (const side of [-1,1]) {
    const arrow = up || down;
    const tilt = arrow ? (up ? -1 : 1)*0.57 : 0.78;
    parts.add(new T.BoxGeometry(arrow ? 0.83 : 1.48,0.2,0.05).rotateZ(tilt*side),
      cream,arrow ? side*0.3 : 0,symbolY,depth/2+0.02);
  }
  return parts.finish();
}
