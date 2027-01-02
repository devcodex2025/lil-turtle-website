import * as T from "three";
import { Parts } from "./parts";
import type { SkinTint } from "./skin";
import type { Loadout } from "./characters";

const red="#f3223a", scarlet="#c01030", white="#fff9e9", gold="#ffcf25", ink="#271426";
const skin="#85cf91", light="#a5db8e", blue="#137be1", aqua="#19deda";
const oval = (x:number,y:number,z:number) => new T.SphereGeometry(1,20,12).scale(x,y,z);
const seam = (points:number[][],r:number) => new T.TubeGeometry(
  new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z))),16,r,6,false);

function flower(p:Parts,x:number,y:number,z:number,size:number,color:string) {
  for(let i=0;i<5;i++) {
    const angle=2*Math.PI*i/5;
    const petal=new T.SphereGeometry(1,8,6).scale(.34*size,.56*size,.17*size).rotateZ(angle);
    p.add(petal,color,x-Math.sin(angle)*.48*size,y+Math.cos(angle)*.48*size,z);
  }
  p.add(oval(.26*size,.26*size,.18*size),color===gold ? red : gold,x,y,z+.12*size);
}

// In headwear coordinates so the cap also fits the other riders and Turbo shell.
export function redCap() {
  const cap=new Parts();
  cap.add(new T.SphereGeometry(1,36,14,0,2*Math.PI,0,Math.PI/2).scale(.431,.288,.421),red,0,1.368,.223);
  cap.add(new T.CylinderGeometry(.428,.429,.035,36).scale(1,1,.98),scarlet,0,1.37,.223);
  cap.add(oval(.385,.038,.256).rotateX(.085),scarlet,0,1.366,.585);
  cap.add(oval(.382,.036,.255).rotateX(.085),red,0,1.38,.584);
  cap.add(oval(.05,.029,.05),scarlet,0,1.655,.223);
  cap.add(oval(.161,.132,.036).rotateX(-.39),white,0,1.49,.599);
  flower(cap,0,1.491,.643,.084,red);
  for (const side of [-1,1]) {
    cap.add(seam([[0,1.65,.223],[side*.175,1.586,.456],[side*.248,1.39,.565]],.007),scarlet,0,0,0);
    cap.add(oval(.014,.02,.02),"#841d31",side*.395,1.468,.195);
  }
  // Crest tips peeking out behind the cap in the clip.
  for(const [y,z,h] of [[1.626,-.019,.191],[1.53,-.132,.19],[1.422,-.19,.157]]) {
    cap.add(new T.ConeGeometry(.078,h,9).rotateX(-.61),"#a04983",0,y,z);
  }
  const mesh=new T.Mesh(cap.finish(),new T.MeshStandardMaterial({vertexColors:true,roughness:.64}));
  mesh.name="red-cap";
  return mesh;
}

export function turtleFace(tone=skin,cheeks=light) {
  const p=new Parts();
  p.add(oval(.416,.383,.382),tone,0,.262,0);
  p.add(oval(.347,.17,.254),cheeks,0,.163,.202);
  p.add(oval(.276,.118,.203),tone,0,.208,.27);
  for(const s of [-1,1]) {
    p.add(oval(.013,.026,.01).rotateZ(-s*.36),ink,s*.076,.233,.463);
  }
  p.add(seam([[-.197,.158,.389],[-.125,.13,.43],[0,.109,.445],[.125,.13,.43],[.197,.158,.389]],.011),ink,0,0,0);
  return p;
}

export function turtleEyes() {
  const p=new Parts();
  for(const s of [-1,1]) {
    p.add(oval(.115,.144,.062).rotateY(s*.48),ink,s*.226,0,.293);
    p.add(oval(.108,.136,.061).rotateY(s*.48),white,s*.226,0,.3);
    p.add(oval(.088,.117,.051).rotateY(s*.42),"#511d28",s*.218,-.009,.324);
    p.add(oval(.079,.102,.046).rotateY(s*.41),"#170e21",s*.218,-.002,.334);
    p.add(oval(.031,.034,.014),"#ffffff",s*.208-.022,.05,.38);
    p.add(oval(.014,.013,.009),white,s*.21+.02,-.06,.374);
  }
  return p;
}

// Shirt, belly and shell share one draw call. Their origin is the hip joint.
function body() {
  const p=new Parts();
  p.add(oval(.286,.136,.208),blue,0,.002,0);
  p.add(oval(.315,.312,.251),red,0,.229,0);
  // Follow the curved shell with inset seams instead of stacking flat plates.
  p.add(oval(.21,.258,.124),"#ffdb8e",0,.234,.18);
  const belly=(x:number,y:number)=>[x,y+.234,.18+.124*Math.sqrt(Math.max(0,1-(x/.21)**2-(y/.258)**2))];
  const line="#a3592c";
  p.add(seam([-.25,-.2,-.1,0,.1,.2,.25].map(y=>belly(0,y)),.006),line,0,0,0);
  for(const y of [-.081,.079]) {
    p.add(seam([-.19,-.12,0,.12,.19].map(x=>belly(x,y+.38*x*x)),.006),line,0,0,0);
  }
  for (const s of [-1,1]) {
    p.add(oval(.079,.27,.102).rotateZ(s*.13),red,s*.22,.228,.112);
    p.add(new T.ConeGeometry(.085,.18,3).rotateZ(Math.PI+s*.36),gold,s*.184,.406,.213);
    flower(p,s*.222,.302,.216,.071,s===1?gold:aqua);
    flower(p,s*.237,.142,.212,.075,s===1?aqua:gold);
    flower(p,s*.272,.214,.182,.042,"#ff85b6");
  }
  p.add(oval(.366,.386,.17),"#ffbe53",0,.235,-.163);
  p.add(oval(.349,.371,.213),"#c57131",0,.235,-.185);
  const plate=(a:number,r:number)=>[.349*r*Math.sin(a),.235+.371*r*Math.cos(a),-.185-.213*Math.sqrt(1-r*r)];
  const brown="#67321c";
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/3;
    p.add(seam([.43,.62,.81,.92,.99].map(r=>plate(a,r)),.011),brown,0,0,0);
    p.add(seam([plate(a,.43),plate(a+Math.PI/6,.38),plate(a+Math.PI/3,.43)],.011),brown,0,0,0);
  }
  return p;
}

