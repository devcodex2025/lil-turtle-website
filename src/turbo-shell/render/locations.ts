import { peaksScenery } from "./peaks";
import { reefScenery } from "./reef";
import { Parts } from "./parts";
import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { Rng } from "../core/rng";
import { OBSTACLES } from "../core/types";
import type { LEVELS } from "../core/levels";

export type Location = typeof LEVELS[number]["location"];

// Batch each stretch into a single draw. Decorations stay outside the three lanes.
export function landmarks(location: Exclude<Location,"jungle" | "lagoon">, variant: number) {
  if (location === "peaks") return peaksScenery(variant);
  if (location === "reef") return reefScenery(variant);
  const parts: T.BufferGeometry[] = [];
  const rng = new Rng(823+variant*67);
  function put(geometry:T.BufferGeometry, color:string, x:number,y:number,z:number) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.deleteAttribute("uv");
    g.translate(x,y,z);
    const col = new T.Color(color);
    const data = new Float32Array(g.attributes.position.count*3);
    for (let i=0;i<data.length;i+=3) col.toArray(data,i);
    g.setAttribute("color",new T.BufferAttribute(data,3));
    parts.push(g);
  }
  function box(c:string,x:number,y:number,z:number,w:number,h:number,d:number) {
    put(new T.BoxGeometry(w,h,d),c,x,y,z);
  }
  const white = "#fff9e7", navy = "#19395a", gold = "#ffc151";
  const lights = ["#ff2148", "#ffde46", "#30ffbd", "#ff75da", "#62dfff"];
  if (location === "noel") {
    // Leave headroom for a jumping rider, even at the lowest point of the swag.
    const z = variant ? -12 : -28;
    const cord = new T.QuadraticBezierCurve3(
      new T.Vector3(-4.6,6.6,z), new T.Vector3(0,3.8,z), new T.Vector3(4.6,6.6,z));
    put(new T.TubeGeometry(cord,20,0.036,5),navy,0,0,0);
    cord.getPoints(20).forEach(({x,y},i) => {
      put(new T.IcosahedronGeometry(0.15),lights[(i+variant)%5],x,y-0.12,z);
    });
    for (const side of [-1,1]) {
      for (let i=0;i<17;i++) box(i%2 ? white : "#e21a42",side*4.6,i*0.4+0.2,z,0.21,0.4,0.21);
      put(new T.IcosahedronGeometry(0.29,1),gold,side*4.6,6.9,z);
    }
  }
  for (const side of [-1,1]) {
    const x = (n:number)=>n*side;
    if (location === "circuit") {
      const red="#ee2534";
      for(let i=0;i<10;i++) {
        const z=-2-i*4;
        box(i%2 ? red : white,x(4.91),.275,z,.38,.55,4);
        box(navy,x(4.91),.61,z,.31,.12,4);
        const hill=new T.IcosahedronGeometry(1,1).scale(7,rng.range(3,7),6);
        put(hill,i%2 ? "#5ab94a" : "#419751",x(19),.3,z);
      }
      for(let i=0;i<4;i++) {
        const z=-5-i*10;
        const h=rng.range(1.5,2.7);
        box("#70442a",x(7),h/2,z,.42,h,.42);
        for(let j=-1;j<=1;j++) put(new T.IcosahedronGeometry(1,1).scale(1.33,1.6,1.31),
          j ? "#49b638" : "#78d927",x(7),h+(j ? .29 : 1.13),z+1.13*j);
        if(i%2===0) {
          box(navy,x(5.27),1.89,z,.085,3.78,.085);
          for(let a=0;a<4;a++) for(let b=0;b<3;b++) {
            box((a+b)%2 ? white : navy,x(5.27+.28*a+.14),3.59-.26*b,z,.28,.26,.065);
          }
        }
      }
      if((side===1)===!!variant) {
        // Grandstand with a striped canopy, seats and spectators.
        for(const dz of [-8,8]) box(navy,x(11),3,-20+dz,.28,6,.28);
        for(let j=0;j<4;j++) {
          box(j%2 ? red : white,x(9.8+j),1.25+.39*j,-20,1.1,2.5+.78*j,17);
          for(let k=0;k<21;k++) put(new T.IcosahedronGeometry(.248,0),rng.pick(lights),
            x(9.8+j),2.78+.78*j,-12-k*.8);
        }
        box(navy,x(11),6.39,-20,6,.26,18);
        for(let i=0;i<9;i++) box(i%2 ? red : white,x(11),6.61,-12-i*2,6.1,.24,2);
      }
    }
    if (location === "noel") {
      const star = new T.Shape();
      for (let i=0;i<10;i++) {
        const a = i*Math.PI/5, r = i%2 ? 0.22 : 0.49;
        if (!i) star.moveTo(0,r);
        else star.lineTo(Math.sin(a)*r,Math.cos(a)*r);
      }
      star.closePath();
      for (let i=0;i<4;i++) {
        const p=x(6.2), z=-5-i*10, s=rng.range(0.82,1.2);
        box("#733645",p,0.65,z,0.54,1.6,0.54);
        for (let k=0;k<3;k++) {
          const r=(1.72-k*0.32)*s, y=(2+k*1.15)*s;
          put(new T.ConeGeometry(r,2.6*s,10),k%2 ? "#098467" : "#005f54",p,y,z);
          put(new T.ConeGeometry(r*0.78,2.1*s,10),"#eaffff",p,y+0.34*s,z);
          for (let j=0;j<10;j++) {
            const a=j*Math.PI/5+k;
            put(new T.IcosahedronGeometry(0.16*s),lights[(j+k+i)%5],
              p+Math.cos(a)*r*0.91,y-0.96*s,z+Math.sin(a)*r*0.91);
          }
        }
        put(new T.ExtrudeGeometry(star,{depth:0.12,bevelEnabled:false}),"#ffdb21",p,5.8*s,z);
        for (let j=0;j<2;j++) {
          const w=j ? 0.68 : 1, px=x(4.45+j*0.94), dz=z+1.75;
          box(lights[(i+j+variant)%5],px,w/2,dz,w,w,w);
          box(gold,px,w/2,dz,0.16,w+0.03,w+0.03);
          box(gold,px,w/2,dz,w+0.03,w+0.03,0.16);
          for (const dir of [-1,1]) put(new T.TorusGeometry(0.13,0.04,4,8),gold,px+dir*0.13,w+0.12,dz);
        }
        // Warm chalet windows and a snow-covered gable behind the trees.
        const cx=x(12), cz=z+4, h=rng.range(3.3,5.2);
        box(i%2 ? "#ae4049" : "#455091",cx,h/2,cz,6,h,6);
        for (const dir of [-1,1]) {
          put(new T.BoxGeometry(4.4,0.38,7).rotateZ(-dir*0.52),white,cx+dir*1.84,h+0.92,cz);
          box(navy,x(8.95),2,cz+dir*1.55,0.16,1.9,1.55);
          for (const a of [-1,1]) for (const b of [-1,1])
            box("#ffda72",x(8.84),2+a*0.4,cz+dir*1.55+b*0.33,0.1,0.68,0.56);
        }
        box("#85384a",cx+1.8,h+1,cz,0.77,3,0.8);
        box(white,cx+1.8,h+2.5,cz,0.98,0.2,1);
      }
    }
    if (location === "skyline") {
      // Layers of glass towers, stepped rooftops and rooftop beacons.
      const glass=["#3778ad","#22527e","#6caad8","#478ab7"];
      for(let i=0;i<6;i++) {
        const z=-i*6.6-3, height=rng.range(-5,8);
        const px=x(rng.range(8.6,12)), wall=glass[(i+variant)%4];
        box(wall,px,height-15,z,5,30,5.9);
        for(let k=0;k<8;k++) {
          const y=height-.7-1.62*k;
          const strip=k%4===0 ? "#fed888" : "#a0dafa";
          box(strip,px,y,z+2.96,4.65,.46,.05);
          box(strip,px-x(2.51),y,z,.05,.46,5.45);
        }
        for(const edge of [-1,1]) box(navy,px+x(edge*2.45),height-7,z+2.96,.18,14,.16);
        box("#c5e9ff",px,height,z,5.27,.33,6.15);
        box(navy,px,height+.51,z,3.8,.9,4.4);
        if(i%2) {
          box(wall,px,height+1.3,z,2.7,1.1,3);
          box(white,px,height+3,z,.12,3,.12);
          put(new T.IcosahedronGeometry(.25,1),"#ff3744",px,height+4.5,z);
        } else {
          put(new T.CylinderGeometry(1.65,1.65,.15,20),"#38b6aa",px,height+1,z);
          for(const d of [-.63,.63]) box(white,px+d,height+1.09,z,.24,.05,1.62);
          box(white,px,height+1.09,z,1.3,.05,.25);
        }
        const far=x(rng.range(17,34)), roof=rng.range(0,17);
        box(glass[rng.int(4)],far,roof-17,z,7,34,7);
        for(const edge of [-2,0,2]) box("#a8d6f6",far+edge,roof-9,z+3.53,.51,18,.07);
        // Lower district visible through the air lane.
        const low=rng.range(-17,-9);
        box(wall,x(3.15),low-7,z,5.9,14,5.8);
        box("#649eca",x(3.15),low,z,5.95,.33,5.9);
        box(navy,x(3.2),low+.68,z,2,1.24,2);
      }
      for(let k=0;k<3;k++) {
        const h=rng.range(6,14), px=x(rng.range(12,22)), z=-k*13;
        for(let j=-1;j<=1;j++) put(new T.IcosahedronGeometry(1,1).scale(3.9,j===0?2.1:1.3,3),
          "#e9faff",px+3*j,h,z);
      }
      for(let i=0;i<8;i++){
        box("#66eeff",x(3.82),-.38,-i*5,.09,.08,2.7);
        put(new T.OctahedronGeometry(.18),gold,x(3.82),-.38,-i*5);
      }
    }
    if (location === "sky") {
      // Soft banks well below the flight path, plus a few clouds at eye level.
      for (let i=0;i<7;i++) {
        const z = -rng.range(0,40), px = x(rng.range(11,32));
        const y = i<5 ? rng.range(-12,-7) : rng.range(2,10);
        for (let j=0;j<4;j++) {
          const r = rng.range(1.8,4.3);
          put(new T.IcosahedronGeometry(1,1).scale(1.45*r,0.69*r,r),
            j===0 ? "#accdf7" : "#f5fbff",px+x(j*1.95),y+(j===0 ? -1 : rng.next()),z+j);
        }
      }
      // Suspended islands with a green rim and tiny cypresses.
      const p = x(10+rng.range(0,5)), z = -rng.range(4,33), y = rng.range(-4,0);
      put(new T.ConeGeometry(3.8,6,9).rotateZ(Math.PI),"#886376",p,y-3,z);
      put(new T.CylinderGeometry(3.96,3.7,0.48,9),"#70d056",p,y,z);
      for (let j=0;j<4;j++) {
        const h = rng.range(1.1,3.25);
        put(new T.ConeGeometry(0.72,h,7),j%2 ? "#098563" : "#22b969",p+x(j-1),y+h/2,z+rng.range(-1.5,1.5));
      }
      // Striped hot air balloons with underslung baskets.
      const bx = x(9+variant*4), by = side*2.5 + 2, bz = side>0 ? -7 : -31;
      for (let j=0;j<12;j++) {
        put(new T.SphereGeometry(2,3,12,j*Math.PI/6,Math.PI/6).scale(1,1.17,1),
          j%2 ? white : side>0 ? "#ff4933" : "#7d46de",bx,by,bz);
      }
      box("#994631",bx,by-3.14,bz,0.95,0.65,0.92);
      for (const k of [-1,1]) box(navy,bx+k*0.4,by-2.53,bz,0.06,0.85,0.06);
      for (let i=0;i<8;i++) {
        const mark = -i*5;
        box(white,x(3.77),-0.32,mark,0.08,0.08,2.1);
        put(new T.OctahedronGeometry(0.19),gold,x(3.77),-0.32,mark);
      }
    }
    if (location === "city") {
      const facades = ["#f48a72","#fcbd50","#52b4be","#ec6b88","#9eb2ff"];
      for (let i=0;i<5;i++) {
        const z = -4-i*8, h = rng.int(3)*2.45+6.2;
        const wall = facades[(i + variant*2 + (side===1 ? 2 : 0))%5];
        box(wall,x(10),h/2-1,z,6,h+2,7.86);
        box(white,x(10),h,z,6.6,0.32,8);
        box("#cc5941",x(10),h+0.39,z,6.2,0.5,7.8);
        for (let y=1.6;y<h;y+=2.45) for (const dz of [-2.36,0,2.36]) {
          box(white,x(6.96),y,z+dz,0.17,1.89,1.62);
          box(navy,x(6.85),y,z+dz,0.11,1.63,1.34);
          box("#74ccec",x(6.77),y+0.23,z+dz,0.055,0.94,1.14);
          box(white,x(6.69),y-0.88,z+dz,0.52,0.14,1.78);
        }
        for (let k=0;k<9;k++) box(k%2 ? white : "#eb494a",x(6.19),2.77,z+(k-4)*0.61,1.85,0.26,0.61);
        box(navy,x(4.54),1.67,z+3,0.12,3.6,0.12);
        box(gold,x(4.54),3.49,z+3,0.43,0.58,0.43);
        put(new T.ConeGeometry(0.47,0.32,4),navy,x(4.54),3.92,z+3);
      }
      for (let i=0;i<20;i++) box(i%2 ? white : "#ff5738",x(4),0.1,-i*2-1,0.35,0.27,2);
    }
    if (location === "alpine") {
      for (let i=0;i<4;i++) {
        const z = -10*i-4, h = rng.range(14,27);
        put(new T.ConeGeometry(12,h,6),"#6381a4",x(25),h/2,z);
        put(new T.ConeGeometry(6.6,h*0.52,6),"#e9fbff",x(25),h*0.74,z);
      }
      // Windblown banks outside the flags, with a blue layer under the powder.
      for (let i=0;i<10;i++) {
        const z = -i*4-2, height = rng.range(0.7,1.65), p = x(rng.range(5.36,5.96));
        put(new T.IcosahedronGeometry(1,1).scale(1.72,height,3.35),"#83b6de",p,0,z);
        put(new T.IcosahedronGeometry(1,1).scale(1.69,height*0.89,3.27),"#f3fdff",p,0.26,z);
      }
      for (let i=0;i<21;i++) {
        const z = -rng.range(0,40), s = rng.range(0.68,1.5), p=x(rng.range(6.3,16));
        box("#634749",p,0.34,z,0.31,2.8,0.31);
        for (let k=0;k<3;k++) {
          const r = (1.58-k*0.27)*s, y = (1.95+k*1.1)*s;
          put(new T.ConeGeometry(r,2.75*s,7),"#185361",p,y,z);
          put(new T.ConeGeometry(r*0.9,2.5*s,7),"#e4f5ff",p,y+0.28*s,z);
        }
      }
      for (let i=0;i<4;i++) {
        const z = -i*10-4;
        box(navy,x(4.47),1,z,0.072,2.4,0.072);
        box(side<0 ? "#fe3b3c" : "#168dff",x(4.93),1.82,z,0.92,0.64,0.065);
      }
    }
    if (location === "ocean") {
      for (let i=0;i<5;i++) {
        const z = -i*8-2;
        put(new T.SphereGeometry(0.315,10,6),"#ff6124",x(4.12),0.12,z);
        put(new T.CylinderGeometry(0.317,0.317,0.11,10),white,x(4.12),0.12,z);
      }
      const z = -rng.range(6,34), p = x(rng.range(8,12));
      put(new T.CylinderGeometry(1.92,1.37,0.78,8).scale(1,1,0.55),white,p,0.1,z);
      box(navy,p,2.53,z,0.083,5.3,0.083);
      for (const dir of [-1,1]) {
        const sail = new T.Shape();
        sail.moveTo(dir*0.12,0.67);
        sail.lineTo(dir*1.68,0.67);
        sail.lineTo(dir*0.12,dir===1 ? 5.05 : 3.85);
        sail.closePath();
        put(new T.ExtrudeGeometry(sail,{depth:0.055,bevelEnabled:false}),dir===1 ? "#ff664e" : white,p,0,z);
      }
      put(new T.IcosahedronGeometry(5,1).scale(1.36,0.4,1),"#edc378",x(17),-0.82,-19);
    }
    if (location === "temple") {
      for (let i=0;i<4;i++) {
        const z = -i*10-4;
        for (let step=0;step<4;step++) box("#59477e",x(12),step*1.35,z,12-step*2,1.4,9-step*1.3);
        box("#382e61",x(5.36),2.62,z,1.6,5.65,1.6);
        for (const y of [0.46,3.9,5.32]) box(gold,x(5.36),y,z,1.84,0.29,1.84);
        put(new T.OctahedronGeometry(0.91).scale(0.77,1.43,0.77),"#5cffed",x(5.36),6.8,z);
        box("#6afde0",x(4.53),2.32,z,0.075,2.43,0.19);
        if (side>0 && i===2) {
          box("#352952",0,5.6,z,12.5,0.9,1.6);
          box(gold,0,6.1,z,13,0.2,1.85);
          for (let k=-2;k<=2;k++) put(new T.OctahedronGeometry(0.68),gold,k*0.94,7.18-Math.abs(k)*0.27,z);
        }
      }
    }
  }
  return mergeGeometries(parts);
}

