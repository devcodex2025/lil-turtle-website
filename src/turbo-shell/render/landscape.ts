import * as THREE from "three";
import { CONFIG } from "../core/config";
import { Rng } from "../core/rng";
import type { SegmentKind } from "../core/types";
import type { MaterialSet } from "./materials";
import type { PropLibrary } from "./assets";

/**
 * Scenery templates. Every segment kind × variant is built once: a terrain mesh,
 * a water mesh and instance matrices for its props. The world then streams by
 * moving pooled views of these templates, so running for an hour allocates nothing.
 *
 * Local space: x across the track, y up, z = −(distance into the segment).
 */
const L = CONFIG.track.segmentLength;
const MID = L / 2;
export const WATER_Y = -0.42;
export const PATH_HALF = 4.2;

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Value noise that repeats every segment along the track, so any two segments join seamlessly. */
function periodic(x: number, s: number, cells: number): number {
  const v = (s / L) * cells, u = (x / L) * cells;
  const xi = Math.floor(u), yi = Math.floor(v), fx = u - xi, fy = v - yi;
  const h = (i: number, j: number) => {
    let n = Math.imul(i + 91, 374761393) ^ Math.imul((((j % cells) + cells) % cells) + 17, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
  };
  const a = fx * fx * (3 - 2 * fx), b = fy * fy * (3 - 2 * fy);
  return mix(mix(h(xi, yi), h(xi + 1, yi), a), mix(h(xi, yi + 1), h(xi + 1, yi + 1), a), b);
}

export function heightAt(kind: SegmentKind, x: number, s: number): number {
  const side = Math.abs(x), wobble = periodic(x * 0.3, s, 8);
  let h = 0;
  if (x > 0) {
    h = smooth(4.3, 8, side) * 0.75 + smooth(9, 19, side + wobble) * 4.2;
  } else {
    // A stream follows the left of the path for the whole run.
    const a = side + wobble * 0.7;
    h = smooth(4.2, 4.8, side) * 0.12 - smooth(5.2, 7.6, a) * 1.3 + smooth(11, 14, a) * 2.2 + smooth(14, 22, a) * 4;
  }
  h += smooth(4.2, 6.5, side) * (periodic(x, s, 14) * 0.28 + periodic(x, s, 28) * 0.1);

  if (kind === "river") {
    const half = CONFIG.track.riverLength / 2, bank = periodic(x, s, 16) * 0.7 * smooth(4.2, 6, side);
    const cut = smooth(half + 0.35, half - 0.45, Math.abs(s - MID) + bank) * (1 - smooth(17.2, 19, x));
    h = mix(h, Math.min(h, -1.35), cut);
  } else if (kind === "gap") {
    const half = CONFIG.track.gapLength / 2, crack = periodic(x * 1.5, s, 32) * 0.35 * smooth(4.2, 5, side);
    const extent = x > 0 ? 1 - smooth(6.5, 8.5, side) : 1 - smooth(4.7, 5.5, side);
    h = mix(h, -9, smooth(half + 0.12, half - 0.22, Math.abs(s - MID) + crack) * extent);
  }
  return h;
}

export interface PropInstances {
  prop: string;
  matrices: THREE.InstancedBufferAttribute;
  colors: THREE.InstancedBufferAttribute;
  count: number;
  /** Thinned out by the quality preset and by distance. */
  scatter: boolean;
  castShadow: boolean;
}

export interface Template {
  terrain: THREE.BufferGeometry;
  water: THREE.BufferGeometry;
  props: PropInstances[];
  sheets: { geometry: THREE.BufferGeometry; material: keyof MaterialSet }[];
}

export const VARIANTS: Record<SegmentKind, number> = { jungle: 4, ruins: 2, river: 2, gap: 1 };

function spread(from: number, to: number, step: number): number[] {
  const n = Math.round((to - from) / step);
  return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
}

function gridX(): number[] {
  return [...spread(-30, -15, 2.5), ...spread(-14.4, -5, 0.6).slice(0), ...spread(-4.6, 4.6, 0.46), ...spread(5, 19, 0.7), ...spread(21, 30, 3)];
}
function gridS(kind: SegmentKind): number[] {
  if (kind === "jungle" || kind === "ruins") return spread(0, L, 1);
  const half = (kind === "river" ? CONFIG.track.riverLength : CONFIG.track.gapLength) / 2;
  const a = MID - half, b = MID + half;
  return [...spread(0, a - 1, 1), ...spread(a - 0.6, a + 0.7, 0.13), ...spread(a + 1.1, b - 1.1, 0.55), ...spread(b - 0.7, b + 0.6, 0.13), ...spread(b + 1, L, 1)];
}

function buildTerrain(kind: SegmentKind): THREE.BufferGeometry {
  const xs = gridX(), ss = gridS(kind), position: number[] = [], normal: number[] = [], ruins: number[] = [], index: number[] = [];
  const e = 0.12;
  for (const s of ss) for (const x of xs) {
    position.push(x, heightAt(kind, x, s), -s);
    // Analytic slope keeps shading continuous across segment borders.
    const dx = (heightAt(kind, x + e, s) - heightAt(kind, x - e, s)) / (2 * e);
    const ds = (heightAt(kind, x, s + e) - heightAt(kind, x, s - e)) / (2 * e);
    const l = Math.hypot(dx, 1, ds);
    normal.push(-dx / l, 1 / l, ds / l);
    ruins.push(kind === "ruins" ? smooth(0, 3, s) * smooth(L, L - 3, s) : 0);
  }
  const w = xs.length;
  for (let j = 0; j < ss.length - 1; j++) for (let i = 0; i < w - 1; i++) {
    const a = j * w + i;
    index.push(a, a + 1, a + w + 1, a, a + w + 1, a + w);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("aRuins", new THREE.Float32BufferAttribute(ruins, 1));
  g.setIndex(index);
  return inflate(g);
}

function buildWater(kind: SegmentKind): THREE.BufferGeometry {
  const xs = spread(-14.7, kind === "river" ? 18.9 : -4.5, 0.6), ss = spread(0, L, 0.8), position: number[] = [], normal: number[] = [], depth: number[] = [], index: number[] = [];
  for (const s of ss) for (const x of xs) {
    position.push(x, WATER_Y, -s);
    normal.push(0, 1, 0);
    depth.push(WATER_Y - heightAt(kind, x, s));
  }
  const w = xs.length;
  for (let j = 0; j < ss.length - 1; j++) for (let i = 0; i < w - 1; i++) {
    const a = j * w + i, quad = [a, a + 1, a + w + 1, a + w];
    if (quad.some((v) => depth[v] > -0.05)) index.push(a, a + 1, a + w + 1, a, a + w + 1, a + w);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute("aDepth", new THREE.Float32BufferAttribute(depth, 1));
  g.setIndex(index);
  return inflate(g);
}

/** Curvature moves far vertices on the GPU, so culling volumes need slack. */
function inflate(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.computeBoundingSphere();
  g.boundingSphere!.radius += 14;
  return g;
}

/** A curved, vertical sheet of falling water. */
function waterfallSheet(x: number, z: number, width: number, top: number, bottom: number, yaw: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(width, 1, 8, 14);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const v = 0.5 - p.getY(i); // 0 at the lip, 1 at the pool
    p.setXYZ(i, p.getX(i) * (1 + v * 0.25), mix(top, bottom, v ** 1.5), 0.5 + 1.5 * Math.sqrt(v) + 0.25 * Math.sin(p.getX(i) * 2.2));
  }
  g.rotateY(yaw).translate(x, 0, z);
  g.computeVertexNormals();
  // uv.y must grow downwards for the scrolling shader.
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (width / 4), 1 - uv.getY(i));
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) / (width / 4));
  return inflate(g);
}

