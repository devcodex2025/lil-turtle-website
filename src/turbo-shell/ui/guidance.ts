import { CONFIG } from "../core/config";
import { ENEMIES } from "../core/enemies";
import { LEVELS, levelAt } from "../core/levels";
import type { Simulation } from "../core/simulation";

export function impact(sim:Simulation) {
  const stage = LEVELS[levelAt(sim.d)];
  if (sim.cause==="gap") return "Fell into a gap · Jump";
  if (sim.cause==="water") return "Missed the bridge";
  switch (sim.hit) {
    case "enemy": return "Hit "+ENEMIES[stage.location];
    case "log": return stage.ride==="sub" ? "Coral · Rise" : stage.ride==="car" ? "Tires · Jump" : sim.flying ? "Low gate · Climb" : (stage.ride==="snowboard" ? "Snowdrift" : "Log")+" · Jump";
    case "branch": return stage.ride==="sub" ? "Rock arch · Dive" : sim.flying ? "High gate · Dive" : "Branch · Slide";
    case "barrier": return "Barrier · Change lane";
    case "rock": return stage.ride==="sub" ? "Reef · Steer" : stage.ride==="car" ? "Wall · Steer" : sim.flying ? "Closed gate · Steer" : "Rock · Change lane";
    default: return "Collision";
  }
}

export function guidance(sim:Simulation, novice:boolean, touch:boolean) {
  if (sim.dead) return impact(sim);
  if (sim.falling || !novice || sim.charge < CONFIG.turbo.max || sim.turbo > 0) return null;
  return touch ? "Tap shell for Turbo" : "Shift for Turbo";
}
