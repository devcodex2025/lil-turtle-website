import { submarine } from "./reef";
import { Racer } from "./racer";
import { CARS, type CarId } from "../core/cars";
import { airplane } from "./airplane";
import { swell } from "./waves";
import { SkyWizard } from "./skyWizard";
import { RocketRider } from "./rocket";
import { ClassicRider } from "./classic";
import { snowboard, surfboard } from "./boards";
import { LEVELS, levelAt } from "../core/levels";
import { RocketSkate } from "./skate";
import * as T from "three";
import { CONFIG } from "../core/config";
import type { Simulation } from "../core/simulation";
import { SkinTint } from "./skin";
import { isClassic, type Loadout } from "./characters";
import { createAccessories } from "./accessories";

export type Mood = "wardrobe" | "menu" | "run" | "dead";

const STANCES = {
  sub: {height:.505, turn:0},
  car: {height:0, turn:0},
  cape: {height:0, turn:0},
  plane: {height:0.24, turn:0},
  run: {height:0, turn:0},
  skate: {height:0.29, turn:0.36},
  snowboard: {height:0.146, turn:1.02},
  surf: {height:0.105, turn:0.86},
};

// Use the same scutes and NFT accent on the back and the closed shell.
const PLATES = /* glsl */ `
  uniform vec3 uAccent;
  vec3 plates(vec2 q) {
    vec2 s = vec2(1.,1.732);
    vec2 a = mod(q+s*0.5,s)-s*0.5;
    vec2 b = mod(q,s)-s*0.5;
    vec2 h = abs(dot(a,a)<dot(b,b)?a:b);
    float edge = max(h.x, dot(h,vec2(0.5,0.866)));
    vec3 shell = mix(vec3(0.74,0.265,0.046), vec3(0.12,0.028,0.009), smoothstep(0.39,0.48,edge));
    shell = mix(shell,uAccent,1.0-smoothstep(0.29,0.34,length(q)));
    return shell;
  }
`;

function closedShell(accent: T.Color) {
  const shell = new T.Group();
  shell.name = "turbo-shell";
  shell.visible = false;
  const enamel = new T.MeshStandardMaterial({roughness:0.34});
  enamel.onBeforeCompile = shader => {
    shader.uniforms.uAccent = {value:accent};
    shader.vertexShader = "varying vec3 platePos;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>", "#include <begin_vertex>\nplatePos = position;");
    shader.fragmentShader = "varying vec3 platePos;" + PLATES + shader.fragmentShader.replace(
      "#include <map_fragment>", "diffuseColor.rgb = plates(platePos.xz * (2.75 - 0.72 * platePos.y));");
  };
  const dome = new T.Mesh(new T.SphereGeometry(1,40,16,0,2*Math.PI,0,Math.PI/2),enamel);
  dome.scale.set(0.64,0.54,0.64);
  const base = new T.Mesh(new T.SphereGeometry(1,32,12),new T.MeshStandardMaterial({color:"#ffd483"}));
  base.scale.set(0.62,0.25,0.62);
  const rim = new T.Mesh(new T.TorusGeometry(0.62,0.062,10,40),new T.MeshStandardMaterial({color:"#ffab25"}));
  rim.rotation.x = Math.PI/2;
  const streaks = new T.Group();
  for (const side of [-1,1]) {
    const arc = new T.Mesh(new T.TorusGeometry(0.8,0.021,6,28,side > 0 ? 2.7 : 1.8),
      new T.MeshBasicMaterial({color:side > 0 ? "#72ffdf" : "#fff598",toneMapped:false}));
    arc.rotation.set(Math.PI/2 + 0.14*side,0,side > 0 ? 0 : Math.PI);
    arc.position.y = 0.1;
    streaks.add(arc);
  }
  shell.add(dome,base,rim,streaks);
  return {shell,streaks};
}

