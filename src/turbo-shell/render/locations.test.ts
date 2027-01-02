import { sculpture, Waypoints } from "./waypoints";
import { MeshStandardMaterial } from "three";
import { swell } from "./waves";
import { CONFIG } from "../core/config";
import { it, expect } from "vitest";
import { LEVELS } from "../core/levels";
import { OBSTACLES } from "../core/types";
import { landmarks, snowDrift } from "./locations";

it("keeps level scenery clear of the entire playable corridor", () => {
  expect(new Set(LEVELS.map(l=>l.location)).size).toBe(8);
  for (const {location} of LEVELS) {
    if (location==="jungle" || location==="lagoon") continue;
    for (const i of [0,1]) {
      const g=landmarks(location,i);
      const p=g.attributes.position;
      expect(p.count).toBeGreaterThan(100);
      let nearest = Infinity;
      for (let j=0;j<p.count;j++) {
        if (p.getY(j)<4.3 && (location!=="sky" || p.getY(j)>-2.6)) nearest=Math.min(nearest,Math.abs(p.getX(j)));
      }
      expect(nearest).toBeGreaterThan(3.5);
      g.dispose();
    }
  }
});

it("matches the snow bank obstacle to the jump hitbox",()=>{
  const g = snowDrift();
  g.computeBoundingBox();
  const box = g.boundingBox!;
  expect(box.max.y-0.05).toBeCloseTo(OBSTACLES.log.top);
  expect(box.max.x).toBeCloseTo(OBSTACLES.log.halfWidth);
  expect(box.max.z).toBeCloseTo(OBSTACLES.log.halfDepth);
  expect(g.attributes.color.count).toBe(g.attributes.position.count);
  g.dispose();
});

it("uses blue arrows and no red tint on snowdrifts", () => {
  const g = snowDrift();
  const { color, position } = g.attributes;
  let visibleArrow = false;
  for (let i = 0; i < color.count; i++) {
    const r = color.getX(i), green = color.getY(i), b = color.getZ(i);
    expect(r).toBeLessThanOrEqual(green);
    expect(green).toBeLessThanOrEqual(b);
    if (position.getZ(i) > 0 && b > 0.65 && green < 0.15) visibleArrow = true;
  }
  expect(visibleArrow).toBe(true);
  g.dispose();
});

it("keeps the waves continuous across pooled segments and moving under the board",()=>{
  for(const x of [-2.4,0,2.4]) {
    const a=swell(x,0,0);
    expect(swell(x,CONFIG.track.segmentLength,0)).toBeCloseTo(a,8);
    expect(swell(x,0,1)).not.toBeCloseTo(a,4);
  }
});

it("keeps all 16 sculptures outside the race and previews the next course at the line",()=>{
  const material = new MeshStandardMaterial();
  const markers = new Waypoints(material);
  for (const [i,{location,start,end}] of LEVELS.entries()) {
    for (const second of [false,true]) {
      const g = sculpture(location,second);
      g.computeBoundingBox();
      expect(g.boundingBox!.min.x,location).toBeGreaterThan(3.5);
      g.dispose();
      markers.update(i,start+(second?1000:0));
      expect(markers.root.children[i*2+Number(second)].visible).toBe(true);
    }
    markers.update(i,end-25);
    expect(markers.root.children.filter(m=>m.visible)).toHaveLength(i===7?0:1);
  }
  markers.dispose();
  material.dispose();
});
