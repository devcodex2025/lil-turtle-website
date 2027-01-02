import * as T from "three";
import type { PropPart } from "./assets";
import { OBSTACLES, type StaticObstacle } from "../core/types";

// Apply a single transform to all materials, keeping foliage and wood together.
export function alignObstacle(type:StaticObstacle, parts:PropPart[]) {
  const spec = OBSTACLES[type];
  const box = new T.Box3();
  for (const {geometry} of parts) {
    geometry.computeBoundingBox();
    box.union(geometry.boundingBox!);
  }
  const center = box.getCenter(new T.Vector3());
  const size = box.getSize(new T.Vector3());
  for (const {geometry} of parts) {
    geometry.translate(-center.x,-box.min.y,-center.z);
    geometry.scale(2*spec.halfWidth/size.x,(spec.top-spec.bottom)/size.y,2*spec.halfDepth/size.z);
    geometry.translate(0,spec.bottom,0);
  }
}