// The original GLB is one connected surface. Blend the neck and ankles instead
// of cutting holes in the mesh. A morph tucks the crest under fitted headwear.
function rigGeometry(source: T.BufferGeometry) {
  const geometry = source.clone();
  const pos = geometry.attributes.position, tucked = pos.clone();
  const rounded = pos.clone(), normal = geometry.attributes.normal, roundedNormal = normal.clone();
  const direction = new T.Vector3(), surfaceNormal = new T.Vector3();
  const headCenter = new T.Vector3(0,1.15,0.234);
  const radii = new T.Vector3(0.408,0.39,0.385);
  const indices = new Uint16Array(pos.count*4), weights = new Float32Array(pos.count*4);
  for (let i=0; i<pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const neck = T.MathUtils.smoothstep(y, 0.81, 1);
    const foot = T.MathUtils.smoothstep(Math.abs(x),0.07,0.18);
    const leg = (1 - T.MathUtils.smoothstep(y,0.055,0.34)) * foot;
    const knee = leg * T.MathUtils.smoothstep(y,0.05,0.16);
    indices[i*4+1] = 1;
    indices[i*4+2] = x < 0 ? 2 : 3;
    indices[i*4+3] = x < 0 ? 4 : 5;
    weights.set([1-neck-leg, neck, leg-knee, knee], i*4);
    // Horns expose the scalp. Project the crest onto the skull and blend into
    // the brow, using the ellipsoid normal instead of the original hair normals.
    if (y > 1.29) {
      const blend = T.MathUtils.smoothstep(y,1.29,1.39);
      direction.set(x,y,z).sub(headCenter).divide(radii).normalize();
      surfaceNormal.copy(direction).divide(radii).normalize();
      direction.multiply(radii).add(headCenter);
      rounded.setXYZ(i, T.MathUtils.lerp(x,direction.x,blend),
        T.MathUtils.lerp(y,direction.y,blend), T.MathUtils.lerp(z,direction.z,blend));
      direction.fromBufferAttribute(normal,i).lerp(surfaceNormal,blend).normalize();
      roundedNormal.setXYZ(i,direction.x,direction.y,direction.z);
    }
    if (y > 1.35) {
      const k = T.MathUtils.smoothstep(y,1.35,1.53);
      tucked.setXYZ(i, x*(1-k*0.9), 1.35+(y-1.35)*0.24, z+(0.24-z)*k);
    }
  }
  geometry.setAttribute("skinIndex", new T.BufferAttribute(indices,4));
  geometry.setAttribute("skinWeight", new T.BufferAttribute(weights,4));
  geometry.morphAttributes.position = [tucked, rounded];
  geometry.morphAttributes.normal = [normal, roundedNormal];
  return geometry;
}

export class TurtleRig {
  readonly root = new T.Group();
  private readonly surf = surfboard();
  private readonly snow = snowboard();
  private readonly plane = airplane();
  private readonly skate = new RocketSkate();
  private readonly pivot = new T.Group();
  private sub?: ReturnType<typeof submarine>;
  private racer?: Racer;
  private wizard?: SkyWizard;
  private rocket?: RocketRider;
  private readonly classic?: ClassicRider;
  private readonly rider = new T.Group();
  private readonly outfit = createAccessories();
  private look?: Loadout;
  private festive = false;
  private readonly hips = new T.Bone();
  private readonly knees = [new T.Bone(), new T.Bone()];
  private readonly head = new T.Bone();
  private readonly legs = [new T.Bone(), new T.Bone()];
  private readonly mesh: T.SkinnedMesh;
  private readonly skin = new SkinTint();
  private readonly exposedScalp = {value:0};
  private readonly accent = new T.Color();
  private readonly turbo = closedShell(this.accent);
  private retract = 0;
  private landing = 0;
  private duck = 0;
  private hit = 0;

