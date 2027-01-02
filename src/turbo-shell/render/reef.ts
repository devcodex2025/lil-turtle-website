import * as T from "three";
import { Parts } from "./parts";
import { OBSTACLES, type StaticObstacle } from "../core/types";
import { Rng } from "../core/rng";

const gold="#ffb61b", orange="#fa641a", ink="#142f50", white="#ecffff", aqua="#01dfdf";
const oval=(x:number,y:number,z:number)=>new T.SphereGeometry(1,20,12).scale(x,y,z);

export function submarine() {
  const root=new T.Group(), hull=new Parts(), rotor=new Parts();
  root.name="submarine";
  hull.add(oval(.689,.41,1.05),gold,0,.466,0);
  hull.add(oval(.69,.227,1.051),orange,0,.402,0);
  hull.add(new T.TorusGeometry(.578,.068,8,36).rotateX(Math.PI/2),ink,0,.781,-.079);
  hull.add(new T.TorusGeometry(.575,.036,8,36).rotateX(Math.PI/2),aqua,0,.82,-.079);
  const glass=new T.Mesh(new T.SphereGeometry(1,36,20,0,Math.PI*2,0,Math.PI/2).scale(.584,.938,.584),
    new T.MeshPhongMaterial({color:"#9febff",transparent:true,opacity:.17,depthWrite:false,shininess:76}));
  glass.position.set(0,.813,-.079);
  root.add(glass);
  hull.add(new T.TorusGeometry(.57,.019,6,28,Math.PI).scale(1,1.625,1).rotateX(-.25),ink,0,.786,-.196);
  for(const side of [-1,1]) {
    hull.add(oval(.47,.074,.28).rotateY(side*.33),gold,.642*side,.38,-.12);
    hull.add(oval(.127,.127,.514),ink,side*.769,.385,-.19);
    hull.add(oval(.117,.117,.114),aqua,side*.769,.385,-.653);
    hull.add(oval(.154,.154,.117),ink,side*.309,.493,.896);
    hull.add(oval(.118,.118,.078),white,side*.309,.493,.966);
    hull.add(oval(.117,.117,.21),ink,side*.401,.155,-.03);
    hull.add(new T.CylinderGeometry(.046,.046,1.31,10).rotateX(Math.PI/2),ink,side*.401,.08,0);
    hull.add(oval(.117,.274,.2),orange,side*.36,.642,-.685);
  }
  hull.add(new T.TorusGeometry(.309,.055,8,30),ink,0,.44,-1.036);
  hull.add(new T.TorusGeometry(.313,.033,8,30),gold,0,.44,-1.081);
  for(let i=0;i<3;i++) {
    const a=i*Math.PI*2/3;
    rotor.add(oval(.065,.161,.042).rotateX(.32).rotateZ(a),white,-.133*Math.sin(a),.133*Math.cos(a),0);
  }
  rotor.add(oval(.083,.083,.083),orange,0,0,-.047);
  const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.34});
  const prop=new T.Mesh(rotor.finish(),paint);
  prop.name="sub-propeller";
  prop.position.set(0,.44,-1.09);
  root.add(new T.Mesh(hull.finish(),paint),prop);
  return {root,prop};
}

function coral(p:Parts,x:number,y:number,z:number,size:number,color:string) {
  for(const s of [-1,0,1]) {
    const h=size*(s===0 ? 1 : .72);
    p.add(new T.CylinderGeometry(.066*size,.12*size,h,7).rotateZ(-s*.55),color,x+s*.19*size,y+h*.4,z);
    p.add(new T.CapsuleGeometry(.068*size,.35*size,2,6),color,x+s*.37*size,y+h*.86,z);
  }
}

// Each lane's rock rises from the seabed or hangs from a cross-lane arch.
export function reefObstacle(kind:StaticObstacle) {
  const p=new Parts(), high=kind==="branch", low=kind==="log";
  const spec=OBSTACLES[kind], bottom=high ? spec.bottom : -4.9, top=low ? spec.top : 4.36;
  const paint=high ? "#4c49a6" : low ? "#9b3758" : kind==="rock" ? "#253b6b" : "#176691";
  const n=high ? 4 : low ? 6 : 9;
  const h=(top-bottom)/n;
  for(let i=0;i<n;i++) {
    const rim=(i===0 && high) || (i===n-1 && low);
    p.add(new T.CylinderGeometry(.99,.94,h,9).rotateY(.27*i).scale(spec.halfWidth,1,spec.halfDepth),
      rim ? (high ? "#54e5fe" : "#ff6444") : paint,0,bottom+(i+.5)*h,0);
    if (i%2) p.add(ovalRock(.64,.19,.2),high ? "#37d6da" : "#b85296",-.18,bottom+i*h,spec.halfDepth*.73);
  }
  if (!high) coral(p,.46,low ? -.253 : 1.78,spec.halfDepth*.89,.849,low ? "#ff9155" : "#ff57a6");
  return p.finish();
}

