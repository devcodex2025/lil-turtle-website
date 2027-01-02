import { LEVELS, levelAt } from "./levels";
/**
 * Every tunable gameplay constant lives here. Units: metres, seconds.
 * Changing anything in this file changes simulation results, so bump
 * SIM_VERSION: replays recorded under another version must be rejected.
 */
export const SIM_VERSION = 17;

export const CONFIG = {
  /** Fixed simulation step. Rendering interpolates between steps. */
  step: 1 / 60,
  /** Longest wall-clock slice simulated per rendered frame (avoids a death spiral after a stall). */
  maxFrame: 0.1,

  track: {
    laneWidth: 2.4,
    segmentLength: 40,
    /** How far ahead of the player the world exists. */
    ahead: 170,
    /** How far behind the player objects survive before being recycled. */
    behind: 14,
    /** Obstacle-free run-up at the start of a run. */
    introClear: 42,
    firstRamp: 22,
    rampLength: 3,
    rampHeight: 0.32,
    gapLength: 4.4,
    mountainGap: 8.4,
    riverLength: 9,
    /** Lateral half-width of a plank bridge that still holds the turtle. */
    bridgeHalfWidth: 1.25,
    /** Forgiveness at each edge of a gap or river. */
    edgeGrace: 0.35,
  },

  speed: {
    start: 11,
    max: 24,
    /** Distance at which ~63% of the start→max ramp is reached. */
    ramp: 24000,
  },

  player: {
    /** Exponential lateral response (1/s). 18 ≈ 90% of a lane change in 0.13 s. */
    laneResponse: 18,
    jumpHeight: 2.05,
    jumpTime: 0.66,
    fastFall: 24,
    slideTime: 0.62,
    /** An input made slightly too early is remembered this long. */
    inputBuffer: 0.14,
    halfWidth: 0.42,
    halfDepth: 0.4,
    height: 1.55,
    slideHeight: 0.75,
    /** Slightly taller than a branch is high, so the shell smashes branches instead of slipping under. */
    turboHeight: 1.15,
  },

  difficulty: {
    /** Distance constant for the 0→1 difficulty curve. */
    ramp: 28800,
    /** Seconds between obstacle rows at difficulty 0 and 1. */
    rowTimeEasy: 1.6,
    rowTimeHard: 0.95,
    /** Chance that a row is a gap / river (0→1 difficulty). */
    hazardEasy: 0.12,
    hazardHard: 0.24,
    /** Chance that a non-route lane is blocked. */
    clutterEasy: 0.45,
    clutterHard: 0.92,
    /** Chance the route lane itself demands a jump or slide. */
    actionEasy: 0.35,
    actionHard: 0.6,
  },

  turbo: {
    max: 100,
    perOrb: 20,
    duration: 5,
    speedMultiplier: 1.5,
    scoreMultiplier: 2,
    /** Seconds to blend speed in and out. */
    blend: 0.35,
    /** Seconds before the end at which the HUD warns the player. */
    warning: 1.2,
  },

  score: {
    perMetre: 1,
    perCoin: 10,
    perBreak: 25,
    perNearMiss: 15,
    /** Seconds before impact within which a dodge counts as a close call. */
    nearMissWindow: 0.3,
    /** Flow points needed for ×1 … ×5. */
    flowTiers: [0, 15, 40, 80, 130],
    flowPerCoin: 1,
    flowPerNearMiss: 6,
    flowPerBreak: 4,
    /** Flow starts draining this long after the last gain… */
    flowHold: 3,
    /** …at this many points per second. */
    flowDrain: 6,
  },

  pickup: {
    radiusX: 1.05,
    radiusD: 0.9,
    radiusY: 1.15,
  },
} as const;

export const GRAVITY = (8 * CONFIG.player.jumpHeight) / CONFIG.player.jumpTime ** 2;
export const JUMP_VELOCITY = (4 * CONFIG.player.jumpHeight) / CONFIG.player.jumpTime;

export function speedAt(distance: number): number {
  const { start, max, ramp } = CONFIG.speed;
  return Math.min(max, start + (max - start) * (1 - Math.exp(-distance / ramp)) + LEVELS[levelAt(distance)].pace);
}

export function difficultyAt(distance: number): number {
  return Math.min(1, 1 - Math.exp(-distance / CONFIG.difficulty.ramp) + LEVELS[levelAt(distance)].pressure);
}
