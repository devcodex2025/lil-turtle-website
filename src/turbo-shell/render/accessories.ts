import * as T from "three";
import { redCap } from "./rocket";
import type { Loadout } from "./characters";

// Coordinates are in the original model's space. The entire outfit follows the neck bone.
export function createAccessories() {
  const root = new T.Group();
  const pieces = new Map<string, T.Group>();
  const gold = "#ffae29", ink = "#181d2b";
  function group(key: string) {
    const part = new T.Group();
    root.add(part);
    pieces.set(key, part);
    return part;
  }
  function piece(parent: T.Group, geometry: T.BufferGeometry, color: string, x: number, y: number, z: number) {
    const mesh = new T.Mesh(geometry, new T.MeshStandardMaterial({ color, roughness: 0.38 }));
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }
  function oval(parent: T.Group, color: string, x: number, y: number, z: number, w: number, h: number, d: number) {
    const obj = piece(parent, new T.SphereGeometry(1, 24, 14), color, x,y,z);
    obj.scale.set(w,h,d);
    return obj;
  }
  function band(parent: T.Group, color: string, y: number, radius: number, height: number) {
    return piece(parent, new T.CylinderGeometry(radius, radius, height, 32), color, 0,y,0.24);
  }

  group("cap").add(redCap());
  const bowler = group("bowler-hat");
  oval(bowler, ink, 0,1.404,0.24, 0.45,0.033,0.43);
  oval(bowler, ink, 0,1.46,0.24, 0.327,0.285,0.32);
  band(bowler, "#717883", 1.46,0.33,0.063);
  const top = group("tophat");
  oval(top, ink, 0,1.404,0.24, 0.45,0.035,0.43);
  piece(top, new T.CylinderGeometry(0.355,0.296,0.41,32), ink, 0,1.62,0.24);
  band(top, gold, 1.47,0.318,0.058);
  top.rotation.z = 0.07;
  top.position.x = 0.1;
  const wizard = group("magic-1");
  oval(wizard, "#613989", 0,1.416,0.24, 0.53,0.06,0.5);
  const cone = new T.CylinderGeometry(0.005,0.36,0.51,32,16);
  const points = cone.attributes.position;
  for (let i=0; i<points.count; i++) {
    const t = points.getY(i) / 0.51 + 0.5;
    points.setX(i, points.getX(i) - 0.38*t**3);
    points.setY(i, points.getY(i) - 0.22*t**6);
  }
  cone.computeVertexNormals();
  piece(wizard, cone, "#9457c0", 0,1.675,0.24);
  band(wizard, gold, 1.49,0.334,0.071);
  piece(wizard, new T.OctahedronGeometry(0.11), "#ffcb51", 0,1.495,0.589);
  const santa = group("santa");
  santa.name = "holiday-outfit";
  const red = "#e31038", fur = "#fff8eb";
  piece(santa, cone.clone().scale(1.12,1.13,1.12),red,0,1.70,0.24);
  oval(santa,fur,-0.43,1.74,0.24,0.125,0.125,0.125);
  piece(santa,new T.TorusGeometry(0.373,0.077,10,32).rotateX(Math.PI/2),fur,0,1.43,0.24);
  const collar = new T.TorusGeometry(0.327,0.072,10,32).rotateX(Math.PI/2);
  piece(santa,collar,"#008452",0,0.867,0.21);
  piece(santa,collar.clone(),red,0,0.804,0.21);
  for (const side of [-1,1]) {
    const tail = new T.BoxGeometry(0.135,0.36,0.065);
    piece(santa,tail,red,side*0.085,0.66,0.551).rotation.z = side*0.17;
    piece(santa,new T.BoxGeometry(0.14,0.055,0.07),fur,side*0.11,0.52,0.551);
  }
  oval(santa,gold,0,0.83,0.59,0.065,0.07,0.065);
  const crown = group("crown");
  band(crown, gold, 1.44,0.35,0.13);
  band(crown, "#ffe780", 1.388,0.36,0.037);
  for (let i=0; i<8; i++) {
    const a = i*Math.PI/4, x = Math.sin(a), z = Math.cos(a);
    const spike = piece(crown, new T.ConeGeometry(0.128,0.235,4), gold, x*0.324,1.605,0.24+z*0.324);
    spike.rotation.y = a;
    spike.rotateX(0.18);
    oval(crown, "#ffdf70", x*0.35,1.74,0.24+z*0.35, 0.037,0.044,0.037);
    piece(crown, new T.OctahedronGeometry(0.056), "#14d4ee", x*0.363,1.446,0.24+z*0.363);
  }
  crown.position.y = -0.033;
  const horns = group("horn-1"), glasses = group("shades"), moustache = group("moustache");
  oval(glasses, "#168ccf", 0,1.255,0.612, 0.17,0.028,0.035);
  for (const side of [-1,1]) {
    const horn = piece(horns, new T.ConeGeometry(0.098,0.26,16), "#ffd78c", side*0.295,1.465,0.256);
    horn.rotation.z = -side*0.42;
    oval(glasses, "#148cdc", side*0.241,1.225,0.574, 0.206,0.162,0.058).rotation.y = side*0.38;
    oval(glasses, "#0c1425", side*0.251,1.225,0.597, 0.188,0.142,0.057).rotation.y = side*0.38;
    oval(glasses, "#dffaff", side*0.222,1.293,0.651, 0.05,0.014,0.009);
    oval(glasses, "#148cdc", side*0.39,1.25,0.37, 0.019,0.024,0.185);
    oval(moustache, "#492218", side*0.113,1.018,0.683, 0.133,0.046,0.052).rotation.z = -side*0.22;
    oval(moustache, "#492218", side*0.24,1.028,0.677, 0.078,0.023,0.034).rotation.z = side*0.55;
  }
  return {
    root,
    wear(look: Loadout) {
      for (const [key, part] of pieces) {
        part.visible = key === look.hat || (key === "shades" && look.shades) || (key === "moustache" && look.moustache);
      }
    },
  };
}
