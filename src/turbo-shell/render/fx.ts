import { COINS } from "../core/coins";
import { swell } from "./waves";
import * as THREE from "three";
import { LEVELS, levelAt } from "../core/levels";
import { CONFIG } from "../core/config";
import type { Simulation } from "../core/simulation";
import type { GameEvent } from "../core/types";
import { shared } from "./materials";

const MAX = 260;
const CHUNKS = 90;

interface Particle {
  life: number;
  max: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  size: number;
  grow: number;
  shape: number;
  impact: boolean;
  r: number;
  g: number;
  b: number;
  a: number;
}
interface Chunk {
  life: number;
  p: THREE.Vector3;
  v: THREE.Vector3;
  spin: THREE.Vector3;
  rot: THREE.Euler;
  size: THREE.Vector3;
}
export type Shape = "glow" | "puff" | "ring" | "spark" | "star";
const SHAPES: Record<Shape, number> = { glow: 0, puff: 1, ring: 2, spark: 3, star: 4 };

const COLORS = {
  sand: [0.94, 0.61, 0.27], snow: [0.93, 0.98, 1], spray: [0.23, 0.83, 1], ember: [1, 0.32, 0.04],
  coin: [1, 0.78, 0.2], energy: [0.2, 1, 0.65], dust: [0.7, 0.95, 1], water: [0.85, 1, 1], turbo: [0.25, 1, 0.6], spark: [1, 0.9, 0.55], leaf: [0.5, 0.75, 0.2],
} as const;

