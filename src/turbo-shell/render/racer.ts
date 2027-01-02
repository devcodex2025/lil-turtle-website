import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { carById, type CarId } from "../core/cars";
import { Parts } from "./parts";
import { turtleEyes, turtleFace } from "./rocket";

const ink="#111327", rubber="#202030", chrome="#d0e3f6", red="#ff2916", white="#fffbee";
const green="#84ed57", gold="#ffca22", navy="#172358";
const oval=(x:number,y:number,z:number)=>new T.SphereGeometry(1,20,12).scale(x,y,z);
const box=(x:number,y:number,z:number,r=.04)=>new RoundedBoxGeometry(x,y,z,2,r);

function driver() {
  const p=turtleFace(green,"#aeff74");
  // Follow the round muzzle with an open smile and a pink tongue.
  for(const tongue of [false,true]) {
    const smile=new T.PlaneGeometry(1,1,20,5);
    const pos=smile.attributes.position;
    for(let i=0;i<pos.count;i++) {
      const x=pos.getX(i)*2, t=pos.getY(i)+.5;
      const a=x*(tongue ? .127 : .205), f=a/.205;
      const top=.119+.041*f*f, bottom=.012+.148*f*f;
      const y=bottom+(tongue ? .011+.039*t*(1-x*x) : t*(top-bottom));
      pos.setXYZ(i,a,y,.46-.063*f*f-.095*((.118-y)/.12)**2+(tongue ? .005 : 0));
    }
    smile.computeVertexNormals();
    p.add(smile,tongue ? "#ff516a" : "#2e132c",0,0,0);
  }
  // Headband, cushions and concentric ear cups.
  p.add(new T.TorusGeometry(.398,.05,8,36,Math.PI).scale(1,1,1.48),navy,0,.27,-.036);
  for(const s of [-1,1]) {
    for(const [x,r,c] of [[.399,.162,ink],[.436,.149,navy],[.463,.113,"#263884"]] as const) {
      p.add(oval(.057,r,r*.93),c,x*s,.251,-.038);
    }
    p.add(oval(.085,.022,.032).rotateZ(-s*.29).rotateY(s*.4),ink,.208*s,.482,.232);
  }
  // Taper each lock into a swept tip. The small forward lock is blue.
  for(const [x,y,z,h,w,color] of [
    [0,.582,.028,.37,.14,"#b01687"],[-.17,.553,.022,.32,.115,"#dc218f"],
    [.17,.56,.01,.31,.119,"#cb168e"],[-.292,.475,-.024,.256,.089,"#9c167b"],
    [.29,.477,-.036,.241,.09,"#ab1886"],[.053,.446,.323,.256,.078,"#0879d4"],
  ] as const) {
    const lock=new T.SphereGeometry(1,18,15);
    const points=lock.attributes.position;
    for(let i=0;i<points.count;i++){
      const t=points.getY(i)*.5+.5;
      const taper=z>.3 ? (1-t)*Math.sqrt(t)*2.45 : (1-t*t)*1.23;
      points.setXYZ(i,points.getX(i)*w*taper-.122*t**3+.045*t,t*h,
        points.getZ(i)*w*1.27*taper-(z>.3 ? .09 : .196)*t*t);
    }
    lock.computeVertexNormals();
    p.add(lock,color,x,y,z);
  }
  return p;
}

function cockpit() {
  const p=new Parts();
  p.add(oval(.31,.33,.236),green,0,.656,-.154);
  p.add(oval(.354,.35,.208),gold,0,.674,-.275);
  p.add(oval(.322,.32,.219),"#b75720",0,.672,-.293);
  p.add(new T.TorusGeometry(.207,.036,8,24).rotateX(-.47),ink,0,.738,.257);
  p.add(box(.39,.04,.047),ink,0,.735,.256);
  p.add(oval(.066,.066,.038),gold,0,.735,.274);
  for(const side of [-1,1]) {
    p.add(oval(.109,.11,.199).rotateY(-side*.28),green,side*.27,.719,.058);
    for(const z of [.016,.087]) p.add(oval(.033,.011,.035),"#0fa668",side*.27,.82,z);
    p.add(oval(.127,.123,.085),"#991626",side*.239,.753,.166);
    p.add(oval(.118,.123,.105),red,side*.209,.795,.243);
    p.add(oval(.053,.071,.07),red,side*.139,.755,.28);
  }
  return p;
}

