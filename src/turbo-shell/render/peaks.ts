import * as T from "three";
import { CONFIG } from "../core/config";
import { Rng } from "../core/rng";
import { Parts } from "./parts";

const basalt="#425569", jade="#217575", moss="#69bb47", sun="#ffb62e", dark="#343649", sand="#db9759";
const box=(w:number,h:number,d:number)=>new T.BoxGeometry(w,h,d);
const crag=(x:number,y:number,z:number)=>new T.IcosahedronGeometry(1,1).scale(x,y,z);
const stone=(radius:number,h:number)=>new T.CylinderGeometry(radius,radius*.81,h,9);

// Build both lips from the same length used by the simulation. No hidden ground
// under a ravine, even in the middle lane.
export function peakPath(gap:boolean) {
  const p=new Parts();
  const length=CONFIG.track.segmentLength;
  const half=gap ? (length-CONFIG.track.mountainGap)/2 : length;
  const slabs=Math.round(half/2);
  for(const start of gap ? [0,length-half] : [0]) {
    const z=-start-half/2;
    p.add(box(7.98,2.4,half),basalt,0,-1.38,z);
    p.add(box(7.48,32,half),dark,0,-18.56,z);
    p.add(box(8.27,.24,half),jade,0,-.26,z);
    p.add(box(8.17,.17,half),"#985549",0,-.116,z);
    for(let i=0;i<slabs;i++) {
      const depth=half/slabs, at=-start-(i+.5)*depth;
      for(const lane of [-1,0,1]) {
        const color=["#deaa75","#e5b57b","#dca16c","#efc389"][(i*3+lane+1)%4];
        p.add(box(2.372,.15,depth-.031),color,lane*CONFIG.track.laneWidth,-.075,at);
      }
      // Exposed courses of masonry and trailing vines on the cliff face.
      p.add(box(.33,1.94,depth-.05),i%3 ? "#4b5e70" : "#536a78",3.91,-1.42,at);
      p.add(box(.31,.19,depth-.04),jade,3.98,-2.41,at);
      const height = 4 + (i*7)%5;
      p.add(new T.CylinderGeometry(1.01,.72,height,6).scale(1.6,1,depth*.49),
        i%2 ? "#344959" : "#354353",3,-2.53-height/2,at);
      if (i%4===1) {
        p.add(crag(1.31,.37,.89),jade,4.4,-5.2,at);
        p.add(crag(1.12,.31,.83),"#318a65",4.57,-5,at);
      }
      if(i%3===0) {
        p.add(box(.24,.61,.61).rotateX(.785),sun,4.05,-1.21,at);
        p.add(box(.24,.37,.37).rotateX(.785),jade,4.09,-1.21,at);
      } else {
        for (let j=0;j<3;j++) {
          const drop=.52+((i+j*7)%5)*.41;
          p.add(crag(.34,drop,.21),j%2 ? "#2b9154" : "#377e4e",4.09,-.41-drop,at+j*.38-.4);
        }
      }
      for(const side of [-1,1]) {
        p.add(box(.476,.18,depth-.026),i%2 ? jade : "#398578",side*3.847,-.084,at);
        p.add(box(.09,.045,depth),sun,side*3.648,.003,at);
        if(i%2) p.add(box(.175,.05,.175).rotateY(.785),"#ffe66c",side*3.905,.014,at);
      }
    }
    if(gap) {
      const lip=start===0 ? -half : -start;
      const sign=start===0 ? 1 : -1;
      p.add(box(8.23,.49,.59),sun,0,-.225,lip+sign*.295);
      p.add(box(8.23,.05,.108),"#fff9bd",0,.007,lip+sign*.513);
      for(let k=-3;k<=3;k++){
        p.add(box(.97,1.3,.42),k%2===0 ? "#725354" : "#5a464a",k*1.12,-1.1,lip+sign*.19);
        p.add(box(.44,.44,.08).rotateZ(.785),sun,k*1.12,-.935,lip);
      }
    }
  }
  return p.finish();
}

