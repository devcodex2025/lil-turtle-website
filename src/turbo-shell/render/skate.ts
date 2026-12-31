import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { enhance } from "./materials";

function paint(color: string) {
  return new T.MeshStandardMaterial({color, roughness:0.34,metalness:0.16});
}

export class RocketSkate {
  readonly root = new T.Group();
  private readonly jet = new T.Group();
  private readonly wake = new T.Group();
  private readonly wheels: T.Mesh[] = [];
  private readonly stripe = paint("#ffd736");

  constructor() {
    const red = paint("#ed1535"), rubber = paint("#242438"), steel = paint("#bbd1df");
    const deck = new T.BoxGeometry(1.04,0.105,2.22,4,1,30);
    const pos = deck.attributes.position;
    for (let i=0;i<pos.count;i++) {
      const bend = Math.max(0,Math.abs(pos.getZ(i))-0.7);
      pos.setY(i, pos.getY(i)+bend*bend*1.15);
      pos.setX(i, pos.getX(i)*(1-bend*bend*1.6));
    }
    deck.computeVertexNormals();
    const board = new T.Mesh(deck,red);
    board.position.y = 0.235;
    this.root.add(board);
    for (const z of [-0.6,0.6]) {
      const axle = new T.Mesh(new T.CylinderGeometry(0.048,0.048,0.98,12),steel);
      axle.rotation.z = Math.PI/2;
      axle.position.set(0,0.13,z);
      this.root.add(axle);
      for (const side of [-1,1]) {
        const tire = new T.Mesh(new T.CylinderGeometry(0.127,0.127,0.15,20),rubber);
        tire.rotation.z = Math.PI/2;
        tire.position.set(0.438*side,0.128,z);
        const hub = new T.Mesh(new T.CylinderGeometry(0.084,0.084,0.158,12),this.stripe);
        tire.add(hub);
        this.wheels.push(tire);
        this.root.add(tire);
      }
    }
    for (const side of [-1,1]) {
      const trim = new T.Mesh(new RoundedBoxGeometry(0.058,0.026,1.39,2),this.stripe);
      trim.position.set(0.453*side,0.287,0);
      this.root.add(trim);
      const fin = new T.Mesh(new T.ConeGeometry(0.159,0.38,4),red);
      fin.position.set(0.316*side,0.468,-0.895);
      fin.scale.x = 0.25;
      fin.rotation.x = -0.55;
      this.root.add(fin);
      const foam = new T.Mesh(new T.ConeGeometry(0.205,2.65,12),new T.MeshBasicMaterial({
        color:"#adffff",transparent:true,opacity:0.52,depthWrite:false,
      }));
      foam.position.set(side*0.75,0.032,-1.52);
      foam.rotation.set(-Math.PI/2,0,-side*0.28);
      foam.scale.z = 0.36;
      this.wake.add(foam);
    }
    for (const [z,radius,material] of [[-0.94,0.185,steel],[-1.085,0.165,rubber]] as const) {
      const engine = new T.Mesh(new T.CylinderGeometry(radius,radius*0.9,0.285,24),material);
      engine.rotation.x = Math.PI/2;
      engine.position.set(0,0.278,z);
      this.root.add(engine);
    }
    for (const [radius,length,color] of [[0.147,0.99,"#ff5724"],[0.11,0.68,"#ffb321"],[0.075,0.41,"#fffed0"]] as const) {
      const flame = new T.Mesh(new T.ConeGeometry(radius,length,16),new T.MeshBasicMaterial({
        color,transparent:true,opacity:0.84,toneMapped:false,depthWrite:false,blending:T.AdditiveBlending,
      }));
      flame.position.z = -length/2;
      flame.rotation.x = -Math.PI/2;
      this.jet.add(flame);
    }
    this.jet.position.set(0,0.278,-1.21);
    this.root.add(this.jet,this.wake);
    this.root.traverse(o => { if(o instanceof T.Mesh && !o.material.transparent) o.castShadow=true; });
  }

  wear(color: string) { this.stripe.color.set(color); }
  update(time: number, distance: number, boost: number, moving: boolean, grounded: boolean) {
    this.wake.visible = moving && grounded;
    this.wake.scale.z = 0.81+boost*0.45+Math.sin(time*21)*0.055;
    this.jet.scale.z = (moving ? 0.76 : 0.72)+boost*1.35+0.13*Math.sin(time*32);
    for (const wheel of this.wheels) wheel.rotation.y = distance/0.127;
  }
}

export function launchPad() {
  const ramp = new T.Group();
  const base = new T.Mesh(new RoundedBoxGeometry(2,0.15,3,2),enhance(paint("#f95a26")));
  ramp.add(base);
  const white = enhance(new T.MeshBasicMaterial({color:"#fff8af"}));
  for (const z of [-0.92,0,0.92]) for (const side of [-1,1]) {
    const bar = new T.Mesh(new T.BoxGeometry(0.9,0.05,0.22),white);
    bar.position.set(side*0.38,0.082,z);
    bar.rotation.y = -side*0.52;
    ramp.add(bar);
  }
  ramp.rotation.x = 0.108;
  return ramp;
}
