import * as T from "three";
import { createAccessories } from "./accessories";
import type { SkinTint } from "./skin";
import type { Loadout } from "./characters";

// The original model has separate rigid joints, unlike the Mini/Crown skin.
// It shares the board, landing, steering and Turbo transforms with that rig.
export class ClassicRider {
  readonly root: T.Object3D;
  private readonly extras = createAccessories();
  private readonly body: T.Object3D;
  readonly head: T.Object3D;
  private readonly sides;
  private readonly bowler: T.Object3D;
  private readonly wizard: T.Object3D;
  private readonly shades: T.Object3D;

  constructor(source: T.Object3D, skin: SkinTint) {
    this.root = source.clone(true);
    this.root.visible = false;
    this.root.traverse(node => {
      if (node instanceof T.Mesh) {
        node.geometry = node.geometry.clone();
        node.material = node.material.clone();
        node.material.vertexColors = true;
        if (node.material.name === "skin" && !node.name.startsWith("hat_")) {
          const mat:T.MeshStandardMaterial = node.material;
          mat.onBeforeCompile = shader => skin.patch(shader);
        }
      }
    });
    const get = (name: string) => {
      const node = this.root.getObjectByName(name);
      if (!node) throw new Error("Missing classic joint " + name);
      return node;
    };
    this.body = get("body");
    this.head = get("head");
    this.extras.root.position.set(0,-0.91,-0.26);
    this.extras.root.scale.setScalar(1.12);
    this.head.add(this.extras.root);
    this.bowler = get("hat_bowler");
    this.wizard = get("hat_wizard");
    this.shades = get("glasses_blue");
    this.sides = ["L","R"].map(s => ({arm:get("arm"+s),leg:get("leg"+s),lid:get("lid"+s)}));
  }

  wear(look: Loadout) {
    this.bowler.visible = look.hat === "bowler-hat";
    this.wizard.visible = look.hat === "magic-1";
    this.shades.visible = look.shades;
    // Keep the two native hats and glasses. Fit the other accessories to the larger head.
    this.extras.wear({...look,hat:this.bowler.visible || this.wizard.visible ? "" : look.hat,shades:false});
  }

  pose(time:number, stride:number, bend:number, lean:number, yaw:number, air:boolean, menu:boolean) {
    const sway = Math.sin(time*2.2);
    this.body.position.set(0,0.36-bend*0.12,-0.18*bend);
    this.body.rotation.x = lean + bend*1.07;
    this.head.rotation.set(-lean*0.74 - bend*0.54,yaw,0.05*sway);
    this.head.position.y = 0.5 - bend*0.12;
    const blink = Math.max(0,1-Math.abs(time%3.4-2)*12);
    this.sides.forEach(({arm,leg,lid},i) => {
      const sign = i ? -1 : 1;
      const wave = menu && i ? Math.max(0,Math.sin(time*1.6))*1.8 : 0;
      arm.rotation.set(-sign*stride - 0.22 - bend*0.4,0,sign*((air ? 1.44 : 0.35)+wave));
      leg.rotation.x = sign*stride-this.body.rotation.x;
      leg.scale.y = 1-0.29*bend;
      lid.rotation.x = -0.72+blink*1.9;
    });
  }
}
