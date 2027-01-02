import { CONFIG } from "./config";
import type { Lane } from "./types";
import type { LEVELS } from "./levels";

export const ENEMIES = {
  jungle: "Crab", city: "Bot", alpine: "Yeti", ocean: "Puffer",
  temple: "Idol", sky: "Bat", skyline: "Sky bat", circuit: "Pit bot", reef: "Lionfish", peaks: "Rock guardian", lagoon: "Pirate", noel: "Snowman",
} as const satisfies Record<typeof LEVELS[number]["location"], string>;

// The same fixed-step clock drives the collision centre and the rendered patrol.
export function enemyX(lane: Lane, id: number, tick: number) {
  return lane * CONFIG.track.laneWidth + 0.28 * Math.sin(tick * CONFIG.step * 4.2 + id);
}

// Charge toward the player, meeting them at the row used by the route planner.
export function enemyDistance(row: number, player: number) {
  return row + Math.max(-2, Math.min(4.5, (row - player) * 0.32));
}
