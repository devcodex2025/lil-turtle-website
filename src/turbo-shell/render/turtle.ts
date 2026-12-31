import { RocketSkate } from "./skate";
import * as T from "three";
import { CONFIG } from "../core/config";
import type { Simulation } from "../core/simulation";
import type { Loadout } from "./characters";
import { createAccessories } from "./accessories";

export type Mood = "menu" | "run" | "dead";

// The original GLB is one connected surface. Blend the neck and ankles instead
// of cutting holes in the mesh. A morph tucks the crest under fitted headwear.
function rigGeometry(source: T.BufferGeometry) {
  const geometry = source.clone();
  const pos = geometry.attributes.position, tucked = pos.clone();
  const indices = new Uint16Array(pos.count*4), weights = new Float32Array(pos.count*4);
  for (let i=0; i<pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const neck = T.MathUtils.smoothstep(y, 0.81, 1);
    const leg = (1 - T.MathUtils.smoothstep(y,0.035,0.34)) * T.MathUtils.smoothstep(Math.abs(x),0.08,0.18);
    indices[i*4+1] = 1;
    indices[i*4+2] = x < 0 ? 2 : 3;
    weights.set([1-neck-leg, neck, leg, 0], i*4);
    if (y > 1.35) {
      const k = T.MathUtils.smoothstep(y,1.35,1.53);
      tucked.setXYZ(i, x*(1-k*0.9), 1.35+(y-1.35)*0.24, z+(0.24-z)*k);
    }
  }
  geometry.setAttribute("skinIndex", new T.BufferAttribute(indices,4));
  geometry.setAttribute("skinWeight", new T.BufferAttribute(weights,4));
  geometry.morphAttributes.position = [tucked];
  return geometry;
}

export class TurtleRig {
  readonly root = new T.Group();
  private readonly skate = new RocketSkate();
  private readonly pivot = new T.Group();
  private readonly rider = new T.Group();
  private readonly outfit = createAccessories();
  private readonly head = new T.Bone();
  private readonly legs = [new T.Bone(), new T.Bone()];
  private readonly mesh: T.SkinnedMesh;
  private readonly accent = new T.Color();
  private landing = 0;
  private duck = 0;
  private hit = 0;

  constructor(model: T.Object3D, options: { shadows: boolean }) {
    const source = model.getObjectByName("model");
    if (!(source instanceof T.Mesh)) throw new Error("Missing Lil Turtle mesh");
    const material = new T.MeshStandardMaterial({ map: source.material.map, roughness: 0.62 });
    // The baked back projection has black smears on the head and shell.
    // Restore the skin and a hexagonal shell pattern only on the rear surface.
    material.onBeforeCompile = shader => {
      shader.uniforms.uAccent = { value: this.accent };
      shader.vertexShader = "varying vec3 restPoint;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nrestPoint = position;");
      shader.fragmentShader = "varying vec3 restPoint; uniform vec3 uAccent;\n" + shader.fragmentShader.replace("#include <map_fragment>", `
        #include <map_fragment>
        vec3 p = restPoint;
        float rear = (1.0-smoothstep(0.04,0.23,p.z))*smoothstep(0.91,1.0,p.y)*(1.0-smoothstep(1.38,1.49,p.y));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(0.115,0.48,0.285),rear);
        vec2 q = (p.xy-vec2(0.,0.54))/vec2(0.3,0.32);
        vec2 s = vec2(1.,1.732);
        vec2 a = mod(q+s*0.5,s)-s*0.5;
        vec2 b = mod(q,s)-s*0.5;
        vec2 h = abs(dot(a,a)<dot(b,b)?a:b);
        float edge = max(h.x, dot(h,vec2(0.5,0.866)));
        vec3 shell = mix(vec3(0.74,0.265,0.046), vec3(0.12,0.028,0.009), smoothstep(0.39,0.48,edge));
        shell = mix(shell,uAccent,1.0-smoothstep(0.29,0.34,length(q)));
        float back = (1.0-smoothstep(-0.23,-0.03,p.z))*smoothstep(0.18,0.29,p.y)*(1.0-smoothstep(0.83,0.96,p.y));
        diffuseColor.rgb = mix(diffuseColor.rgb,shell,back);
      `);
    };
    const mesh = this.mesh = new T.SkinnedMesh(rigGeometry(source.geometry), material);
    mesh.frustumCulled = false;
    const body = new T.Bone();
    mesh.add(body);
    body.add(this.head, ...this.legs);
    this.head.position.set(0,0.88,0.23);
    this.legs.forEach((leg,i) => leg.position.set(i ? 0.26 : -0.26,0.24,0));
    mesh.bind(new T.Skeleton([body,this.head,...this.legs]));
    this.outfit.root.position.copy(this.head.position).negate();
    this.head.add(this.outfit.root);
    this.rider.add(mesh);
    this.root.add(this.pivot);
    this.pivot.add(this.rider,this.skate.root);
    this.rider.position.y = 0.29;
    this.root.traverse(o => {
      if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = options.shadows;
    });
  }

  wear(look: Loadout) {
    this.mesh.morphTargetInfluences![0] = look.hat === "mohawk" ? 0 : 1;
    this.accent.set(look.color);
    this.skate.wear(look.color);
    this.outfit.wear(look);
  }
  land(strength: number) { this.landing = strength; }
  reset() { this.hit = this.duck = this.landing = 0; }

  update(mood: Mood, sim: Simulation, dt: number, time: number) {
    const menu = mood === "menu", dead = mood === "dead";
    const drift = menu ? 0 : T.MathUtils.clamp(sim.lane - sim.x/CONFIG.track.laneWidth,-1,1);
    const damp = T.MathUtils.damp;
    this.landing = Math.max(0,this.landing-dt*5);
    this.hit = dead ? Math.min(1,this.hit+dt*2) : 0;
    this.duck = damp(this.duck, sim.sliding && !menu ? 1 : 0, 22, dt);
    const arc = Math.sin(Math.PI*this.hit);
    const sway = Math.sin(time*2.2);
    const body = this.rider;
    this.pivot.rotation.y = damp(this.pivot.rotation.y, menu ? 0.86 : dead ? 0 : Math.PI - drift*0.32, 11, dt);
    this.pivot.rotation.z = damp(this.pivot.rotation.z, drift*0.21,14,dt);
    const air = !sim.grounded && !sim.falling;
    const onRamp = sim.grounded && sim.y > 0;
    this.pivot.rotation.x = damp(this.pivot.rotation.x, air ? -sim.vy*0.019 : onRamp ? -0.106 : 0,14,dt);
    this.skate.update(time,sim.d,sim.turboBlend,!menu && !dead,sim.grounded);
    body.position.y = 0.29 + arc*0.62;
    body.rotation.y = menu ? -0.84 : -0.36;
    body.rotation.z = damp(body.rotation.z, drift*0.18 + sway*0.027,14,dt);
    body.rotation.x = damp(body.rotation.x, menu ? 0 : 0.055 + this.duck*0.62 + sim.turboBlend*0.13 - arc*0.52,18,dt);
    body.scale.y = 1 - this.duck*0.59 - this.landing*0.14 + sway*0.013;
    this.head.rotation.set(-body.rotation.x*0.58 + sway*0.044, menu ? Math.sin(time)*0.16 : 0.34 + drift*0.25, -body.rotation.z*0.6);
    this.legs[0].rotation.x = this.legs[1].rotation.x = -body.rotation.x;
  }
  dispose() {
    this.mesh.skeleton.dispose();
    this.root.traverse(o => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
  }
}
