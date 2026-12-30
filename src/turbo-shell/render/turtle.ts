import * as THREE from "three";
import { CONFIG } from "../core/config";
import type { Simulation } from "../core/simulation";
import type { Loadout } from "./characters";
import { enhance } from "./materials";

/** Everything the animator can move. Angles in radians, model space faces +Z. */
interface Pose {
  y: number;
  pitch: number;
  roll: number;
  yaw: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  armLx: number;
  armLz: number;
  armRx: number;
  armRz: number;
  legL: number;
  legR: number;
  /** 0 = out, 1 = fully inside the shell. */
  retract: number;
  squash: number;
}
const REST: Pose = {
  y: 0, pitch: 0, roll: 0, yaw: 0, headPitch: 0, headYaw: 0, headRoll: 0, armLx: 0, armLz: 0, armRx: 0, armRz: 0, legL: 0, legR: 0, retract: 0, squash: 0,
};
const KEYS = Object.keys(REST) as (keyof Pose)[];

type Clip = "idle" | "run" | "air" | "slide" | "turbo" | "hit";
const CLIPS: Clip[] = ["idle", "run", "air", "slide", "turbo", "hit"];
/** Blend speed per clip (1/s): snappy into reactions, softer back to running. */
const RATE: Record<Clip, number> = { idle: 7, run: 14, air: 18, slide: 20, turbo: 15, hit: 22 };

const JOINTS = ["body", "head", "armL", "armR", "legL", "legR", "tail", "lidL", "lidR"] as const;
type Joint = (typeof JOINTS)[number];

export type Mood = "menu" | "run" | "dead";

export class TurtleRig {
  /** Placed at the player's feet. */
  readonly root = new THREE.Group();
  private readonly spinner = new THREE.Group();
  private readonly joints: Record<Joint, THREE.Object3D>;
  private readonly rest = new Map<THREE.Object3D, THREE.Vector3>();
  private readonly headInner = new THREE.Group();
  private readonly accessories: THREE.Object3D[] = [];
  private readonly accessoryRest = new Map<THREE.Object3D, number>();
  private readonly outlines: THREE.Mesh[] = [];
  private readonly outlineMaterial: THREE.MeshBasicMaterial;
  private readonly materials: THREE.Material[] = [];
  private readonly weights: Record<Clip, number> = { idle: 1, run: 0, air: 0, slide: 0, turbo: 0, hit: 0 };
  private readonly pose: Pose = { ...REST };
  private stride = 0;
  private spin = 0;
  private landing = 0;
  private yaw = 0;
  private blinkAt = 2;
  private cheer = 0;
  private hitTime = 0;

  constructor(source: THREE.Object3D, options: { outline: boolean; shadows: boolean }) {
    const model = source.clone(true);
    this.outlineMaterial = enhance(new THREE.MeshBasicMaterial({ name: "outline", color: "#0a0f0c", side: THREE.BackSide, fog: true }), {
      patch: (s) => {
        s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed += normalize(normal) * 0.0105;");
      },
    });
    const cloned = new Map<THREE.Material, THREE.Material>();
    const meshes: THREE.Mesh[] = [];
    model.traverse((o) => {
      if (o instanceof THREE.Mesh) meshes.push(o);
    });
    for (const mesh of meshes) {
      const original = mesh.material as THREE.MeshStandardMaterial;
      let material = cloned.get(original);
      if (!material) {
        const m = original.clone();
        m.vertexColors = true;
        m.name = `turtle-${original.name}`;
        // A whisper of self-light keeps the back of the shell readable in shade.
        material = enhance(m, {
          patch: (s) => {
            s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", "outgoingLight += diffuseColor.rgb * 0.1;\n#include <opaque_fragment>");
          },
        });
        cloned.set(original, material);
        this.materials.push(material);
      }
      mesh.material = material;
      mesh.castShadow = options.shadows;
      mesh.receiveShadow = options.shadows;
      mesh.frustumCulled = false;
    }
    const get = (name: string) => {
      const node = model.getObjectByName(name);
      if (!node) throw new Error(`turtle.glb has no node named "${name}"`);
      return node;
    };
    this.joints = Object.fromEntries(JOINTS.map((j) => [j, get(j)])) as Record<Joint, THREE.Object3D>;

    // Everything on the head except hats shrinks into the shell; hats ride on top.
    const { head } = this.joints;
    for (const child of [...head.children]) {
      if (child.name.startsWith("hat_") || child.name.startsWith("glasses_")) {
        this.accessories.push(child);
        this.accessoryRest.set(child, child.position.y);
      }
      if (!child.name.startsWith("hat_")) this.headInner.add(child);
    }
    head.add(this.headInner);

    if (options.outline) {
      for (const mesh of meshes) {
        if (/^lid/.test(mesh.name)) continue;
        const shell = new THREE.Mesh(mesh.geometry, this.outlineMaterial);
        shell.frustumCulled = false;
        this.outlines.push(shell);
      }
      let i = 0;
      for (const mesh of meshes) if (!/^lid/.test(mesh.name)) mesh.add(this.outlines[i++]);
    }
    for (const joint of Object.values(this.joints)) this.rest.set(joint, joint.position.clone());
    this.spinner.add(model);
    this.root.add(this.spinner);
  }

