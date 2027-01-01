export type Lane = -1 | 0 | 1;
export const LANES: readonly Lane[] = [-1, 0, 1];

export type Action = "left" | "right" | "jump" | "slide" | "turbo";

export type StaticObstacle = "log" | "rock" | "branch" | "barrier";
export type ObstacleType = StaticObstacle | "enemy";
export type SegmentKind = "jungle" | "ruins" | "river" | "gap";
export type PickupType = "coin" | "energy";

export interface ObstacleSpec {
  halfWidth: number;
  halfDepth: number;
  bottom: number;
  top: number;
  /** Turbo smashes it. Rocks, gaps and water are never breakable. */
  breakable: boolean;
}

export const OBSTACLES: Record<ObstacleType, ObstacleSpec> = {
  enemy: { halfWidth: 0.76, halfDepth: 0.48, bottom: 0, top: 1.1, breakable: true },
  log: { halfWidth: 1.05, halfDepth: 0.4, bottom: 0, top: 0.85, breakable: true },
  rock: { halfWidth: 0.95, halfDepth: 0.7, bottom: 0, top: 2.6, breakable: false },
  branch: { halfWidth: 1.05, halfDepth: 0.35, bottom: 1.05, top: 3.4, breakable: true },
  barrier: { halfWidth: 1.0, halfDepth: 0.35, bottom: 0, top: 2.5, breakable: true },
};

export interface Obstacle {
  id: number;
  type: ObstacleType;
  lane: Lane;
  d: number;
  broken: boolean;
  passed: boolean;
  /** A stomp stops the enemy at this world position for the rest of the encounter. */
  stunned?: { tick: number; x: number; d: number };
}

export type Pickup = ({ type: "coin"; coinIndex: number } | { type: "energy" }) & {
  id: number;
  lane: Lane;
  d: number;
  y: number;
  taken: boolean;
};

export interface Segment {
  index: number;
  start: number;
  kind: SegmentKind;
  /** Cosmetic choice; never affects gameplay. */
  variant: number;
  /** Present on river and gap segments. */
  hole?: { from: number; to: number; bridges: readonly Lane[] };
}

/** One step of the route the generator guarantees to be clear. */
export interface RouteStep {
  d: number;
  /** Where the obstacle or hole begins / ends. */
  from: number;
  to: number;
  lane: Lane;
  enemy?: boolean;
  action: "free" | "jump" | "slide";
}

export type DeathCause = "obstacle" | "gap" | "water";

export type GameEventType =
  | "lane"
  | "edge"
  | "checkpoint"
  | "ramp"
  | "jump"
  | "land"
  | "slide"
  | "coin"
  | "energy"
  | "turboReady"
  | "turboStart"
  | "turboWarning"
  | "turboEnd"
  | "break"
  | "stun"
  | "nearMiss"
  | "tierUp"
  | "fall"
  | "death";

export interface GameEvent {
  type: GameEventType;
  x: number;
  y: number;
  d: number;
  /** Obstacle type for break/death, tier for tierUp, sprite index for coin. */
  detail?: string | number;
}