function softQuad(width: number, height: number, transform: THREE.Matrix4): THREE.BufferGeometry {
  return inflate(new THREE.PlaneGeometry(width, height).applyMatrix4(transform));
}

const SHADOWLESS = new Set(["tree_far", "grass", "grass_low", "cliff_a", "cliff_b", "fern", "poppies", "orchids", "bromeliad", "vine"]);
const SCATTER = new Set(["grass", "grass_low", "fern", "poppies", "orchids", "bromeliad", "broadleaf"]);

class Dresser {
  private readonly items = new Map<string, { m: THREE.Matrix4; tint: number }[]>();
  constructor(private readonly kind: SegmentKind, readonly rng: Rng) {}

  put(prop: string, x: number, s: number, o: { y?: number; yaw?: number; scale?: number; tilt?: number; sink?: number; wet?: boolean } = {}): void {
    const ground = heightAt(this.kind, x, s);
    if (o.y === undefined && !o.wet && ground < WATER_Y + 0.12) return;
    const scale = o.scale ?? 1;
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, (o.y ?? ground) - (o.sink ?? 0), -s),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(o.tilt ?? 0, o.yaw ?? this.rng.range(0, Math.PI * 2), 0, "YXZ")),
      new THREE.Vector3(scale, scale, scale),
    );
    const list = this.items.get(prop) ?? [];
    list.push({ m, tint: this.rng.range(0.84, 1.12) });
    this.items.set(prop, list);
  }

  scatter(prop: string, count: number, x: [number, number], scale: [number, number], s: [number, number] = [0, L]): void {
    for (let i = 0; i < count; i++) this.put(prop, this.rng.range(...x), this.rng.range(...s), { scale: this.rng.range(...scale), sink: 0.03 });
  }

  finish(): PropInstances[] {
    return [...this.items].map(([prop, list]) => {
      const matrices = new Float32Array(list.length * 16), colors = new Float32Array(list.length * 3);
      list.forEach(({ m, tint }, i) => {
        m.toArray(matrices, i * 16);
        colors.set([tint, tint, tint * 0.98], i * 3);
      });
      return {
        prop, count: list.length, scatter: SCATTER.has(prop), castShadow: !SHADOWLESS.has(prop),
        matrices: new THREE.InstancedBufferAttribute(matrices, 16), colors: new THREE.InstancedBufferAttribute(colors, 3),
      };
    });
  }
}