  wear(loadout: Loadout): void {
    for (const a of this.accessories) a.visible = a.name === loadout.hat || a.name === loadout.eyewear;
    this.cheer = 1;
  }

  land(strength: number): void {
    this.landing = Math.min(1, strength);
  }
  reset(): void {
    this.hitTime = 0;
    this.landing = 0;
    for (const c of CLIPS) this.weights[c] = c === "run" ? 1 : 0;
  }

  update(mood: Mood, sim: Simulation, dt: number, time: number): void {
    const turbo = mood === "run" && sim.turbo > 0;
    const clip: Clip =
      mood === "menu" ? "idle"
      : mood === "dead" && sim.cause === "obstacle" ? "hit"
      : turbo ? "turbo"
      : !sim.grounded ? "air"
      : sim.sliding ? "slide"
      : "run";

    let total = 0;
    for (const c of CLIPS) {
      this.weights[c] += ((c === clip ? 1 : 0) - this.weights[c]) * (1 - Math.exp(-RATE[clip] * dt));
      total += this.weights[c];
    }
    this.stride += dt * (8 + sim.speed * 0.62);
    this.spin += dt * (9 + sim.speed * 0.55) * this.weights.turbo;
    this.landing = Math.max(0, this.landing - dt * 5);
    this.cheer = Math.max(0, this.cheer - dt * 1.6);
    if (clip === "hit") this.hitTime += dt;

    for (const k of KEYS) this.pose[k] = 0;
    for (const c of CLIPS) {
      const w = this.weights[c] / total;
      if (w < 0.002) continue;
      const p = this.sample(c, sim, time);
      for (const k of KEYS) this.pose[k] += (p[k] ?? 0) * w;
    }
    this.apply(mood, sim, dt, time);
  }

  private sample(clip: Clip, sim: Simulation, time: number): Partial<Pose> {
    const s = Math.sin(this.stride), c = Math.cos(this.stride);
    switch (clip) {
      case "idle": {
        const breath = Math.sin(time * 2.1), hop = Math.sin((1 - this.cheer) * Math.PI) * (this.cheer > 0 ? 1 : 0);
        return {
          y: 0.012 * breath + hop * 0.22, roll: 0.03 * Math.sin(time * 1.05), headPitch: -0.04 + 0.035 * breath, headYaw: 0.22 * Math.sin(time * 0.62), headRoll: 0.07 * Math.sin(time * 0.9),
          armLx: -0.12 * breath, armLz: 0.12 + 0.05 * breath + hop * 1.7,
          // The right arm waves every few seconds.
          armRx: 0, armRz: -(0.12 + 0.05 * breath) - hop * 1.7 - wave(time) * (2.25 + 0.35 * Math.sin(time * 13)),
          legL: 0, legR: 0, squash: 0.012 * breath,
        };
      }
      case "run":
        return {
          y: 0.075 * Math.abs(c) - 0.02, pitch: 0.24, roll: 0.075 * s, yaw: 0.1 * s, headPitch: -0.2 + 0.05 * Math.cos(this.stride * 2), headRoll: -0.06 * s,
          legL: 1.05 * s, legR: -1.05 * s, armLx: -1.0 * s - 0.2, armRx: 1.0 * s - 0.2, armLz: 0.35, armRz: -0.35, squash: 0.03 * Math.cos(this.stride * 2),
        };
      case "air": {
        const rise = THREE.MathUtils.clamp(sim.vy / 12, -1, 1);
        return {
          pitch: 0.12 - rise * 0.22, headPitch: -0.1 + rise * 0.12, armLx: -0.35, armRx: -0.35, armLz: 1.55 - rise * 0.3, armRz: -1.55 + rise * 0.3,
          legL: -0.75 + rise * 0.2, legR: 0.6, squash: -0.07 * Math.abs(rise),
        };
      }
      case "slide": // Penguin-style belly slide: low, and unmistakable from behind.
        return { y: -0.13, pitch: 1.32, headPitch: -1.0, armLx: -2.5, armRx: -2.5, armLz: 0.5, armRz: -0.5, legL: 0.35, legR: 0.35, roll: 0.05 * Math.sin(time * 22) };
      case "turbo":
        return { y: 0.02, pitch: Math.PI / 2, retract: 1, roll: 0.05 * Math.sin(time * 9) };
      case "hit": { // Bounces off, spins round and ends up sitting, dazed, facing the player.
        const t = Math.min(1, this.hitTime / 0.5), arc = Math.sin(t * Math.PI), dizzy = Math.sin(time * 5.5);
        return {
          y: arc * 0.75 - 0.21 * t, pitch: -0.55 * arc - 0.12 * t, roll: 0.05 * dizzy, headPitch: 0.1 * t, headRoll: 0.2 * dizzy * t, headYaw: 0.18 * Math.cos(time * 5.5) * t,
          armLz: 0.5 + arc * 1.3, armRz: -0.5 - arc * 1.3, armLx: -0.35, armRx: -0.35, legL: -1.35 * t, legR: -1.35 * t, squash: 0.1 * Math.max(0, 1 - Math.abs(t - 0.95) * 12),
        };
      }
    }
  }