function chassis(id:CarId) {
  const p=new Parts(), paint=carById(id).paint;
  const formula=id==="volt", buggy=id==="baja";
  const trim=formula ? "#42fbfc" : buggy ? ink : white;
  p.add(box(1.24,.17,1.82,.082),ink,0,.205,0);
  p.add(box(1.19,.347,1.74,.156),paint,0,.384,-.05);
  p.add(oval(.49,.133,.588),ink,0,.524,-.142);
  // Front cowling, air intake, splitter and lamps.
  if (formula) {
    p.add(box(.47,.349,1.12,.14).rotateX(.14),paint,0,.407,.63);
    p.add(box(.119,.025,.97).rotateX(.14),trim,0,.588,.605);
    p.add(box(1.64,.101,.33),navy,0,.165,1.063);
    p.add(box(1.6,.041,.07),trim,0,.188,1.201);
    for(const s of [-1,1]) {
      p.add(box(.072,.224,.42),paint,s*.797,.226,1.048);
      p.add(box(.32,.31,.633,.101),trim,s*.536,.309,-.058);
    }
  } else if(buggy) {
    p.add(box(1.17,.48,.82,.103),paint,0,.427,.673);
    p.add(box(.733,.23,.068),ink,0,.42,1.075);
    for(let i=-3;i<=3;i++) p.add(box(.037,.17,.04),chrome,i*.092,.421,1.111);
    p.add(box(1.34,.143,.162),rubber,0,.204,1.095);
    for(const s of [-1,1]) {
      p.add(box(.085,.029,.604),ink,s*.124,.669,.675);
      p.add(oval(.115,.115,.069),white,s*.457,.49,1.057);
      p.add(box(.364,.124,1.76),ink,s*.657,.544,-.008);
      p.add(box(.068,.694,.09),ink,s*.469,.819,-.628);
    }
    p.add(box(1,.085,.087),ink,0,1.14,-.628);
    for(let i=-2;i<=2;i++) p.add(oval(.083,.068,.052),white,i*.164,1.154,-.569);
  } else {
    p.add(box(1.45,.436,.885,.214),paint,0,.34,.716);
    p.add(oval(.655,.155,.476).rotateX(.18),paint,0,.433,.683);
    p.add(box(1.015,.139,.09,.068),ink,0,.265,1.13);
    p.add(box(1.308,.063,.22),red,0,.147,1.058);
    p.add(box(1.367,.048,.217),ink,0,.108,1.055);
    for(const s of [-1,1]) {
      p.add(oval(.194,.175,.394).rotateX(.27),paint,s*.516,.437,.716);
      p.add(oval(.109,.054,.163).rotateX(.65),ink,s*.505,.514,1.012);
      p.add(oval(.094,.049,.146).rotateX(.65),"#e2faff",s*.505,.529,1.024);
    }
    const emblem=new T.Shape();
    emblem.moveTo(-.096,.074);
    emblem.lineTo(.096,.074);
    emblem.quadraticCurveTo(.093,-.047,0,-.104);
    emblem.quadraticCurveTo(-.093,-.047,-.096,.074);
    p.add(new T.ExtrudeGeometry(emblem,{depth:.012,bevelEnabled:false}).rotateX(-1.09),gold,0,.575,.918);
    p.add(new T.OctahedronGeometry(.051).scale(.72,1,.28).rotateX(-1.09),ink,0,.594,.929);
  }
  // Rear wing, twin exhausts and tail lights remain visible in chase view.
  const wing=buggy ? .71 : formula ? .943 : .836;
  p.add(box(1.27,.262,.4,.086),paint,0,.404,-.811);
  p.add(box(1.285,.151,.093),ink,0,.385,-.991);
  p.add(box(1.45,.103,.31).rotateX(-.099),paint,0,wing,-.951);
  p.add(box(1.4,.032,.048),trim,0,wing+.01,-1.105);
  for(const s of [-1,1]) {
    p.add(box(.08,wing-.46,.145),ink,s*.384,(wing+.46)/2,-.901);
    p.add(box(.058,.176,.366),paint,s*.714,wing,-.949);
    p.add(box(.343,.084,.066),"#ff2346",s*.424,.403,-1.043);
    p.add(new T.CylinderGeometry(.086,.086,.19,14).rotateX(Math.PI/2),chrome,s*.246,.216,-1.027);
    p.add(oval(.064,.064,.009),ink,s*.246,.216,-1.124);
    p.add(box(.128,.218,.796,.06),paint,s*.572,.354,0);
  }
  return p;
}

