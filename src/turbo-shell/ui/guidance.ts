import { CONFIG } from "../core/config";
import { ENEMIES } from "../core/enemies";
import { LEVELS, levelAt } from "../core/levels";
import type { Simulation } from "../core/simulation";
import { OBSTACLES } from "../core/types";

export function impact(sim:Simulation) {
  const stage = LEVELS[levelAt(sim.d)];
  if (sim.cause==="gap") return "Fell into a gap · Jump";
  if (sim.cause==="water") return "Missed the bridge";
  switch (sim.hit) {
    case "enemy": return "Hit "+ENEMIES[stage.location];
    case "log": return sim.flying ? "Low gate · Climb" : (stage.ride==="snowboard" ? "Snowdrift" : "Log")+" · Jump";
    case "branch": return sim.flying ? "High gate · Dive" : "Branch · Slide";
    case "barrier": return "Barrier · Change lane";
    case "rock": return sim.flying ? "Closed gate · Steer" : "Rock · Change lane";
    default: return "Collision";
  }
}

export function guidance(sim:Simulation, novice:boolean, touch:boolean) {
  if (sim.dead) return impact(sim);
  if (sim.falling) return null;
  const step = sim.track.route.find(r=>r.to>sim.d);
  const turbo = novice && sim.charge>=CONFIG.turbo.max && !sim.turbo
    ? touch ? "Tap shell for Turbo" : "Shift for Turbo" : null;
  if (!step) return turbo;
  const eta = (step.from-sim.d-CONFIG.player.halfDepth)/sim.speed;
  const lane = step.lane;
  const left = lane<sim.lane;
  const steer = touch ? left ? "Swipe left" : "Swipe right" : left ? "← Move left" : "→ Move right";
  const hole = sim.track.segments.find(s=>s.hole?.from===step.from);
  const current = sim.track.obstacles.find(o=>o.d===step.d && o.lane===sim.lane && !o.broken && !o.stunned);
  if (eta<0 || eta>(novice && sim.d<60 ? 2.6 : 1.1)) return turbo;
  if (hole?.kind==="river") return hole.hole?.bridges.includes(sim.lane) ? null : steer+" · Bridge";
  if (current && OBSTACLES[current.type].breakable && sim.turbo>eta+.2) return turbo;
  if (current && step.lane!==sim.lane && !["log","branch"].includes(current.type)) return steer;
  if (!current && !hole) return turbo;
  const down = current?.type==="branch";
  if (down ? sim.y<-.3 || sim.sliding : sim.y>.3) return null;
  const action = sim.flying ? down ? "Dive" : "Climb" : down ? "Slide" : "Jump";
  const input = touch ? down ? "Swipe down" : "Swipe up" : down ? "↓" : "↑";
  // Preview the action first, then prompt the actual input inside its usable window.
  return eta>(sim.flying ? .46 : hole ? .32 : .43) ? action+" ahead" : input+" · "+action;
}
