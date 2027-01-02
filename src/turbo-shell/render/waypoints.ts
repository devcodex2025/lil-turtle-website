import * as T from "three";
import { LEVELS } from "../core/levels";
import type { Location } from "./locations";
import { Parts } from "./parts";

const ink="#153452", cream="#fff5d0", gold="#ffb522", red="#eb3949";

/** One batched roadside sculpture for each half of a course. */
export function sculpture(place: Location, second: boolean) {
  const parts = new Parts();
  const add = (g:T.BufferGeometry, color:string, y:number, dx=0, z=0) =>
    parts.add(g,color,5.7+dx,y,z);
  const box = (color:string, y:number, w:number, h:number, depth:number) =>
    add(new T.BoxGeometry(w,h,depth),color,y);
  const disc = (color:string,y:number,r:number,z=0) =>
    add(new T.CylinderGeometry(r,r,.24,20).rotateX(Math.PI/2),color,y,0,z);
  const crown = (color:string, y:number) => add(new T.ConeGeometry(1.55,2,8),color,y);
  const gem = (color:string,y:number) => add(new T.OctahedronGeometry(1.35).scale(.85,1.55,.85),color,y);
  const mast = () => box(ink,2, .31,6,.31);
  switch (place) {
    case "jungle":
      mast();
      if (!second) {
        for (let i=0;i<7;i++) add(new T.IcosahedronGeometry(1,1).scale(.38,1.13,.25)
          .translate(0,.8,0).rotateZ((i-3)*.51),"#14ab72",4);
        for (const x of [-.45,.45]) add(new T.DodecahedronGeometry(.52),"#ba6333",4,x,.33);
      } else {
        for (let i=0;i<3;i++) {
          box(["#049b96","#ff623b",gold][i],2+i*1.4,1.65,1.32,1.5);
          for (const x of [-.4,.4]) add(new T.SphereGeometry(.22,8,6),ink,2.25+i*1.4,x,.76);
        }
        crown("#08845a",6.3);
      }
      break;
    case "city":
      mast();
      if (!second) {
        disc(ink,4.9,1.45);
        disc(cream,4.9,1.23,.18);
        add(new T.BoxGeometry(.15,.96,.15),ink,5.32,0,.32);
        add(new T.BoxGeometry(.73,.15,.15),red,4.9,.31,.32);
      } else {
        for (let i=0;i<3;i++) box([red,cream,"#009da7"][i],3.5+i*.8,2.3-i*.4,.76,1.6);
        add(new T.TorusGeometry(.67,.19,6,16),gold,6.2);
      }
      break;
    case "alpine":
      if (!second) gem("#48d9ff",3.6);
      else {
        mast();
        box(red,4.4,2.4,2.35,2);
        box(ink,4.85,2.44,1,2.06);
        box(cream,5.7,2.67,.25,2.28);
        box(ink,6.35,.23,1.2,.23);
      }
      break;
    case "ocean":
      if (!second) {
        for (let i=0;i<5;i++) add(new T.CylinderGeometry(1-i*.08,1.08-i*.08,1.15,10),i%2?cream:red,i*1.15+.4);
        box(gold,6,1.1,1.15,1.1);
        crown(red,7);
      } else {
        mast();
        for (let i=0;i<8;i++) add(new T.TorusGeometry(1.23,.36,6,6,Math.PI/4)
          .rotateZ(i*Math.PI/4),i%2?cream:red,3.7);
      }
      break;
    case "temple":
      if (!second) {
        for (let i=0;i<4;i++) box(i%2?gold:ink,1+i*1.25,2.2-i*.3,1.25,2.1-i*.28);
        gem("#54ffdc",6.8);
      } else {
        disc(gold,5.1,1.59);
        disc("#382369",5.1,1.32,.17);
        add(new T.OctahedronGeometry(1),"#78ffe4",5.1,0,.45);
      }
      break;
    case "peaks":
      box(ink,-5.65,2.42,13,2.55);
      box("#319053",.9,2.76,.4,2.83);
      for(let i=0;i<3;i++) box(i%2 ? "#1a7774" : "#ae7242",1.47+i*.7,2.09-i*.24,.72,2.05-i*.24);
      if(second) {
        disc(gold,4.3,1.36);
        disc(ink,4.3,1.09,.14);
        disc("#46e4a7",4.3,.79,.28);
        gem(gold,4.3);
      } else {
        box(gold,3.32,1.95,.27,1.95);
        gem("#6affce",4.59);
      }
      break;
    case "reef":
      box("#194779",-2.9,1.58,5,1.65);
      if (second) {
        box(gold,.23,2.1,1.2,1.21);
        box(ink,.48,2.2,.13,1.29);
        disc("#ff5874",.48,.27,.65);
      } else {
        for(let i=-2;i<=2;i++) add(new T.CapsuleGeometry(.24,1.61,4,8)
          .translate(0,.76,0).rotateZ(.47*i),"#ff9bb6",.12);
        add(new T.SphereGeometry(.614,16,12),cream,.376,0,.47);
      }
      break;
    case "circuit":
      mast();
      if (second) {
        add(new T.CylinderGeometry(1.08,.46,1.56,16),gold,3.88);
        for (const x of [-.88,.88]) add(new T.TorusGeometry(.45,.115,7,16),gold,4,x);
        box(gold,2.8,.64,.68,.64);
        box(ink,2.36,1.61,.29,1);
      } else {
        box(ink,3.8,1.23,3.22,.49);
        for (const [i,c] of [red,gold,"#10ff95"].entries()) disc(c,4.78-i,.416,.27);
      }
      break;
    case "skyline":
      box(ink,-6,1.6,16,1.8);
      box(cream,2,1.88,.24,2.04);
      if (!second) {
        for(let j=0;j<4;j++) box(j%2 ? red : cream,2.4+j*.76,.27,.78,.27);
        add(new T.IcosahedronGeometry(.32,1),red,5.5);
      } else {
        box(ink,3.5,.32,3,.32);
        add(new T.SphereGeometry(1.22,16,7,0,2*Math.PI,0,1.27).rotateZ(.68),cream,4);
        add(new T.SphereGeometry(.26),gold,5.43,-1.1);
      }
      break;
    case "sky":
      if (!second) {
        add(new T.TorusGeometry(1.38,.17,6,24),gold,3.6);
        for (let i=0;i<3;i++) add(new T.BoxGeometry(.25,1.25,.18).translate(0,.62,0)
          .rotateZ(i*2*Math.PI/3),cream,3.6);
        disc(red,3.6,.32);
      } else {
        add(new T.SphereGeometry(1,12,8).scale(1.45,1.2,3.6),"#af5cff",4);
        box(gold,2.75,.84,.66,1.8);
        add(new T.BoxGeometry(.18,2.7,1.1),cream,4,0,-2.5);
      }
      break;
    case "lagoon":
      mast();
      if (!second) {
        for (const x of [-.82,0,.82]) add(new T.CapsuleGeometry(.31,2,4,6)
          .rotateZ(-x*.58),"#ff7673",3.8,x);
      } else {
        for (let i=0;i<7;i++) add(new T.SphereGeometry(.5,8,6).scale(.67,1.54,.53)
          .translate(0,.46,0).rotateZ((i-3)*.39),i%2?"#cf8cff":"#ffc3ce",3.1);
        add(new T.SphereGeometry(.62,12,8),cream,3.2,0,.4);
      }
      break;
    case "noel":
      if (!second) {
        for (const [r,y] of [[1.3,1.1],[1,2.83],[.8,4.21]]) add(new T.SphereGeometry(r,12,8),cream,y);
        box(red,3.6,1.75,.28,1.6);
        for(const x of [-.3,.3]) add(new T.SphereGeometry(.14),ink,4.45,x,.73);
        add(new T.ConeGeometry(.21,.8,6).rotateX(Math.PI/2),gold,4.16,0,1);
        crown(red,5.74);
      } else {
        mast();
        add(new T.CylinderGeometry(.5,1.45,2.36,12),gold,4.2);
        add(new T.SphereGeometry(.42),red,3);
        add(new T.TorusGeometry(.48,.17,6,14),red,5.8);
      }
  }
  return parts.finish();
}

export class Waypoints {
  readonly root = new T.Group();
  private readonly markers: T.Mesh[][];
  constructor(material:T.Material) {
    this.markers = LEVELS.map(({location})=>[false,true].map(second=>{
      const mesh = new T.Mesh(sculpture(location,second),material);
      mesh.visible=false;
      this.root.add(mesh);
      return mesh;
    }));
  }
  update(stage:number,distance:number) {
    for (const mesh of this.root.children) mesh.visible=false;
    // The first sculpture of the next course is already visible past the line.
    for (let i=stage;i<=Math.min(stage+1,LEVELS.length-1);i++) {
      const local = distance-LEVELS[i].start;
      const sideView = LEVELS[stage].location==="peaks";
      const k = Math.max(0,Math.ceil((local-(sideView ? 60 : 50))/250));
      if (k>=8) continue;
      const mesh = this.markers[i][Number(k>=4)];
      mesh.position.z=local-(k*250+40);
      mesh.scale.x=sideView || k%2!==0 ? -1 : 1;
      mesh.visible=mesh.position.z>=-110;
    }
  }
  dispose() {
    for (const pair of this.markers) for (const mesh of pair) mesh.geometry.dispose();
  }
}