  private apply(mood: Mood, sim: Simulation, dt: number, time: number): void {
    const p = this.pose, j = this.joints;
    const drift = mood === "menu" ? 0 : THREE.MathUtils.clamp((sim.lane * CONFIG.track.laneWidth - sim.x) / CONFIG.track.laneWidth, -1, 1);
    // The model faces +Z; running is −Z. In the menu, and after a crash, it faces the player.
    const knocked = mood === "dead" && sim.cause === "obstacle";
    const facing = mood === "menu" || knocked ? 0 : Math.PI;
    this.yaw += (facing - this.yaw) * (1 - Math.exp(-9 * dt));
    const recoil = knocked ? 1 - (1 - Math.min(1, this.hitTime / 0.5)) ** 2 : 0;
    this.spinner.position.z = recoil * 1.25;
    const out = 1 - p.retract;
    this.spinner.rotation.y = this.yaw - drift * 0.5 * out + this.spin * p.retract;

    const squash = p.squash + this.landing * 0.24;
    const size = 1 + 0.16 * p.retract;
    this.root.scale.set(size * (1 + squash * 0.5), size * (1 - squash), size * (1 + squash * 0.5));

    const at = (o: THREE.Object3D) => this.rest.get(o)!;
    j.body.position.copy(at(j.body)).y += p.y;
    j.body.rotation.set(p.pitch, p.yaw, p.roll + drift * 0.32 * out);

    // Retraction: limbs shrink into the shell, the head joint moves to the shell's crown so the hat stays on top.
    const limb = Math.max(0.001, 1 - THREE.MathUtils.smoothstep(p.retract, 0.05, 0.75));
    for (const [node, rx, rz] of [[j.armL, p.armLx, p.armLz], [j.armR, p.armRx, p.armRz], [j.legL, p.legL, 0], [j.legR, p.legR, 0]] as const) {
      node.rotation.set(rx, 0, rz);
      node.scale.setScalar(limb);
      node.position.copy(at(node)).multiplyScalar(0.35 + 0.65 * limb);
    }
    j.tail.scale.setScalar(limb);
    j.tail.rotation.set(0.2, Math.sin(this.stride) * 0.5, 0);

    const rest = at(j.head);
    j.head.position.set(0, THREE.MathUtils.lerp(rest.y, 0.2, p.retract), THREE.MathUtils.lerp(rest.z, -0.36, p.retract));
    j.head.rotation.set(p.headPitch - p.retract * (Math.PI / 2), p.headYaw + drift * 0.25 * out, p.headRoll);
    this.headInner.scale.setScalar(limb);
    for (const a of this.accessories) {
      if (a.name.startsWith("hat_")) a.position.y = this.accessoryRest.get(a)! - 0.63 * p.retract;
    }

    // Blink, wince.
    if (time > this.blinkAt + 0.16) this.blinkAt = time + 1.8 + ((time * 7.3) % 2.6);
    const closing = time > this.blinkAt ? Math.sin(((time - this.blinkAt) / 0.16) * Math.PI) : 0;
    const lid = Math.max(closing, this.weights.hit * 0.42, 0.12);
    j.lidL.rotation.x = j.lidR.rotation.x = THREE.MathUtils.lerp(-0.95, 1.25, lid);
  }

  dispose(): void {
    this.outlineMaterial.dispose();
    for (const m of this.materials) m.dispose();
  }
}

/** 0→1→0 envelope: a wave lasting ~1.6 s, every 6 s. */
function wave(time: number): number {
  const t = (time + 4.2) % 6;
  return t < 1.6 ? Math.sin((t / 1.6) * Math.PI) ** 0.5 : 0;
}
