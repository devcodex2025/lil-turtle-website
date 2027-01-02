import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Bake each assembly into one mesh. Moving parts can be built separately.
export class Parts {
  private pieces: T.BufferGeometry[] = [];

  add(shape: T.BufferGeometry, paint: string, x: number, y: number, z: number) {
    const g = shape.index ? shape.toNonIndexed() : shape;
    g.deleteAttribute("uv");
    g.translate(x, y, z);
    const color = new T.Color(paint);
    const data = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < data.length; i += 3) color.toArray(data, i);
    g.setAttribute("color", new T.BufferAttribute(data, 3));
    this.pieces.push(g);
  }

  addPainted(geometry: T.BufferGeometry) {
    this.pieces.push(geometry);
  }

  finish() {
    return mergeGeometries(this.pieces);
  }
}
