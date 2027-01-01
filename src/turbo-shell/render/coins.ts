import * as THREE from "three";
import { COIN_ATLAS, COINS } from "../core/coins";
import { enhance } from "./materials";

const RADIUS = 0.4;
const CAPACITY = 96;

/** Keep both faces upright, including the lettering on the reverse. */
export function coinGeometry() {
  const disc = new THREE.CylinderGeometry(RADIUS, RADIUS, 0.105, 32).rotateX(Math.PI / 2);
  const { position, normal, uv } = disc.attributes;
  for (let i = 0; i < position.count; i++) {
    const face = normal.getZ(i);
    if (Math.abs(face) < 0.5) {
      // Sample a band of the gold rim along the edge.
      uv.setXY(i, 0.5, 0.93 + position.getZ(i) * 0.35);
    } else {
      uv.setXY(i, 0.5 + face * position.getX(i) / (2 * RADIUS), 0.5 + position.getY(i) / (2 * RADIUS));
    }
  }
  return disc;
}

/** All six designs share a single draw call and the same bend as the track. */
export class CoinPool {
  private readonly tile = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY), 1);
  private readonly mesh: THREE.InstancedMesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;

  constructor(parent: THREE.Object3D) {
    const map = new THREE.TextureLoader().load(COIN_ATLAS);
    map.colorSpace = THREE.SRGBColorSpace;
    const material = enhance(new THREE.MeshBasicMaterial({ name: "coinAtlas", map, toneMapped: false }), {
      patch(shader) {
        shader.vertexShader = "attribute float coinTile;\n" + shader.vertexShader.replace(
          "#include <uv_vertex>",
          `#include <uv_vertex>
           vMapUv.x = (vMapUv.x + coinTile) / ${COINS.length}.0;`,
        );
      },
    });
    const geometry = coinGeometry();
    geometry.setAttribute("coinTile", this.tile.setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.InstancedMesh(geometry, material, CAPACITY);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    parent.add(this.mesh);
  }

  begin() {
    this.mesh.count = 0;
  }

  add(matrix: THREE.Matrix4, index: number) {
    if (this.mesh.count >= CAPACITY) return;
    this.tile.setX(this.mesh.count, index);
    this.mesh.setMatrixAt(this.mesh.count++, matrix);
  }

  end() {
    this.mesh.visible = this.mesh.count > 0;
    if (this.mesh.visible) {
      this.mesh.instanceMatrix.needsUpdate = true;
      this.tile.needsUpdate = true;
    }
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.map?.dispose();
    this.mesh.material.dispose();
    // WorldView releases all InstancedMesh buffers together.
  }
}