const ovalRock=(x:number,y:number,z:number)=>new T.IcosahedronGeometry(1,1).scale(x,y,z);
export function reefArch() {
  const p=new Parts();
  for(const side of [-1,1]) {
    p.add(new T.CylinderGeometry(.42,.54,9.34,9),"#263c76",4.27*side,-.14,0);
    coral(p,4.1*side,3.78,.1,1.34,"#ff699a");
  }
  p.add(new T.BoxGeometry(9.18,.65,.8),"#334c82",0,4.59,0);
  return p.finish();
}

export function reefScenery(variant:number) {
  const p=new Parts(), rng=new Rng(345+variant);
  p.add(new T.BoxGeometry(44,.8,40),"#458fbb",0,-5.15,-20);
  for(let i=0;i<32;i++) p.add(ovalRock(rng.range(1,3),.13,rng.range(.29,.93)),
    i%2 ? "#67c6d3" : "#399bbd",rng.range(-6,6),-4.8,rng.range(-40,0));
  for(const side of [-1,1]) {
    for(let i=0;i<8;i++) {
      const z=-2.5-5*i, x=side*rng.range(6.7,7.9), h=rng.range(-2.8,1.4);
      p.add(ovalRock(4.1,10,6.3),"#112e63",side*rng.range(10,13),rng.range(-4,3),z);
      p.add(ovalRock(2.6,3,3.4),"#194879",x,h-2.7,z);
      p.add(ovalRock(2.77,.43,3),"#2285a1",x,h-.3,z);
      coral(p,x-side*1.29,h-.14,z,rng.range(.9,1.93),i%2 ? "#ff5075" : "#ff945a");
      for(let k=0;k<4;k++) {
        const t=rng.range(1,4);
        p.add(new T.ConeGeometry(.195,t,6).rotateZ(.15*Math.sin(k+i)),"#0a9d89",x+.4*k*side,h+t*.45,z+.4*k);
        p.add(ovalRock(.315,.207,.42),k%2 ? "#ffd36b" : "#6feeee",x-side*1.67,h-.22,z+k*.48);
      }
      // Schools of striped fish and translucent-looking jellyfish bells.
      if(i%3!==0) for(let k=0;k<3;k++) {
        const fx=side*(4.7+k*.53), fy=h+2.4+.42*Math.sin(k+i), fz=z+.65*k;
        const color=i%2 ? "#ff872a" : "#ffde34";
        p.add(ovalRock(.33,.224,.13),color,fx,fy,fz);
        p.add(ovalRock(.074,.226,.135),white,fx,fy,fz);
        p.add(new T.ConeGeometry(.178,.23,5).rotateZ(side*Math.PI/2),color,fx+side*.369,fy,fz);
        p.add(ovalRock(.052,.052,.039),ink,fx-side*.19,fy+.06,fz+.08);
      }
      if(i%2) {
        p.add(new T.SphereGeometry(.55,12,6,0,Math.PI*2,0,1.68),"#65faff",side*5.17,h+4.3,z);
        for(let k=-2;k<=2;k++) p.add(new T.CylinderGeometry(.024,.017,.83-.11*Math.abs(k),5),
          "#72ddff",side*5.17+k*.167,h+3.99,z);
      }
    }
  }
  return p.finish();
}

export function bubbles() {
  const points=new T.BufferGeometry(), pos=new T.BufferAttribute(new Float32Array(264*3),3);
  points.setAttribute("position",pos);
  const mesh=new T.Points(points,new T.PointsMaterial({color:"#bdfaff",size:.084,transparent:true,opacity:.72,depthWrite:false}));
  mesh.frustumCulled=false;
  mesh.visible=false;
  return {mesh,update(time:number,distance:number) {
    for(let i=0;i<pos.count;i++) {
      const t=time*(.56+(i%7)*.1);
      pos.setXYZ(i,(i%2 ? 1 : -1)*(3.17+2.2*Math.sin(i*98.1)+.16*Math.sin(t+i)),(i*4.32+t)%10-4.4,-((i*8.19-distance%50+50)%50));
    }
    pos.needsUpdate=true;
  }};
}
