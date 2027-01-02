import * as T from "three";
import type { PropPart } from "./assets";
import { OBSTACLES, type StaticObstacle } from "../core/types";
import { Parts } from "./parts";

// The gate model includes posts below the opening. Its local y=0 is the road.
export function alignObstacle(type:StaticObstacle, parts:PropPart[]) {
  const spec = OBSTACLES[type];
  const box = new T.Box3();
  for (const {geometry} of parts) {
    geometry.computeBoundingBox();
    box.union(geometry.boundingBox!);
  }
  const center = box.getCenter(new T.Vector3());
  const size = box.getSize(new T.Vector3());
  const opening = type === "branch" ? parts.find(p=>p.material==="leaf")?.geometry.boundingBox?.min.y : undefined;
  const base = opening ?? box.min.y;
  const scaleY = (spec.top-spec.bottom)/(box.max.y-base);
  for (const {geometry} of parts) {
    geometry.translate(-center.x,-base,-center.z);
    geometry.scale(2*spec.halfWidth/size.x,scaleY,2*spec.halfDepth/size.z);
    geometry.translate(0,spec.bottom,0);
    if (opening !== undefined && opening > 0) {
      // Keep the lower edge of the foliage at slide height, and the feet embedded.
      const p = geometry.attributes.position;
      const ratio = spec.bottom / (opening * scaleY);
      for (let i=0; i<p.count; i++) {
        const y = p.getY(i);
        if (y < spec.bottom) p.setY(i,spec.bottom+(y-spec.bottom)*ratio);
      }
      geometry.computeBoundingBox();
    }
  }
  if (type !== "log" && type !== "branch") return;
  const badge = new Parts();
  const up = type==="log";
  const y = spec.bottom + (up ? .43 : .52);
  const z = spec.halfDepth;
  badge.add(new T.BoxGeometry(.94,.7,.035),up?"#e95400":"#004bd6",0,y,z);
  for (const side of [-1,1]) {
    const angle = (up ? -.58 : .58)*side;
    badge.add(new T.BoxGeometry(.46,.13,.025).rotateZ(angle),
      "#ffffff",side*.16,y,z+.025);
  }
  parts.push({geometry:badge.finish(),material:"glow"});
}
