import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { CONFIG } from "../core/config";
import { FINISH_APPROACH, isFlightRide, LEVELS } from "../core/levels";
import { enhance, type MaterialSet } from "./materials";
import { Parts } from "./parts";
import { swell } from "./waves";

// The last simulation step can land a fraction of a metre beyond the line.
const maxStep = CONFIG.speed.max * CONFIG.turbo.speedMultiplier * CONFIG.step;

function frame(sideView=false) {
  const parts = new Parts();
  const navy = "#10213b", gold = "#ffac1f";
  // Extend below the road so even a diving plane passes between the pylons.
  for (const side of [-1,1]) {
    // A narrowing run of chequered pennants leads to the arch.
    for (const z of sideView ? [] : [12,28,48,72]) {
      const pole = side * (4.12 + z*.009);
      parts.add(new T.CylinderGeometry(.055,.08,4,6),gold,pole,1.5,z);
      for (let row=0;row<3;row++) for (let col=0;col<4;col++) {
        parts.add(new T.BoxGeometry(.27,.27,.08),(row+col)%2 ? navy : "#fffef2",
          pole+side*(col+.5)*.27,3.34-row*.27,z);
      }
    }
    const x = side * 4.25;
    parts.add(new T.CylinderGeometry(0.21,0.26,8.6,12),navy,x,1.1,0);
    for (const y of [-3,0.32,3.98,5.52]) {
      parts.add(new T.CylinderGeometry(0.3,0.3,0.36,12),gold,x,y,0);
    }
    for (let i = -2; i <= 3; i++) {
      parts.add(new T.CylinderGeometry(0.265,0.265,0.38,12),"#35f5a8",x,i+0.05,0);
    }
    parts.add(new T.SphereGeometry(0.24,12,8),"#ffe77b",x,5.72,0);
  }
  parts.add(new RoundedBoxGeometry(9.35,1.55,0.48,2,0.16),navy,0,4.88,0);
  return parts.finish();
}

function checkers() {
  const geometry = new T.PlaneGeometry(8.4,1.4,18,3).rotateX(-Math.PI/2).toNonIndexed();
  const colors = new T.BufferAttribute(new Float32Array(geometry.attributes.position.count*3),3);
  const ink = new T.Color("#071224");
  for (let i=0; i<colors.count; i++) {
    const tile = Math.floor(i/6);
    if ((tile + Math.floor(tile/18)) % 2) colors.setXYZ(i,1,1,1);
    else colors.setXYZ(i,ink.r,ink.g,ink.b);
  }
  geometry.setAttribute("color",colors);
  return geometry;
}

/** A single visual marker shared by all courses. It never enters the collision pool. */
export class FinishGate {
  readonly root = new T.Group();
  private readonly arch = frame();
  private readonly sideArch = frame(true);
  private readonly stripe = checkers();
  private stripeStage = -1;
  private readonly banner = new T.PlaneGeometry(9.3,1.55);
  private readonly texture = new T.TextureLoader().load("/turbo-shell/finish.svg");
  private readonly sign = enhance(new T.MeshBasicMaterial({map:this.texture, toneMapped:false, alphaTest:0.5}));

  constructor(materials: Pick<MaterialSet,"solid" | "glow">) {
    this.texture.colorSpace = T.SRGBColorSpace;
    const sign = new T.Mesh(this.banner,this.sign);
    sign.position.set(0,4.88,0.245);
    this.root.name = "finish-gate";
    this.root.visible = false;
    this.root.add(new T.Mesh(this.arch,materials.solid),sign,new T.Mesh(this.stripe,materials.glow));
  }

  update(stage: number, distance: number, time: number) {
    const {end,ride} = LEVELS[stage];
    const remaining = end - distance;
    this.root.visible = remaining <= FINISH_APPROACH && remaining >= -maxStep;
    if (!this.root.visible) return;
    this.root.position.z = -remaining;
    if (stage === this.stripeStage && ride !== "surf") return;
    this.stripeStage = stage;
    // Keep the pillars and banner behind the runner for the side-on finish.
    const sideView = LEVELS[stage].location === "peaks";
    const [arch,sign,line] = this.root.children as T.Mesh[];
    arch.geometry = sideView ? this.sideArch : this.arch;
    arch.rotation.y = sign.rotation.y = sideView ? Math.PI/2 : 0;
    arch.position.x = sideView ? -1.5 : 0;
    sign.position.set(sideView ? -1.255 : 0,4.88,sideView ? 0 : .245);
    line.scale.x = sideView ? .42 : 1;
    const p = this.stripe.attributes.position;
    for (let i=0; i<p.count; i++) {
      const wave = ride === "surf" ? swell(p.getX(i),end-p.getZ(i),time) : 0;
      p.setY(i,isFlightRide(ride) ? -2.95 : 0.045 + wave);
    }
    p.needsUpdate = true;
  }

  dispose() {
    this.arch.dispose();
    this.sideArch.dispose();
    this.stripe.dispose();
    this.banner.dispose();
    this.texture.dispose();
    this.sign.dispose();
  }
}