// Slope obstacles follow the same jump and Turbo rules as a fallen log.
export function snowDrift() {
  const {halfWidth,halfDepth,top} = OBSTACLES.log;
  const g = new T.SphereGeometry(1,24,12,0,2*Math.PI,0,Math.PI/2);
  const p = g.attributes.position;
  const colors = new T.BufferAttribute(new Float32Array(p.count*3),3);
  const blue = new T.Color("#397db4"), white = new T.Color("#ffffff");
  const arrowBlue = new T.Color("#0754e3");
  for (let i=0;i<p.count;i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const h = y*(1-0.13*Math.sin(6*x)**2);
    p.setXYZ(i,x*halfWidth,h*(top+0.05),z*halfDepth);
    const chevron = Math.abs(h+Math.abs(x)*0.85-0.74)<0.105 && Math.abs(x)<0.6;
    const color = chevron ? arrowBlue : blue.clone().lerp(white,T.MathUtils.smoothstep(h,0.18,0.82));
    colors.setXYZ(i,color.r,color.g,color.b);
  }
  g.setAttribute("color",colors);
  g.computeVertexNormals();
  return g;
}


// Circuit equivalents reuse the swept bounds and breakability of their core obstacles.
export function circuitObstacle(kind:"log"|"rock"|"barrier") {
  const p=new Parts(), spec=OBSTACLES[kind];
  const white="#fff7df", ink="#1c2440", red="#e82437";
  if(kind==="log") {
    const h=spec.top/3;
    for(const x of [-.7,0,.7]) for(let i=0;i<3;i++) {
      p.add(new T.CylinderGeometry(.35,.35,h,16).scale(1,1,spec.halfDepth/.35),
        i===1 ? white : red,x,(i+.5)*h,0);
      p.add(new T.CylinderGeometry(.167,.167,.022,16),ink,x,(i+1)*h-.011,0);
    }
  } else {
    const w=spec.halfWidth*2, d=spec.halfDepth*2, h=spec.top;
    const paint=kind==="rock" ? red : "#ffaf13";
    p.add(new T.BoxGeometry(w,h,d-.06),paint,0,h/2,0);
    for(const y of [.14,h-.14]) p.add(new T.BoxGeometry(w,.22,d),ink,0,y,0);
    for(const y of [.51,h-.51]) p.add(new T.BoxGeometry(w,.19,d),white,0,y,0);
    for(const side of [-1,1]) p.add(new T.BoxGeometry(.112,h-.52,d-.02),ink,side*(w/2-.13),h/2,0);
  }
  return p.finish();
}