  constructor(model: T.Object3D, options: { shadows: boolean; classic?: T.Object3D }) {
    const source = model.getObjectByName("model");
    if (!(source instanceof T.Mesh)) throw new Error("Missing Lil Turtle mesh");
    const material = new T.MeshStandardMaterial({ map: source.material.map, roughness: 0.62 });
    // The baked back projection has black smears on the head and shell.
    // Restore the skin and a hexagonal shell pattern only on the rear surface.
    material.onBeforeCompile = shader => {
      this.skin.patch(shader);
      shader.uniforms.uExposedScalp = this.exposedScalp;
      shader.uniforms.uAccent = { value: this.accent };
      shader.vertexShader = "varying vec3 restPoint;\n" + shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nrestPoint = position;");
      shader.fragmentShader = "varying vec3 restPoint; uniform float uExposedScalp; " + PLATES + shader.fragmentShader.replace("#include <map_fragment>", `
        #include <map_fragment>
        vec3 p = restPoint;
        float rear = (1.0-smoothstep(0.04,0.23,p.z))*smoothstep(0.91,1.0,p.y)*(1.0-smoothstep(1.38,1.49,p.y));
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(0.115,0.48,0.285),rear);
        // Cover the painted crest before applying the player's chosen skin tint.
        float brow = smoothstep(0.085,0.23,abs(p.x));
        float scalp = smoothstep(1.285+0.06*brow,1.323+0.062*brow,p.y)*uExposedScalp;
        vec3 skin = mix(vec3(0.115,0.48,0.285), vec3(0.51,0.61,0.27), smoothstep(0.24,0.55,p.z));
        diffuseColor.rgb = mix(diffuseColor.rgb,skin,scalp);
        vec2 q = (p.xy-vec2(0.,0.54))/vec2(0.3,0.32);
        float back = (1.0-smoothstep(-0.23,-0.03,p.z))*smoothstep(0.18,0.29,p.y)*(1.0-smoothstep(0.83,0.96,p.y));
        diffuseColor.rgb = mix(diffuseColor.rgb,plates(q),back);
      `);
    };
    const mesh = this.mesh = new T.SkinnedMesh(rigGeometry(source.geometry), material);
    mesh.frustumCulled = false;
    mesh.add(this.hips, ...this.legs);
    this.hips.position.set(0,0.44,0.06);
    this.hips.add(this.head);
    this.head.position.set(0,0.44,0.17);
    this.legs.forEach((foot,i) => {
      foot.position.set(i ? 0.26 : -0.26,0.04,0);
      foot.add(this.knees[i]);
      this.knees[i].position.y = 0.12;
    });
    mesh.bind(new T.Skeleton([this.hips,this.head,...this.legs,...this.knees]));
    this.outfit.root.position.set(0,-0.88,-0.23);
    this.head.add(this.outfit.root);
    this.rider.add(mesh);
    if (options.classic) {
      this.classic = new ClassicRider(options.classic,this.skin);
      this.rider.add(this.classic.root);
    }
    this.root.add(this.pivot);
    this.skate.root.name = "skate";
    this.pivot.add(this.rider,this.plane.root,this.turbo.shell,this.skate.root,this.snow,this.surf.board);
    this.rider.position.y = 0.29;
    this.root.traverse(o => {
      if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = options.shadows;
    });
  }

  wear(look: Loadout) {
    this.look = look;
    if (this.festive) look = {...look, hat:"santa"};
    const rocket = look.id === "rocket";
    if (rocket && !this.rocket) {
      this.rocket = new RocketRider(this.skin,this.mesh.castShadow);
      this.rider.add(this.rocket.root);
    }
    if (this.rocket) {
      this.rocket.root.visible = rocket;
      if (rocket) this.rocket.wear(look);
    }
    if (this.classic) {
      this.classic.root.visible = isClassic(look.id);
      this.classic.wear(look);
    }
    this.mesh.visible = !rocket && !this.classic?.root.visible;
    const horns = look.hat === "horn-1";
    const morph = this.mesh.morphTargetInfluences!;
    morph[0] = look.hat === "mohawk" || horns ? 0 : 1;
    morph[1] = horns ? 1 : 0;
    this.exposedScalp.value = morph[1];
    this.skin.wear(look);
    this.accent.set(look.color);
    this.skate.wear(look.color);
    this.outfit.wear(look);
  }
  land(strength: number) { this.landing = strength; }
  reset() { this.retract = this.hit = this.duck = this.landing = 0; }

