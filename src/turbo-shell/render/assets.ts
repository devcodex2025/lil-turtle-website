import * as THREE from "three";
import type { useGLTF } from "@react-three/drei";

type Loader = Parameters<NonNullable<Parameters<typeof useGLTF>[3]>>[0];

export type MaterialKey = "solid" | "leaf" | "glow" | "gold" | "waterfall";

export interface PropPart {
  geometry: THREE.BufferGeometry;
  material: MaterialKey;
}
export type PropLibrary = Record<string, PropPart[]>;

const BASE = process.env.NEXT_PUBLIC_TURBO_SHELL_ASSETS ?? "/turbo-shell";
const EXTENSION = process.env.NEXT_PUBLIC_TURBO_SHELL_MODELS === "json" ? "json" : "glb";
export const ASSET_URLS = { classic: `${BASE}/turtle.${EXTENSION}`, turtle: "/turbo-shell/riders/lil-turtle.glb", jungle: `${BASE}/jungle.${EXTENSION}` };

/**
 * Decodes buffers written inline as data: URIs without a network call. three.js
 * would fetch() them, which strict content-security policies refuse.
 */
export function decodeInlineBuffers(loader: Loader): void {
  loader.register((parser) => ({
    name: "inline-buffers",
    beforeRoot: () => {
      const { buffers = [] } = parser.json as { buffers?: { uri?: string }[] };
      buffers.forEach(({ uri }, i) => {
        const [, base64] = uri?.match(/^data:[^,]*;base64,(.*)$/) ?? [];
        if (!base64) return;
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        (parser as unknown as { cache: { add(key: string, value: unknown): void } }).cache.add(`buffer:${i}`, Promise.resolve(bytes.buffer));
      });
      return null;
    },
  }));
}

/** Undo glTF quantisation so geometry can be baked, merged and instanced freely. */
export function toFloat(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): THREE.BufferAttribute {
  const { itemSize, count } = attribute;
  const out = new Float32Array(itemSize * count);
  for (let i = 0; i < count; i++) for (let c = 0; c < itemSize; c++) out[i * itemSize + c] = attribute.getComponent(i, c);
  return new THREE.BufferAttribute(out, itemSize);
}

/** Flattens jungle.glb into named props with node transforms baked in. */
export function buildLibrary(scene: THREE.Object3D): PropLibrary {
  const library: PropLibrary = {};
  scene.updateMatrixWorld(true);
  scene.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    // GLTFLoader wraps multi-primitive meshes in a group that carries the prop's name.
    let owner: THREE.Object3D = object;
    while (owner.parent && owner.parent !== scene) owner = owner.parent;
    const source = object.geometry as THREE.BufferGeometry;
    const geometry = new THREE.BufferGeometry();
    for (const name of ["position", "normal", "color"] as const) geometry.setAttribute(name, toFloat(source.getAttribute(name)));
    if (geometry.getAttribute("color").itemSize === 4) geometry.setAttribute("color", dropAlpha(geometry.getAttribute("color") as THREE.BufferAttribute));
    const sway = source.getAttribute("_sway");
    if (sway) geometry.setAttribute("aSway", toFloat(sway));
    geometry.setIndex(source.getIndex());
    geometry.applyMatrix4(object.matrixWorld);
    (library[owner.name] ??= []).push({ geometry, material: (object.material as THREE.Material).name as MaterialKey });
  });
  return library;
}

function dropAlpha(color: THREE.BufferAttribute): THREE.BufferAttribute {
  const out = new Float32Array(color.count * 3);
  for (let i = 0; i < color.count; i++) for (let c = 0; c < 3; c++) out[i * 3 + c] = color.getComponent(i, c);
  return new THREE.BufferAttribute(out, 3);
}

export function disposeLibrary(library: PropLibrary): void {
  for (const parts of Object.values(library)) for (const p of parts) p.geometry.dispose();
}