/** Fixed-size particle and debris pools. Nothing is allocated after construction. */
export class Effects {
  readonly root = new THREE.Group();
  private readonly particles: Particle[] = Array.from({ length: MAX }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, gravity: 0, size: 0, grow: 0, shape: 0, impact: false, r: 1, g: 1, b: 1, a: 1 }));
  private readonly chunks: Chunk[] = Array.from({ length: CHUNKS }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), spin: new THREE.Vector3(), rot: new THREE.Euler(), size: new THREE.Vector3() }));
  private nextParticle = 0;
  private nextChunk = 0;
  private readonly sprites: THREE.InstancedMesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly offset: THREE.InstancedBufferAttribute;
  private readonly tint: THREE.InstancedBufferAttribute;
  private readonly look: THREE.InstancedBufferAttribute;
  private readonly debris: THREE.InstancedMesh;
  private readonly motes: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly aura: THREE.Mesh<THREE.RingGeometry, THREE.ShaderMaterial>;
  private emitTimer = 0;
  private impactRun: Simulation | null = null;
  private matrix = new THREE.Matrix4();
  private quaternion = new THREE.Quaternion();

  constructor(private readonly budget: number, debrisMaterial: THREE.Material) {
    const geometry = new THREE.InstancedBufferGeometry();
    const quad = new THREE.PlaneGeometry(1, 1);
    geometry.setIndex(quad.getIndex());
    geometry.setAttribute("position", quad.getAttribute("position"));
    geometry.setAttribute("uv", quad.getAttribute("uv"));
    const attr = (name: string, size: number) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * size), size).setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, a);
      return a;
    };
    this.offset = attr("aOffset", 3);
    this.tint = attr("aTint", 4);
    this.look = attr("aLook", 2);
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: shared,
      vertexShader: /* glsl */ `
        attribute vec3 aOffset; attribute vec4 aTint; attribute vec2 aLook; uniform vec2 uBend; varying vec2 vUv; varying vec4 vTint; varying float vShape;
        void main() {
          vUv = uv * 2.0 - 1.0; vTint = aTint; vShape = aLook.y;
          vec4 mv = modelViewMatrix * vec4(aOffset, 1.0);
          float z2 = mv.z * mv.z;
          mv.xyz += viewMatrix[1].xyz * uBend.y * z2 + viewMatrix[0].xyz * uBend.x * z2;
          vec2 corner = position.xy;
          if (vShape > 3.5) {
            float angle = (1.0 - vTint.a) * 4.0;
            corner = mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * corner;
          } else if (vShape > 2.5) corner *= vec2(0.12, 1.6);
          mv.xy += corner * aLook.x;
          gl_Position = projectionMatrix * mv;
        }`,
      // Premultiplied output: alpha 0 adds light, alpha 1 covers.
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying vec4 vTint; varying float vShape;
        void main() {
          float r = length(vUv), a, cover = 0.0;
          if (vShape > 3.5) {
            // Fold each of the five points into a single wedge and ink its edge.
            float angle = abs(mod(atan(vUv.x, vUv.y) + 0.628319, 1.256637) - 0.628319);
            float edge = r * (cos(angle) + 2.15 * sin(angle));
            float aa = max(0.015, 0.55 * fwidth(edge));
            float alpha = vTint.a * (1.0 - smoothstep(0.96-aa, 0.96+aa, edge));
            vec3 gold = mix(vec3(1.0, 0.98, 0.66), vTint.rgb, smoothstep(0.1, 0.65, edge));
            vec3 color = mix(gold, vec3(0.18, 0.09, 0.12), smoothstep(0.78-aa, 0.78+aa, edge));
            gl_FragColor = vec4(color * alpha, alpha);
            return;
          }
          if (vShape < 0.5) { a = pow(max(0.0, 1.0 - r), 2.0) + 0.6 * smoothstep(0.35, 0.0, r); }
          else if (vShape < 1.5) { a = smoothstep(1.0, 0.35, r); cover = 1.0; }
          else if (vShape < 2.5) { a = smoothstep(0.16, 0.0, abs(r - 0.82)); }
          else { a = max(0.0, 1.0 - abs(vUv.x)) * max(0.0, 1.0 - vUv.y * vUv.y); }
          a *= vTint.a;
          if (a < 0.004) discard;
          gl_FragColor = vec4(linearToOutputTexel(vec4(vTint.rgb, 1.0)).rgb * a, a * cover);
        }`,
    });
    this.sprites = new THREE.InstancedMesh(geometry, material, MAX);
    this.sprites.frustumCulled = false;
    this.sprites.renderOrder = 6;

    this.debris = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), debrisMaterial, CHUNKS);
    this.debris.frustumCulled = false;
    this.debris.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(CHUNKS * 3), 3);

    // Pollen drifting through the light; wraps around the camera entirely on the GPU.
    const n = budget, base = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) base.set([((i * 0.618) % 1) * 24 - 12, ((i * 0.381) % 1) * 6 + 0.4, ((i * 0.7548) % 1) * 44], i * 3);
    const moteGeometry = new THREE.BufferGeometry();
    moteGeometry.setAttribute("position", new THREE.BufferAttribute(base, 3));
    this.motes = new THREE.Points(moteGeometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { ...shared, uTravel: { value: 0 }, uPixel: { value: 1 } },
      vertexShader: /* glsl */ `uniform float uTime, uTravel, uPixel; varying float vA;
        void main() { vec3 p = position; p.z = mod(p.z + uTravel, 44.0) - 38.0;
          p.x += sin(uTime * 0.5 + position.z) * 0.6; p.y += sin(uTime * 0.8 + position.x * 2.0) * 0.35;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          vA = smoothstep(1.0, 5.0, -mv.z) * (0.5 + 0.5 * sin(uTime * 2.0 + position.x * 5.0)); gl_PointSize = uPixel * 90.0 / max(1.0, -mv.z) * 0.32; }`,
      fragmentShader: "varying float vA; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = max(0.0, 1.0 - r); gl_FragColor = vec4(vec3(1.0, 0.95, 0.6) * a * a * vA * 0.8, 1.0); }",
    }));
    this.motes.frustumCulled = false;
    this.motes.renderOrder = 5;

    // Turbo aura: a swirling disc under the spinning shell.
    this.aura = new THREE.Mesh(new THREE.RingGeometry(0.35, 1.5, 40, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...shared, uPower: { value: 0 } },
      vertexShader: "varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: /* glsl */ `uniform float uTime, uPower; varying vec3 vP;
        void main() { float r = length(vP.xy), a = atan(vP.y, vP.x);
          float arms = pow(0.5 + 0.5 * sin(a * 3.0 + r * 5.0 + uTime * 24.0), 3.0);
          float edge = smoothstep(1.5, 0.9, r) * smoothstep(0.35, 0.6, r);
          gl_FragColor = vec4(mix(vec3(0.1, 0.9, 0.5), vec3(0.9, 1.0, 0.6), arms) * edge * (0.25 + arms) * uPower, 1.0); }`,
    }));
    this.aura.rotation.x = -Math.PI / 2;
    this.aura.renderOrder = 4;
    this.root.add(this.debris, this.sprites, this.motes, this.aura);
    quad.dispose();
  }

  get live(): number {
    return this.particles.reduce((n, p) => n + (p.life > 0 ? 1 : 0), 0);
  }

  private spawn(shape: Shape, color: readonly number[], x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, o: { gravity?: number; grow?: number; alpha?: number; impact?: boolean } = {}): void {
    const p = this.particles[this.nextParticle];
    this.nextParticle = (this.nextParticle + 1) % MAX;
    Object.assign(p, { life, max: life, x, y, z, vx, vy, vz, gravity: o.gravity ?? 0, size, grow: o.grow ?? 0, shape: SHAPES[shape], impact: !!o.impact, r: color[0], g: color[1], b: color[2], a: o.alpha ?? 1 });
  }

  private trail(stage: number, x: number, y: number, z: number, hard: boolean) {
    const {ride,location} = LEVELS[stage];
    const r = Math.random;
    const side = r() > 0.5 ? 1 : -1;
    const speed = hard ? 1.8 : 1;
    switch (ride) {
      case "sub":
        this.spawn("puff",COLORS.spray,x+side*.714,y+.4,z+.68,side*.11,.54,.65,.082,.46,{alpha:.66,grow:.09});
        break;
      case "car":
        this.spawn("puff",hard ? COLORS.ember : COLORS.dust,x+side*(hard ? .25 : .69),y+.16,z+1.09,
          side*.24,.26,1.5,hard ? .28 : .14,.22,{grow:.41,alpha:hard ? .9 : .32});
        break;
      case "cape":
        this.spawn("spark",COLORS.spark,x+side*.42,y+.76,z+.58,side*.16,.12,0,
          hard ? .19 : .09,.31,{alpha:hard ? .92 : .58});
        break;
      case "plane":
        for (const wing of [-1,1]) {
          this.spawn("puff",COLORS.dust,x+1.26*wing,y+0.3,z+0.08,wing*0.12,0.02,0,
            0.16,0.34,{grow:0.42,alpha:hard ? 0.65 : 0.4});
        }
        break;
      case "skate":
        if (location === "lagoon") {
          for (const edge of [-1,1]) {
            this.spawn("puff",COLORS.dust,x+edge*0.44,y+0.06,z+0.54,
              edge*(1+r())*speed,1.15*speed,0.8,0.32,0.35,{grow:1.2,alpha:0.45});
          }
          break;
        }
        this.spawn("spark", r() < 0.55 ? COLORS.ember : COLORS.spark, x+side*0.44,y+0.055,z+0.6,
          side*r()*2, (0.9+r()*1.9)*speed, 2, 0.23*speed, 0.29, {gravity:16});
        break;
      case "snowboard":
        this.spawn("puff", COLORS.snow, x+side*0.27,y+0.09,z+0.48, side*(1+r())*speed,
          (1+r())*speed, 0.2, 0.29, 0.48, {gravity:5, grow:1.35, alpha:0.74});
        break;
      case "surf":
        this.spawn("puff", r() > 0.5 ? COLORS.spray : COLORS.water, x+side*0.42,y+0.07,z+0.42,
          side*(1+r()*2), (1.5+r()*1.8)*speed, 0.7, 0.09+r()*0.12, 0.52, {gravity:12, alpha:0.87});
        break;
      case "run":
        this.spawn("puff", location === "temple" || location === "peaks" ? COLORS.dust : COLORS.sand, x+(r()-0.5)*0.6,
          y+0.08,z+0.26, (r()-0.5)*3, 0.85*speed, 1, 0.26, 0.39, {grow:speed, alpha:0.28*speed});
        break;
    }
  }

  /** World scrolls towards +Z; `z` is relative to the player. */
  handle(e: GameEvent, distance: number, sim: Simulation): void {
    const z = distance - e.d, k = this.budget / 110, r = Math.random;
    const burst = (n: number, f: () => void) => {
      for (let i = 0; i < Math.ceil(n * k); i++) f();
    };
    switch (e.type) {
      case "coin": {
        const glow = typeof e.detail === "number" ? COINS[e.detail].glow : COLORS.coin;
        this.spawn("ring", glow, e.x, e.y, z, 0, 0, 0, 0.5, 0.28, { grow: 5 });
        burst(5, () => this.spawn("glow", glow, e.x, e.y, z, (r() - 0.5) * 5, r() * 4, -r() * 6 - 2, 0.28, 0.4, { gravity: 9 }));
        break;
      }
      case "energy":
        this.spawn("ring", COLORS.energy, e.x, e.y, z, 0, 0, 0, 0.8, 0.4, { grow: 7 });
        burst(12, () => this.spawn("glow", COLORS.energy, e.x, e.y, z, (r() - 0.5) * 7, r() * 5, -r() * 8, 0.36, 0.55));
        break;
      case "ramp":
        this.spawn("ring", COLORS.spark, e.x, e.y, z, 0, 0, 0, 0.72, 0.32, {grow:7});
        burst(10, () => this.spawn("spark", COLORS.ember, e.x + r()-0.5, e.y, z, (r()-0.5)*7, r()*4, 0, 0.5, 0.42, {gravity:9}));
        break;
      case "jump":
      case "land":
      case "slide":
        burst(e.type === "land" ? 12 : 5, () => this.trail(levelAt(e.d),e.x,e.y,z,true));
        break;
      case "turboStart":
        for (let i = 0; i < 3; i++) this.spawn("ring", COLORS.turbo, e.x, 0.7, 0, 0, 0, 0, 0.8 + i * 0.6, 0.5 + i * 0.1, { grow: 9 });
        burst(26, () => {
          const a = r() * Math.PI * 2;
          this.spawn("spark", COLORS.turbo, e.x, 0.6, 0, Math.cos(a) * 9, Math.sin(a) * 6 + 2, 2, 0.8, 0.45);
        });
        break;
      case "stun":
      case "break":
        if (e.type === "stun" || e.detail === "enemy") {
          const stun = e.type === "stun";
          this.impactRun = sim;
          // Keep the blast in rider space so high Turbo speeds cannot carry it through the camera.
          const hitZ = sim.d - e.d;
          if (!stun) {
            this.spawn("ring", COLORS.turbo, e.x, e.y, hitZ, 0, 0.6, 0, 1.2, 0.29, {grow: 16, impact: true});
            this.spawn("glow", COLORS.spark, e.x, e.y, hitZ, 0, 0, 0, 3.2, 0.16, {impact: true});
          }
          const count = stun ? 6 : 5 + Math.round(4 * k);
          for (let i = 0; i < count; i++) {
            const angle = Math.PI * (0.08 + 0.84 * i / (count - 1));
            const speed = stun ? 5.4 : i % 2 ? 5.8 : 8.4;
            this.spawn("star", COLORS.coin, e.x, e.y, hitZ,
              Math.cos(angle) * speed, Math.sin(angle) * speed + 1.7, -1.4,
              i % 2 ? 0.48 : 0.74, 0.46 + 0.045 * (i % 3), {gravity: 19, grow: -0.32, impact: true});
          }
          break;
        }
        if (e.detail === "log" && LEVELS[levelAt(e.d)].ride === "snowboard") {
          burst(34,()=>this.spawn("puff",COLORS.snow,e.x+r()-0.5,0.5,z,(r()-0.5)*10,r()*7,-r()*6,0.32,0.64,{gravity:14,grow:0.72}));
          break;
        }
        this.shatter(e.x, z, e.detail === "branch" ? 1.5 : 0.7);
        this.spawn("ring", COLORS.spark, e.x, 1, z, 0, 0, 0, 1, 0.3, { grow: 9 });
        burst(14, () => this.spawn("spark", COLORS.spark, e.x, 1, z, (r() - 0.5) * 12, r() * 9, -r() * 8, 0.7, 0.4, { gravity: 14 }));
        burst(6, () => this.spawn("puff", COLORS.dust, e.x + (r() - 0.5), 0.8, z, (r() - 0.5) * 4, r() * 2, -3, 0.8, 0.6, { grow: 2.5, alpha: 0.45 }));
        break;
      case "death":
        if (e.detail === "water") burst(38, () => this.spawn("puff", COLORS.water, e.x + (r() - 0.5) * 0.9, -0.3, (r() - 0.5) * 0.8, (r() - 0.5) * 6, 4 + r() * 7, (r() - 0.5) * 5, 0.28, 0.9, { gravity: 18, alpha: 0.85 }));
        else if (e.detail !== "gap") {
          this.spawn("ring", COLORS.spark, e.x, 1, -0.6, 0, 0, 0, 0.8, 0.35, { grow: 7 });
          burst(12, () => this.spawn("puff", COLORS.dust, e.x + (r() - 0.5) * 0.6, 0.4, -0.7, (r() - 0.5) * 6, r() * 2.5, -r() * 2, 0.35, 0.6, { grow: 1, alpha: 0.4 }));
          burst(10, () => this.spawn("spark", COLORS.spark, e.x, 1, -0.4, (r() - 0.5) * 12, r() * 9, r() * 4, 0.7, 0.4, { gravity: 12 }));
        }
        break;
      case "nearMiss":
        burst(6, () => this.spawn("spark", COLORS.spark, e.x, 0.9, 0.3, (r() - 0.5) * 6, r() * 5, 5, 0.6, 0.3));
        break;
    }
  }

  private shatter(x: number, z: number, y: number): void {
    for (let i = 0; i < 13; i++) {
      const c = this.chunks[this.nextChunk], r = Math.random;
      const warm = i % 3 === 0;
      this.debris.setColorAt(this.nextChunk, new THREE.Color(warm ? "#ff9a2e" : i % 2 ? "#b8804a" : "#7a4a28"));
      this.nextChunk = (this.nextChunk + 1) % CHUNKS;
      c.life = 1.1;
      c.p.set(x + (r() - 0.5) * 1.8, y + r() * 0.9, z);
      c.v.set((r() - 0.5) * 13, 3 + r() * 8, -9 - r() * 12);
      c.spin.set(r() * 14 - 7, r() * 14 - 7, r() * 14 - 7);
      c.size.set(0.1 + r() * 0.14, 0.1 + r() * 0.12, 0.3 + r() * 0.5);
    }
    this.debris.instanceColor!.needsUpdate = true;
  }

  update(sim: Simulation, playing: boolean, x: number, y: number, travelled: number, dt: number, pixelRatio: number, reducedMotion = false): void {
    const running = playing && !sim.dead;
    if (running && !reducedMotion) {
      this.emitTimer += dt;
      const power = sim.turboBlend;
      if (this.emitTimer > 0.045) {
        this.emitTimer = 0;
        const r = Math.random;
        if (sim.turbo > 0) {
          this.spawn("glow", COLORS.turbo, x + (r() - 0.5) * 0.9, y + 0.25 + r() * 0.7, 0.5, (r() - 0.5) * 2, r() * 1.5, 1, 0.6, 0.5, { alpha: power * 0.7 });
          this.spawn("spark", COLORS.spark, x + (r() - 0.5), y + 0.12, 0.3, (r() - 0.5) * 8, 2 + r() * 4, 3, 0.45, 0.35, { gravity: 14 });
        } else if (sim.grounded || sim.flying) {
          const stage = levelAt(sim.d);
          const carving = sim.sliding || Math.abs(sim.lane*CONFIG.track.laneWidth - x) > 0.18;
          const count = sim.flying ? 1 : carving ? 4 : LEVELS[stage].ride === "surf" ? 2 : 1;
          const wave = LEVELS[stage].ride === "surf" ? swell(x,sim.d,shared.uTime.value) : 0;
          const crest = wave > 0.17;
          for (let i=0; i<count+(crest ? 3 : 0); i++) this.trail(stage,x,y+wave,0,carving || crest);
        }
      }
    }
    if (this.impactRun !== sim || reducedMotion) this.impactRun = null;
    let n = 0;
    for (const p of this.particles) {
      if (p.impact && !this.impactRun) p.life = 0;
      if (p.life <= 0) continue;
      p.life -= dt;
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt + (p.impact ? 0 : travelled);
      p.size += p.grow * dt;
      const fade = Math.max(0, p.life / p.max);
      this.offset.setXYZ(n, p.x, p.y, p.z);
      this.tint.setXYZW(n, p.r, p.g, p.b, p.a * fade);
      this.look.setXY(n, p.size, p.shape);
      n++;
    }
    this.sprites.count = n;
    this.sprites.visible = n > 0;
    this.offset.needsUpdate = this.tint.needsUpdate = this.look.needsUpdate = true;

    let live = false;
    this.chunks.forEach((c, i) => {
      if (c.life > 0) {
        live = true;
        c.life -= dt;
        c.v.y -= 24 * dt;
        c.p.addScaledVector(c.v, dt);
        c.p.z += travelled;
        if (c.p.y < 0.08) {
          c.p.y = 0.08;
          c.v.set(c.v.x * 0.6, Math.abs(c.v.y) * 0.4, c.v.z * 0.6);
        }
        c.rot.set(c.rot.x + c.spin.x * dt, c.rot.y + c.spin.y * dt, c.rot.z + c.spin.z * dt);
      }
      const s = Math.max(0, Math.min(1, c.life * 3));
      this.debris.setMatrixAt(i, this.matrix.compose(c.p, this.quaternion.setFromEuler(c.rot), new THREE.Vector3().copy(c.size).multiplyScalar(s)));
    });
    this.debris.visible = live;
    if (live) this.debris.instanceMatrix.needsUpdate = true;

    this.motes.visible = !reducedMotion;
    this.motes.material.uniforms.uTravel.value = (this.motes.material.uniforms.uTravel.value + travelled) % 44;
    this.motes.material.uniforms.uPixel.value = pixelRatio;
    this.aura.position.set(x, y + 0.12, 0);
    this.aura.material.uniforms.uPower.value = running && sim.turbo > 0 ? sim.turboBlend : 0;
    this.aura.visible = running && !reducedMotion && sim.turboBlend > 0.01;
  }

  dispose(): void {
    this.sprites.geometry.dispose();
    this.sprites.material.dispose();
    this.debris.geometry.dispose();
    this.motes.geometry.dispose();
    this.motes.material.dispose();
    this.aura.geometry.dispose();
    this.aura.material.dispose();
  }
}