  update(mood: Mood, sim: Simulation, dt: number, time: number, stage = levelAt(sim.d), reducedMotion = false, car:CarId = CARS[0].id) {
    const menu = mood === "menu" || mood === "wardrobe", dead = mood === "dead";
    const festive = mood !== "wardrobe" && LEVELS[stage].location === "noel";
    if (festive !== this.festive) {
      this.festive = festive;
      if (this.look) this.wear(this.look);
    }
    const ride = LEVELS[stage].ride;
    const running = ride === "run";
    const racing = ride === "car";
    if (racing && !this.racer) {
      this.racer = new Racer(this.mesh.castShadow);
      this.pivot.add(this.racer.root);
    }
    if (this.racer) this.racer.root.visible = racing;
    const magic = ride === "cape";
    const diving=ride==="sub";
    const flying = ride === "plane" || magic || diving;
    if (diving && !this.sub) {
      this.sub=submarine();
      this.pivot.add(this.sub.root);
    }
    if (this.sub) {
      this.sub.root.visible=diving;
      if(diving && !reducedMotion) this.sub.prop.rotation.z+=dt*(menu ? 4 : 29+sim.turboBlend*16);
    }
    if (magic && !this.wizard) {
      this.wizard = new SkyWizard(this.mesh.castShadow);
      this.pivot.add(this.wizard.root);
    }
    if (this.wizard) this.wizard.root.visible = magic;
    this.plane.root.visible = ride === "plane";
    if (this.plane.root.visible && !reducedMotion) {
      const rpm = menu ? 6 : 33 + 16*sim.turboBlend;
      this.plane.propeller.rotation.z = (this.plane.propeller.rotation.z + dt*rpm) % (Math.PI*2);
    }
    const surfing = ride === "surf";
    this.surf.board.visible = surfing;
    this.surf.foam.visible = surfing && sim.grounded && mood === "run";
    this.surf.foam.scale.x = 1 + 0.09*Math.sin(time*12) + sim.turboBlend*0.41;
    this.snow.visible = ride === "snowboard";
    this.skate.root.visible = ride === "skate";
    const drift = menu ? 0 : T.MathUtils.clamp(sim.lane - sim.x/CONFIG.track.laneWidth,-1,1);
    const damp = T.MathUtils.damp;
    this.landing = Math.max(0,this.landing-dt*5);
    this.hit = dead ? Math.min(1,this.hit+dt*2) : 0;
    const crouching = sim.sliding && mood === "run";
    const rate = crouching ? 1/0.12 : -1/0.2;
    this.duck = T.MathUtils.clamp(this.duck + dt*rate,0,1);
    const boosting = mood === "run" && sim.turbo > 0;
    this.retract = mood === "run" ? T.MathUtils.clamp(this.retract + dt*(boosting ? 7 : -5),0,1) : 0;
    const folded = diving ? 0 : T.MathUtils.smootherstep(this.retract,0,1);
    const tuck = Math.max(folded,T.MathUtils.smootherstep(this.duck,0,1));
    const arc = Math.sin(Math.PI*this.hit);
    const sway = Math.sin(time*2.2);
    const body = this.rider;
    this.pivot.rotation.y = damp(this.pivot.rotation.y, menu ? (racing ? .56 : flying ? 0.63 : running ? 0.07 : 0.86) : dead ? 0 : Math.PI - drift*0.32, 11, dt);
    this.pivot.rotation.z = damp(this.pivot.rotation.z, drift*(racing ? .055 : flying ? 0.65 : this.snow.visible ? 0.35 : 0.21),14,dt);
    const air = !sim.grounded && !sim.falling;
    const onRamp = sim.grounded && sim.y > 0;
    const afloat = surfing && sim.grounded && !onRamp && !sim.falling;
    const lift = flying && !reducedMotion ? sway*0.07 : afloat ? swell(sim.x,sim.d,time) : 0;
    const pitch = afloat && !reducedMotion ? swell(sim.x,sim.d+0.5,time)-swell(sim.x,sim.d-0.5,time) : 0;
    this.pivot.position.y = damp(this.pivot.position.y,lift,25,dt);
    this.pivot.rotation.x = damp(this.pivot.rotation.x, flying ? T.MathUtils.clamp(-sim.vy*0.032,-0.42,0.42) : air ? -sim.vy*0.019 : onRamp ? -0.106 : pitch,14,dt);
    if (this.skate.root.visible) this.skate.update(time,sim.d,sim.turboBlend,!menu && !dead);
    const gait = running && !dead && sim.grounded ? (1-tuck)*(1-this.landing) : 0;
    const stride = Math.sin(sim.d*2.5)*gait;
    const stance = STANCES[ride];
    const {shell,streaks} = this.turbo;
    if (racing && this.racer) {
      body.visible = shell.visible = false;
      this.racer.pose(car,sim.d,time,menu,drift,reducedMotion);
      return;
    }
    if (magic && this.wizard) {
      body.visible = shell.visible = false;
      this.wizard.pose(time,menu,sim.turboBlend,drift,reducedMotion);
      return;
    }
    shell.visible = folded > 0;
    shell.scale.setScalar(folded);
    shell.position.y = stance.height + 0.28;
    streaks.visible = !reducedMotion && folded > 0.8;
    shell.rotation.y = shell.visible && !reducedMotion
      ? (shell.rotation.y + dt*(9 + sim.speed*0.55)*folded) % (2*Math.PI) : 0;
    body.visible = folded < 0.95;
    body.scale.setScalar((diving ? .604 : flying ? 0.89 : 1) * (1 - folded*0.88));
    // Reuse the fitted headgear as the rider disappears under the rim.
    const outfit = this.outfit.root;
    const onShell = folded > 0.7;
    const parent = onShell ? shell : this.rocket?.root.visible ? this.rocket.head : this.head;
    if (outfit.parent !== parent) {
      parent.add(outfit);
      outfit.position.set(0,onShell ? -0.87 : -0.88,onShell ? -0.24 : -0.23);
    }
    body.position.y = stance.height + folded*0.2 + arc*0.62 + Math.abs(stride)*0.045;
    body.position.z = flying ? -0.11 : 0;
    body.rotation.y = flying ? (menu ? -0.39 : 0) : menu ? (running ? 0 : -0.84) : running ? stride*0.075 : -stance.turn;
    // Shift weight back over the heels and fold from the hips. Feet stay
    // planted, while knees travel forward and the neck counter-rotates.
    const bend = tuck + this.landing*0.38*(1-tuck);
    const lean = menu ? 0 : 0.055 + sim.turboBlend*0.13 - arc*0.52;
    const yaw = menu ? Math.sin(time)*0.16 : stance.turn*0.91;
    if (this.rocket?.root.visible) {
      this.rocket.pose(time,stride,bend,lean,yaw,air && !flying,menu,ride==="skate");
      return;
    }
    if (this.classic?.root.visible) {
      this.classic.pose(time,stride,bend,lean,yaw,air && !flying,menu);
      return;
    }
    this.hips.position.set(0,0.44 - bend*0.105 + sway*0.009,0.06 - bend*0.34);
    this.hips.rotation.set(lean + bend*1.06,0,drift*0.18 + sway*0.027);
    this.head.position.set(0,0.44 - tuck*0.11,0.17 + tuck*0.095);
    this.head.rotation.set(-lean*0.58 - bend*0.61 + sway*0.044,
      menu ? Math.sin(time)*0.16 : stance.turn*0.91 + drift*0.25, -this.hips.rotation.z*0.6);
    for (let i=0; i<2; i++) {
      const swing = (i ? -1 : 1)*stride;
      const foot = this.legs[i], knee = this.knees[i];
      foot.position.y = 0.04 + Math.max(0,swing)*0.11;
      foot.position.z = swing*0.185;
      foot.rotation.x = swing*0.38;
      knee.rotation.x = -bend*0.66;
      knee.position.set(0,0.12 - bend*0.038,bend*0.087);
    }
  }
  dispose() {
    this.racer?.dispose();
    this.mesh.skeleton.dispose();
    this.root.traverse(o => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
  }
}