function idol(p:Parts,x:number,y:number,z:number) {
  // Squared jaw, golden eyes, stepped headdress and a turquoise inset.
  p.add(box(3.71,3.67,1.43),dark,x,y,z);
  p.add(box(3.35,3.19,1.18),sand,x,y,z+.38);
  p.add(box(1.85,1.13,.61),sun,x,y-.65,z+.81);
  for(const s of [-1,1]){
    p.add(box(1.22,.84,.45).rotateZ(.23*s),dark,x+.817*s,y+.18,z+.837);
    p.add(box(.88,.42,.321).rotateZ(.23*s),"#ffeb54",x+.817*s,y+.13,z+1.015);
    p.add(box(.414,1.53,.5),jade,x+1.666*s,y+.23,z+.74);
    p.add(new T.TorusGeometry(.413,.115,6,14),sun,x+s*1.827,y-.494,z+.879);
  }
  for(let i=-1;i<=1;i++) p.add(box(.28,.51,.163),dark,x+i*.459,y-.972,z+1.137);
  p.add(box(4.28,.493,2.05),jade,x,y+1.541,z);
  p.add(box(3.72,.198,2.06),sun,x,y+1.871,z);
  p.add(new T.OctahedronGeometry(.557),"#22ffcb",x,y+1.55,z+1.11);
}

export function peaksScenery(variant:number, sideView=false) {
  const p=new Parts(), rng=new Rng(409+variant);
  for(const side of sideView ? [-1] : [-1,1]) {
    // Distant spires and mist below the path leave the outline of each jump clear.
    for(let i=0;i<6;i++) {
      const x=side*rng.range(21,41), z=-i*7, y=rng.range(2,18);
      p.add(stone(5.9,46),i%2 ? "#3b8581" : "#599c94",x,y-23,z);
      p.add(crag(6.06,1.63,6.09),"#6bac69",x,y,z);
      p.add(crag(8.4,1.41,4.9),"#c9f9e9",side*rng.range(5.8,16),rng.range(-17,-10),z);
    }
    for(const k of [0,1]) {
      const cascade=k===0, z=cascade ? -12 : -31;
      const x=side*(cascade ? 12.5 : 11.4);
      const y=cascade ? 5.05 : rng.range(-2,.6);
      p.add(stone(4.85,31),basalt,x,y-15.5,z);
      p.add(stone(4.89,.73),jade,x,y-.45,z);
      p.add(stone(4.96,.32),moss,x,y-.09,z);
      for(let j=0;j<9;j++) {
        const h=rng.range(.49,1.41);
        p.add(crag(h,h*.91,h),"#29834d",x+side*rng.range(-1.75,2),y+.27,z+rng.range(-3.7,3.7));
        const drop=rng.range(1.33,5);
        p.add(new T.CylinderGeometry(.093,.042,drop,5),"#36964f",x-side*4.77,y-drop/2,z+j*.4-1.6);
      }
      // Alternate between a monumental shrine and a cluster of palms.
      if(!cascade && (side>0)===Boolean(variant)) {
        for(let step=0;step<6;step++) {
          const size=8.59-.76*step;
          p.add(box(size,1.194,size),step%2 ? "#b37045" : "#bf895d",x,y+.59+step*1.19,z);
          p.add(box(size+.29,.267,size+.29),jade,x,y+1.104+step*1.19,z);
        }
        if (sideView) {
          const face = new Parts();
          idol(face,0,0,0);
          const mask = face.finish().rotateY(Math.PI/2).translate(x+2.89,y+5,z);
          p.addPainted(mask);
        } else idol(p,x-side*.92,y+5,z+2.89);
        p.add(box(4.7,.82,4.7),sand,x,y+7.57,z);
        p.add(new T.OctahedronGeometry(1.02).scale(.72,1.55,.72),"#37ffd3",x,y+9.454,z);
      } else {
        for(let j=0;j<2;j++) {
          const tx=x+side*j*1.81, tz=z-1.87+j*3.58, height=rng.range(3.1,5.66);
          p.add(new T.CylinderGeometry(.163,.389,height,7).rotateZ(side*.125),"#85513d",tx,y+height/2,tz);
          for(let blade=0;blade<7;blade++) {
            const a=blade*2*Math.PI/7;
            p.add(crag(1.689,.216,.538).rotateZ(-.32).translate(1.24,-.28,0).rotateY(a),
              blade%2 ? "#7ad747" : "#218956",tx-side*height*.061,y+height,tz);
          }
        }
      }
    }
  }
  return p.finish();
}