function arm(side:number) {
  const p=new Parts();
  p.add(oval(.086,.167,.092),skin,0,-.205,.018);
  p.add(new T.CylinderGeometry(.118,.111,.162,18),red,0,-.068,0);
  p.add(oval(.117,.083,.112),red,0,.005,0);
  p.add(new T.CylinderGeometry(.114,.114,.024,18),gold,0,-.14,0);
  flower(p,0,-.043,.113,.075,gold);
  flower(p,0,-.03,-.113,.07,aqua);
  p.add(oval(.089,.096,.071),light,0,-.333,.045);
  for(let i=-1;i<=1;i++) {
    p.add(oval(.032,.066,.036).rotateZ(i*.15),light,i*.052,-.397+.018*Math.abs(i),.06);
  }
  p.add(oval(.04,.064,.04).rotateZ(-side*.63),light,-side*.073,-.321,.09);
  return p;
}

function leg(side:number) {
  const p=new Parts();
  p.add(oval(.087,.127,.09),skin,0,.195,0);
  p.add(oval(.133,.102,.147),blue,0,.288,0);
  p.add(new T.CylinderGeometry(.125,.126,.024,20),white,0,.246,0);
  p.add(oval(.128,.043,.203),ink,0,.038,.041);
  p.add(oval(.129,.045,.205),white,0,.055,.041);
  p.add(oval(.122,.096,.181),red,0,.103,.023);
  p.add(oval(.114,.058,.104),white,0,.086,.144);
  p.add(new T.CylinderGeometry(.111,.112,.044,18),scarlet,0,.171,0);
  for(let j=0;j<3;j++) p.add(oval(.07,.011,.011),white,0,.19-j*.015,.072+j*.029);
  p.add(oval(.01,.042,.042),aqua,side*.119,.111,.019);
  return p;
}

// Keep the same head pivot and shoe contact plane as the existing riders.
export class RocketRider {
  readonly root=new T.Group();
  readonly head=new T.Group();
  private readonly hips=new T.Group();
  private readonly eyes: T.Mesh;
  private readonly crest: T.Mesh;
  private readonly limbs;

  constructor(tint:SkinTint, shadows:boolean) {
    this.root.name="rocket-rider";
    const paint=new T.MeshStandardMaterial({vertexColors:true,roughness:.58});
    paint.onBeforeCompile=shader=>tint.patch(shader);
    const mount=(parent:T.Object3D,parts:Parts)=>{
      const mesh=new T.Mesh(parts.finish(),paint);
      mesh.castShadow=mesh.receiveShadow=shadows;
      parent.add(mesh);
      return mesh;
    };
    this.root.add(this.hips);
    this.hips.add(this.head);
    mount(this.hips,body());
    mount(this.head,turtleFace());
    this.eyes=mount(this.head,turtleEyes());
    this.eyes.position.y=.325;
    const hair=new Parts();
    for(let j=0;j<5;j++) hair.add(new T.ConeGeometry(.1,.205,8).rotateX(-.3),"#a04983",0,.691-.019*(j-2)**2,.264-j*.127);
    this.crest=mount(this.head,hair);
    this.limbs=[-1,1].map(side=>({
      side,arm:mount(this.hips,arm(side)),foot:mount(this.root,leg(side)),
    }));
  }

  wear(look:Loadout) {
    this.crest.visible=look.hat==="mohawk";
  }

  pose(time:number,stride:number,bend:number,lean:number,yaw:number,air:boolean,menu:boolean,skating:boolean) {
    const sway=Math.sin(time*2.2);
    this.hips.position.set(0,.36-.11*bend+.009*sway,-.16*bend);
    this.hips.rotation.set(lean+bend*1.07,0,.036*sway);
    this.head.position.set(0,.52-.13*bend,.23);
    this.head.rotation.set(-lean*.68-bend*.56+.03*sway,yaw,-this.hips.rotation.z*.6);
    this.eyes.scale.y=1-.96*Math.max(0,1-Math.abs(time%3.375-1.6)*11);
    for(const {arm,foot,side} of this.limbs) {
      const swing=stride*side;
      const spread=air ? 1.4 : skating ? .96+.23*side*sway : .39;
      arm.position.set(side*.297,.383,.03);
      arm.rotation.set(-swing*.86-.32-bend*.4,0,side*(spread+(menu ? .12*sway : 0)));
      foot.position.set(side*.179,Math.max(0,swing)*.097,swing*.13);
      foot.rotation.set(.26*swing,side*.14,0);
      foot.scale.y=1-.24*bend;
    }
  }
}
