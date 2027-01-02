import * as T from "three";
import type { PropPart } from "./assets";
import { OBSTACLES, type StaticObstacle } from "../core/types";
import { Parts } from "./parts";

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
  const badge = new Parts();
  const up = type==="log", down = type==="branch";
  const y = spec.bottom + (up ? .43 : down ? .52 : 1.28);
  const z = spec.halfDepth;
  badge.add(new T.BoxGeometry(.94,.7,.035),up?"#e95400":down?"#004bd6":"#bd1532",0,y,z);
  for (const side of [-1,1]) {
    const angle = (up ? -.58 : down ? .58 : .78)*side;
    badge.add(new T.BoxGeometry(up || down ? .46 : .66,.13,.025).rotateZ(angle),
      "#ffffff",up||down?side*.16:0,y,z+.025);
  }
  parts.push({geometry:badge.finish(),material:"glow"});
}