export function buildTemplate(kind: SegmentKind, variant: number): Template {
  const rng = new Rng(7919 * (variant + 1) + kind.length * 104729);
  const d = new Dresser(kind, rng);
  const sheets: Template["sheets"] = [];
  const ruins = kind === "ruins";

  // Canyon walls with trees on the rim.
  for (let i = 0; i < 3; i++) {
    const s = 6.7 + i * 13.3;
    const river = kind === "river" && i === 1;
    d.put((i + variant) % 2 ? "cliff_a" : "cliff_b", river ? 22.5 : 21 + rng.range(-0.7, 1.4), s, { y: river ? -1.5 : 1.5, yaw: rng.chance(0.5) ? 0 : Math.PI, scale: rng.range(1, 1.18) });
    d.put((i + variant) % 2 ? "cliff_b" : "cliff_a", -23.5 + rng.range(-1.4, 0.7), s, { y: 1.8, yaw: rng.chance(0.5) ? 0 : Math.PI, scale: rng.range(1, 1.18) });
    d.put("tree_far", 22 + rng.range(-1, 2), s + rng.range(-3, 3), { y: 11.5, scale: rng.range(0.85, 1.15) });
    d.put("tree_far", -24 + rng.range(-2, 1), s + rng.range(-3, 3), { y: 11.5, scale: rng.range(0.85, 1.15) });
    d.put("vine", 18.3, s + rng.range(-4, 4), { y: 11, scale: 1.6 });
    d.put("vine", -20.6, s + rng.range(-4, 4), { y: 11, scale: 1.8 });
  }

  // Middle ground. Palms are modelled leaning towards +x, so yaw π leans them over the path.
  const crowded = ruins ? 1 : 3;
  for (let i = 0; i < crowded; i++) {
    const s = rng.range(2, 9) + i * 13;
    if (Math.abs(s - MID) < 7 && (kind === "river" || kind === "gap")) continue;
    d.put(i % 2 ? "palm_tall" : "palm_lean", rng.range(6.6, 9.5), s, { yaw: Math.PI + rng.range(-0.7, 0.7), scale: rng.range(0.85, 1.1), sink: 0.1 });
    if (i !== 1) d.put("palm_lean", rng.range(-14.5, -13.2), s + rng.range(3, 6), { yaw: rng.range(-0.6, 0.6), scale: rng.range(0.9, 1.15), sink: 0.1 });
  }
  if (!ruins) {
    d.put("palm_small", -5.1, 11 + variant * 3, { yaw: rng.range(-0.5, 0.5), scale: 0.8, sink: 0.05 });
    d.put("tree", 14.4, 4 + variant * 6, { scale: 0.95, sink: 0.3 });
    d.put("tree", -16.6, 30 - variant * 5, { scale: 1.05, sink: 0.3 });
  }
  d.scatter("bush", 7, [9.5, 17], [0.9, 1.7]);
  d.scatter("bush", 5, [-19, -13.6], [0.9, 1.7]);
  d.scatter("broadleaf", ruins ? 6 : 10, [5.5, 11], [0.7, 1.25]);
  d.scatter("broadleaf", 5, [-15, -12.6], [0.8, 1.3]);
  d.scatter("fern", 16, [4.9, 11], [0.6, 1.15]);
  d.scatter("fern", 6, [-5.5, -4.6], [0.5, 0.8]);
  d.scatter("fern", 7, [-15.5, -12.4], [0.8, 1.2]);
  d.scatter("bromeliad", 6, [4.9, 9], [0.7, 1.2]);
  // Flowers grow in drifts, as in the reference, not as an even sprinkle.
  for (let i = 0; i < 4; i++) {
    const s = rng.range(2, L - 2), right = i !== 2, x = right ? rng.range(5.2, 6.8) : -13.4;
    for (let k = 0; k < 5; k++) d.put(i % 3 === 1 ? "orchids" : "poppies", x + rng.range(-0.7, 0.9), s + rng.range(-1.6, 1.6), { scale: rng.range(0.65, 1.15), sink: 0.03 });
  }
  d.scatter("grass", 330, [4.15, 9.5], [0.85, 1.7]);
  d.scatter("grass", 90, [-5.6, -4.2], [0.8, 1.35]);
  if (!ruins) for (const side of [-1, 1]) d.scatter("grass_low", 40, [side * 1.2 - 0.17, side * 1.2 + 0.17], [0.5, 0.85]);

  for (let i = 0; i < 7; i++) d.put(`rock_${rng.int(3)}`, rng.range(5.2, 12), rng.range(0, L), { scale: rng.range(0.35, 1), sink: 0.15 });
  for (let i = 0; i < 9; i++) d.put(`rock_${rng.int(3)}`, rng.range(-12.6, -5.8), rng.range(0, L), { scale: rng.range(0.3, 0.95), wet: true, sink: 0.1 });

  if (kind === "jungle" && variant === 1) d.put("arch", 0, 21, { y: -0.4, yaw: 0, scale: 1.28 });
  if (ruins) {
    const flip = variant === 1;
    d.put("gate", 0, flip ? 30 : 9, { y: 0, yaw: 0 });
    for (let i = 0; i < 5; i++) {
      const s = 4 + i * 8;
      if (Math.abs(s - (flip ? 30 : 9)) < 3) continue;
      d.put((i + variant) % 2 ? "pillar" : "pillar_broken", 5.7, s, { sink: 0.15, tilt: rng.range(-0.05, 0.05) });
      if (i % 2) d.put("pillar_broken", -5.1, s + 2, { y: 0, scale: 0.85 });
    }
    d.put("idol", 7.8, flip ? 14 : 22, { yaw: -0.75, scale: 1.25, sink: 0.1 });
    d.put("temple", flip ? -19 : 16.5, flip ? 20 : 30, { yaw: flip ? 0.9 : -0.85, scale: 1.25, sink: 0.7 });
  }
  if (kind === "river") {
    for (const side of [-1, 1]) for (let i = 0; i < 4; i++) d.put(`rock_${i % 3}`, 4.9 + i * 2.1, MID + side * (4.9 + rng.range(0, 0.7)), { scale: rng.range(0.5, 0.9), sink: 0.2, wet: true });
    for (let i = 0; i < 4; i++) d.put(`rock_${i % 3}`, 15.4 + (i % 2), MID - 4.4 + i * 2.9, { scale: rng.range(0.8, 1.2), wet: true });
    sheets.push({ geometry: waterfallSheet(18.4, -MID, 7.8, 11.2, -0.7, -Math.PI / 2), material: "waterfall" });
    sheets.push({ geometry: softQuad(11, 6, new THREE.Matrix4().makeRotationY(-0.5).setPosition(15.2, 0.9, -MID)), material: "mist" });
  }
  if (kind === "gap") {
    const half = CONFIG.track.gapLength / 2;
    for (const side of [-1, 1]) {
      const s = MID + side * (half + 0.75);
      d.put("rock_1", 4.95, s, { scale: 0.75, sink: 0.1 });
      d.put("rock_0", -4.75, s + side * 0.4, { scale: 0.62, sink: 0.1 });
      for (let i = 0; i < 3; i++) d.put(`rock_${i}`, 6.2 + i * 1.1, s + side * 0.5, { scale: 0.7, sink: 0.1 });
    }
    d.put("rock_2", -5.2, MID, { scale: 1.15, wet: true, y: -0.6 });
  }
  if (variant < 2 || ruins) {
    // Light shafts slant down along the sun direction.
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.25, 0.35 + i * 0.25, -0.58));
      sheets.push({ geometry: softQuad(2.4 + i, 15, m.setPosition(i ? 6 : -4.5, 6, -9 - i * 17)), material: "shaft" });
    }
  }
  return { terrain: buildTerrain(kind), water: buildWater(kind), props: d.finish(), sheets };
}

export const FAR_SUFFIX = "_far";

export function propParts(library: PropLibrary, name: string) {
  const parts = library[name];
  if (!parts) throw new Error(`jungle.glb has no prop named "${name}"`);
  return parts;
}
