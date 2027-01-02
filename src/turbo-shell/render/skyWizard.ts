import * as T from "three";
import { Parts } from "./parts";
import { turtleFace, turtleEyes } from "./rocket";

const blue="#1168d4", purple="#7145a8", plum="#432467", red="#f21b3a", gold="#ffbd27";
const oval=(x:number,y:number,z:number)=>new T.SphereGeometry(1,20,12).scale(x,y,z);

function hat() {
  const p=new Parts();
  const brim=oval(.555,.056,.493);
  const v=brim.attributes.position;
  for(let i=0;i<v.count;i++) v.setY(i,v.getY(i)+.106*(v.getX(i)/.555)**4);
  brim.computeVertexNormals();
  p.add(brim,plum,0,.51,0);
  const cone=new T.CylinderGeometry(.008,.372,.53,32,18);
  const a=cone.attributes.position;
  for(let i=0;i<a.count;i++) {
    const t=a.getY(i)/.53+.5;
    a.setXYZ(i,a.getX(i)-.401*t**3,a.getY(i)-.213*t**6,a.getZ(i)-.12*t*t);
  }
  cone.computeVertexNormals();
  p.add(cone,purple,0,.805,0);
  p.add(new T.CylinderGeometry(.29,.364,.105,32),gold,0,.61,0);
  p.add(new T.OctahedronGeometry(.132).scale(.87,1,.58),"#a64d25",0,.617,.339);
  p.add(new T.OctahedronGeometry(.111).scale(.87,1,.58),"#ffda51",0,.617,.364);
  return p;
}

function suit() {
  const p=new Parts();
  p.add(oval(.315,.355,.235),blue,0,-.045,0);
  p.add(oval(.345,.373,.185),gold,0,-.033,-.153);
  p.add(oval(.319,.347,.19),"#ad5429",0,-.034,-.173);
  p.add(new T.CylinderGeometry(.294,.279,.065,28).scale(1,1,.8),gold,0,-.2,0);
  p.add(oval(.078,.055,.029),"#ffe882",0,-.2,.233);
  p.add(oval(.15,.137,.048),"#b92041",0,.03,.215);
  const star=new T.Shape();
  for(let i=0;i<10;i++){
    const r=i%2 ? .055 : .119, x=Math.sin(i*Math.PI/5)*r, y=Math.cos(i*Math.PI/5)*r;
    if(i===0) star.moveTo(x,y); else star.lineTo(x,y);
  }
  star.closePath();
  p.add(new T.ExtrudeGeometry(star,{depth:.012,bevelEnabled:false}),gold,0,.031,.264);
  for(const s of [-1,1]) {
    p.add(oval(.111,.071,.105),red,s*.24,.174,.116);
    p.add(oval(.036,.036,.018),gold,s*.23,.164,.219);
  }
  return p;
}

function limb(wing:boolean) {
  const p=new Parts();
  if(wing) {
    p.add(oval(.104,.245,.102),blue,0,-.148,0);
    p.add(new T.CylinderGeometry(.093,.089,.098,16),red,0,-.329,0);
    p.add(oval(.079,.096,.065),"#87d991",0,-.403,0);
    for(let i=-1;i<=1;i++) p.add(oval(.031,.058,.042),"#9be79a",i*.047,-.46+.011*Math.abs(i),.004);
  } else {
    p.add(oval(.103,.169,.104),blue,0,-.078,0);
    p.add(new T.CylinderGeometry(.108,.093,.19,18),red,0,-.203,0);
    p.add(oval(.104,.08,.153),red,0,-.293,.036);
    p.add(oval(.097,.028,.142),"#9c1533",0,-.347,.037);
  }
  return p;
}

// The top row is fixed at the shoulders. Ripples travel towards the hem.
function cape() {
  const cloth=new T.PlaneGeometry(1,1,18,24);
  const p=cloth.attributes.position, uv=cloth.attributes.uv;
  const mesh=new T.Mesh(cloth,new T.MeshStandardMaterial({
    color:red,roughness:.68,side:T.DoubleSide,
  }));
  mesh.name="wizard-cape";
  function wave(t:number,boost:number,menu=false) {
    for(let i=0;i<p.count;i++){
      const x=2*uv.getX(i)-1, u=1-uv.getY(i);
      const fold=.05*Math.cos(x*3*Math.PI+.5*Math.sin(4*u-t));
      const ripple=Math.sin(9*u-6*t)*(.083+.045*boost);
      p.setXYZ(i,x*(.274+.19*u)+.087*u*Math.sin(6*u-3*t),
        .182-(menu ? .365 : 1.17)*u+.12*u*boost-.11*x*x*u,
        -.125-.213*Math.sin(Math.PI*u)-(menu ? .78 : .44)*u+u*(fold+ripple));
    }
    p.needsUpdate=true;
    cloth.computeVertexNormals();
  }
  wave(0,0);
  return {mesh,wave};
}

export class SkyWizard {
  readonly root=new T.Group();
  private readonly head=new T.Group();
  private readonly eyes:T.Mesh;
  private readonly suit=new T.Group();
  private readonly cape=cape();
  private readonly sides;

  constructor(shadows:boolean) {
    this.root.name="sky-wizard";
    this.root.visible=false;
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.49});
    const add=(parts:Parts,parent:T.Group)=>{
      const mesh=new T.Mesh(parts.finish(),material);
      parent.add(mesh);
      return mesh;
    };
    this.root.add(this.suit,this.head);
    add(turtleFace(),this.head);
    this.eyes=add(turtleEyes(),this.head);
    this.eyes.position.y=.325;
    add(hat(),this.head);
    add(suit(),this.suit);
    this.suit.add(this.cape.mesh);
    this.sides=[-1,1].map(side=>({side,arm:add(limb(true),this.suit),leg:add(limb(false),this.suit)}));
    this.root.traverse(mesh=>{
      if(mesh instanceof T.Mesh) mesh.castShadow=mesh.receiveShadow=shadows;
    });
  }

  pose(time:number,menu:boolean,boost:number,bank:number,reduced:boolean) {
    const t=reduced ? 0 : time;
    this.root.position.y=menu ? .746 : .65;
    this.root.rotation.y=menu ? -.09 : 0;
    this.suit.rotation.x=menu ? .38 : .99+.22*boost;
    this.head.position.set(0,menu ? .17 : .036,menu ? .226 : .396);
    this.head.rotation.set(.036*Math.sin(3*t),.12*Math.sin(t),-.18*bank);
    this.eyes.scale.y=1-.95*Math.max(0,1-Math.abs(t%4-2)*10);
    this.cape.wave(t,boost,menu);
    for(const {side,arm,leg} of this.sides) {
      arm.position.set(side*.266,.151,0);
      arm.rotation.set(-.21,0,side*(1.41+.13*Math.sin(t*3)-.38*boost)+.32*bank);
      leg.position.set(side*.144,-.281,0);
      leg.rotation.set(.17+side*.14*Math.sin(4*t),0,side*.125);
    }
  }
}