function wheel(id:CarId) {
  const p=new Parts(), offroad=id==="baja";
  const disc=(r:number,w:number,color:string)=>p.add(new T.CylinderGeometry(r,r,w,28).rotateZ(Math.PI/2),color,0,0,0);
  disc(.249,.25,rubber);
  disc(.171,.256,ink);
  disc(.148,.26,chrome);
  disc(.119,.264,navy);
  disc(.049,.285,carById(id).paint);
  for(let i=0;i<6;i++) {
    const a=i*Math.PI/3;
    p.add(new T.BoxGeometry(.272,.034,.089).rotateX(a),chrome,0,-.077*Math.sin(a),.077*Math.cos(a));
  }
  if(offroad) for(let i=0;i<14;i++){
    const a=i*Math.PI/7;
    p.add(new T.BoxGeometry(.266,.045,.069).rotateX(a),ink,0,.245*Math.cos(a),.245*Math.sin(a));
  }
  return p.finish();
}

export class Racer {
  readonly root=new T.Group();
  private readonly head=new T.Group();
  private readonly eyes:T.Mesh;
  private readonly wheels:T.Mesh[]=[];
  private readonly cars=new Map<CarId,T.Mesh>();
  private readonly tires=new Map<CarId,T.BufferGeometry>();
  private readonly material=new T.MeshStandardMaterial({vertexColors:true,roughness:.42});
  private active?:CarId;

  constructor(private readonly shadows:boolean) {
    this.root.name="dash";
    this.head.position.set(0,.858,-.139);
    this.head.scale.setScalar(1.14);
    this.root.add(this.head,this.mesh(cockpit().finish()));
    this.eyes=this.mesh(turtleEyes().finish());
    this.eyes.position.y=.325;
    this.head.add(this.mesh(driver().finish()),this.eyes);
  }

  private mesh(geometry:T.BufferGeometry) {
    const m=new T.Mesh(geometry,this.material);
    m.castShadow=m.receiveShadow=this.shadows;
    return m;
  }

  private select(id:CarId) {
    if (this.active===id) return;
    if (this.active) this.cars.get(this.active)!.visible=false;
    if (!this.cars.has(id)) {
      const car=this.mesh(chassis(id).finish());
      car.name="car-"+id;
      this.cars.set(id,car);
      this.root.add(car);
      this.tires.set(id,wheel(id));
    }
    this.cars.get(id)!.visible=true;
    const tires=this.tires.get(id)!;
    for(let i=0;i<4;i++) {
      if(!this.wheels[i]) {
        this.wheels[i]=this.mesh(tires);
        this.wheels[i].name="wheel";
        this.root.add(this.wheels[i]);
      }
      this.wheels[i].geometry=tires;
      this.wheels[i].position.set((i%2 ? 1 : -1)*(id==="blaze" ? .646 : .704),
        id==="baja" ? .27 : .25,i<2 ? .631 : -.655);
    }
    this.active=id;
  }

  pose(id:CarId,distance:number,time:number,menu:boolean,drift:number,reduced:boolean) {
    this.select(id);
    const t=reduced ? 0 : time;
    this.head.rotation.set(.035*Math.sin(t*3),menu ? -.23+.083*Math.sin(t) : -.31*drift,.11*drift);
    this.eyes.scale.y=1.06-.99*Math.max(0,1-Math.abs(t%3.7-2)*10);
    this.wheels.forEach((wheel,i)=>{
      wheel.rotation.set(menu || reduced ? 0 : distance/wheel.position.y,i<2 ? -.36*drift : 0,0,"YXZ");
    });
  }

  dispose() {
    // The rig disposes mounted meshes. Release the cached variants too.
    for(const [id,tires] of this.tires) if (id!==this.active) tires.dispose();
  }
}
