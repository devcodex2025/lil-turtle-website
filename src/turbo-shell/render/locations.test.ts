import { it, expect } from "vitest";
import { LEVELS } from "../core/levels";
import { landmarks } from "./locations";

it("keeps level scenery clear of the entire playable corridor", () => {
  expect(new Set(LEVELS.map(l=>l.location)).size).toBe(5);
  for (const {location} of LEVELS) {
    if (location==="jungle") continue;
    for (const i of [0,1]) {
      const g=landmarks(location,i);
      const p=g.attributes.position;
      expect(p.count).toBeGreaterThan(100);
      let nearest = Infinity;
      for (let j=0;j<p.count;j++) {
        if (p.getY(j)<4.3) nearest=Math.min(nearest,Math.abs(p.getX(j)));
      }
      expect(nearest).toBeGreaterThan(3.5);
      g.dispose();
    }
  }
});
