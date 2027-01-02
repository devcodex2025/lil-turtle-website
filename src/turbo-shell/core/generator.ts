import { CUES, sequence, type Beat } from "./sequences";
import { COINS } from "./coins";
import { FINISH_APPROACH, inFlight, LAGOON, LEVELS, levelAt } from "./levels";
import { CONFIG, difficultyAt, speedAt } from "./config";
import { Rng } from "./rng";
import {
  LANES,
  OBSTACLES,
  type Lane,
  type Obstacle,
  type ObstacleType,
  type Pickup,
  type RouteStep,
  type Segment,
  type SegmentKind,
} from "./types";

const T = CONFIG.track;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

type Cell = ObstacleType | null;

/**
 * Builds the track row by row from a seed.
 *
 * Fairness contract: the generator walks a *route* through the track. Each row
 * leaves the route lane open, or blocked only by something one action clears
 * (log → jump, branch → slide), and consecutive route lanes are never further
 * apart than the time between rows allows. Everything else is decoration that
 * can hurt you. `autopilot.ts` plays the route through the real simulation in
 * the test suite, so the contract is proved rather than assumed.
 */
export class TrackGenerator {
  readonly segments: Segment[] = [];
  readonly obstacles: Obstacle[] = [];
  readonly pickups: Pickup[] = [];
  readonly ramps: number[] = [T.firstRamp];
  readonly route: RouteStep[] = [];

  private readonly rng: Rng;
  /** Separate stream so cosmetic choices can change without altering gameplay. */
  private readonly decor: Rng;
  private nextId = 1;
  private nextSegment = 0;
  private lastRow: number = T.introClear;
  private routeLane: Lane = 0;
  private rowCount = 0;
  private coinTrail = 0;
  private rowsSinceEnergy = 0;
  private rowsSinceHazard = 0;
  private beats: Beat[] = [];
  private lastWasHole = false;
  private ruinsLeft = 0;

  constructor(seed: number) {
    this.rng = new Rng(seed);
    this.decor = new Rng(seed ^ 0x9e3779b9);
    while (this.nextSegment * T.segmentLength < T.introClear) this.pushSegment("jungle");
  }

  /** Extends the world to at least `distance` and drops what lies behind `keepFrom`. */
  update(distance: number, keepFrom: number): void {
    while (this.lastRow < distance) this.addRow();
    trim(this.segments, (s) => s.start + T.segmentLength < keepFrom);
    trim(this.obstacles, (o) => o.d < keepFrom);
    trim(this.pickups, (p) => p.d < keepFrom);
    trim(this.ramps, end => end < keepFrom);
    trim(this.route, (r) => r.to < keepFrom);
  }

  private addRow(): void {
    const { rng } = this;
    const previous = this.lastRow;
    const difficulty = difficultyAt(previous);
    const rowTime = lerp(CONFIG.difficulty.rowTimeEasy, CONFIG.difficulty.rowTimeHard, difficulty);
    const spacing = speedAt(previous) * rowTime;
    // Allow a clean approach, then at least a second to read the new course.
    let target = previous + spacing;
    for (const level of LEVELS) {
      if (target > level.end-9 && target < level.end+22) target = level.end+22;
    }

    const stage = LEVELS[levelAt(target)];
    const section = CUES.findIndex(offset=>previous < stage.start+offset && target>=stage.start+offset);
    if (section>=0) this.beats = sequence(stage.location,section);
    const beat = this.beats.shift();
    if (stage.location === "peaks") {
      this.routeLane = 0;
      if (beat) this.peakRow(target,beat);
      else if (target < stage.start+102 || (!this.lastWasHole && this.rowsSinceHazard===0)) {
        this.addHole(target,difficulty);
      } else if (this.lastWasHole) {
        // Leave the landing clear even at maximum Turbo speed.
        this.peakRow(target,"rest");
        this.rowsSinceHazard = 1;
      } else {
        const approach = target >= stage.end-FINISH_APPROACH && target < stage.end+85;
        this.peakRow(target,approach ? "jump" : "rival");
      }
    } else if (beat) {
      this.addBeat(target,beat);
    } else if (previous < LAGOON.start && target >= LAGOON.start) {
      // Replay the original centre launch. Even at full Turbo the rider
      // lands before the first row, and the side lanes can bypass the pad.
      this.ramps.push(LAGOON.start + T.firstRamp);
      target = LAGOON.start + 60;
      this.lastWasHole = false;
      this.rowsSinceHazard = 0;
      this.placeRow(target, ["rock", null, "rock"], 0);
    } else if (stage.ride === "car") {
      // A continuous circuit. Slalom between walls and hop over tyre stacks.
      this.lastWasHole = false;
      const lane = this.stepRoute(difficulty);
      const jump = target < stage.start + 40 ? false : target < stage.start + 63 || rng.chance(.29);
      const cells: Cell[] = LANES.map(l => l === lane ? (jump ? "log" : null)
        : rng.chance(.63) ? "rock" : "barrier");
      this.placeRow(target, cells, lane);
    } else if (inFlight(target)) {
      // Start with a climb and a dive, then mix in lane changes. No ground gaps.
      this.lastWasHole = false;
      const lesson = target < stage.start + 63;
      const lane = lesson ? this.routeLane : this.stepRoute(difficulty);
      const action = target < stage.start + 40 ? "log" : target < stage.start + 63 ? "branch"
        : rng.pick(["log", "branch", null, null] as const);
      const cells: Cell[] = LANES.map(l => lesson || l === lane ? action : rng.chance(0.75) ? "rock" : "barrier");
      this.placeRow(target, cells, lane);
    } else if (this.rowCount < 3) {
      this.addLessonRow(target);
    } else {
      const hazard = lerp(CONFIG.difficulty.hazardEasy, CONFIG.difficulty.hazardHard, difficulty);
      if (this.rowsSinceHazard >= 3 && rng.chance(hazard)) this.addHole(target, difficulty);
      else this.addObstacleRow(target, difficulty);
    }
    this.rowCount++;
    this.addPickups(previous, this.route[this.route.length - 1]);
    this.fillSegments(this.lastRow);
  }

  private peakRow(d: number, beat: Beat) {
    const cell = beat === "jump" ? "log" : beat === "rival" ? "enemy" : null;
    this.placeRow(d,[null,cell,null],0,true);
    this.lastWasHole = false;
    this.rowsSinceHazard = 0;
  }

  private addBeat(d:number,beat:Beat) {
    // A turn moves one lane only. The opposite lanes stay closed even in Turbo.
    const lane = beat!=="turn" ? this.routeLane : this.routeLane===0 ? (this.rng.chance(.5) ? -1 : 1) : 0;
    const cells:Cell[] = LANES.map(l=>{
      if (beat==="rest") return l===(lane===0 ? 1 : 0) ? "barrier" : null;
      if (beat==="turn") return l===lane ? null : "rock";
      if (beat==="rival") return l===lane ? "enemy" : "barrier";
      return beat==="jump" ? "log" : "branch";
    });
    this.placeRow(d,cells,lane,true);
    this.lastWasHole = false;
    this.rowsSinceHazard = 0;
  }

  /** The first three rows always teach move, jump, slide, in that order. */
  private addLessonRow(d: number): void {
    const lesson = this.rowCount;
    if (lesson === 0) {
      const lane: Lane = this.rng.chance(0.5) ? -1 : 1;
      this.placeRow(d, [lane === -1 ? null : "rock", "rock", lane === 1 ? null : "rock"], lane);
    } else {
      const type: ObstacleType = lesson === 1 ? "log" : "branch";
      this.placeRow(d, [type, type, type], this.routeLane);
    }
  }

  private addObstacleRow(d: number, difficulty: number): void {
    const { rng } = this;
    const D = CONFIG.difficulty;
    const lane = this.stepRoute(difficulty);
    const cells: Cell[] = [null, null, null];

    // Straight after a jump over a hole the turtle may still be airborne, so
    // that row's route lane stays completely open.
    const needsAction = !this.lastWasHole && rng.chance(lerp(D.actionEasy, D.actionHard, difficulty));
    const routeCell = (needsAction ? (rng.chance(0.55) ? "log" : "branch") : null) as Cell;
    const clutter = lerp(D.clutterEasy, D.clutterHard, difficulty);
    const wide = routeCell !== null && rng.chance(0.3);

    for (const other of LANES) {
      const i = other + 1;
      if (other === lane) cells[i] = routeCell;
      else if (wide) cells[i] = routeCell;
      else if (rng.chance(clutter)) cells[i] = this.pickBlocker(difficulty);
    }
    // Never serve an empty row: it reads as a bug.
    if (!cells.some(Boolean)) {
      cells[(lane === 0 ? rng.pick([-1, 1]) : 0) + 1] = this.pickBlocker(difficulty);
    }
    this.placeRow(d, cells, lane);
    this.lastWasHole = false;
    this.rowsSinceHazard++;
  }

  private pickBlocker(difficulty: number): ObstacleType {
    const roll = this.rng.next();
    const solid = lerp(0.5, 0.72, difficulty);
    if (roll < solid * 0.5) return "rock";
    if (roll < solid) return "barrier";
    return roll < solid + (1 - solid) * 0.55 ? "log" : "branch";
  }

  private stepRoute(difficulty: number): Lane {
    const { rng } = this;
    if (rng.chance(0.3)) return this.routeLane;
    const options = LANES.filter((l) => {
      const hop = Math.abs(l - this.routeLane);
      return hop === 1 || (hop === 2 && difficulty < 0.35);
    });
    return rng.pick(options);
  }

  private placeRow(d: number, cells: Cell[], lane: Lane, scripted = false): void {
    // One challenger per encounter. Alternate jump encounters and lane dodges.
    // Avoid tutorials, launch pads, landings after gaps and the finish corridor.
    const level = LEVELS[levelAt(d)];
    if (!scripted && this.rowCount%5===3 && !this.lastWasHole && d > level.start + 85 &&
        (d < level.end - FINISH_APPROACH || d > level.end + 85)) {
      const onRoute = this.rowCount % 10 === 3 && cells[lane+1] !== "branch";
      const other = lane !== this.routeLane ? this.routeLane : lane === 0 ? 1 : 0;
      const target = onRoute ? lane : other;
      cells[target+1] = "enemy";
    }
    cells.forEach((type, i) => {
      if (!type) return;
      this.obstacles.push({
        id: this.nextId++,
        type,
        lane: (i - 1) as Lane,
        d,
        broken: false,
        passed: false,
      });
    });
    const own = cells[lane + 1];
    const half = own ? OBSTACLES[own].halfDepth : 0.7;
    this.route.push({
      d,
      from: d - half,
      to: d + half,
      lane,
      enemy: own === "enemy",
      action: own === "log" || own === "enemy" ? "jump" : own === "branch" ? "slide" : "free",
    });
    this.routeLane = lane;
    this.lastRow = d;
  }

  /** Gaps and rivers sit at the centre of their own segment. */
  private addHole(target: number, difficulty: number): void {
    const { rng } = this;
    const L = T.segmentLength;
    let index = Math.max(this.nextSegment, Math.ceil((target - L / 2) / L));
    if (index * L + L / 2 < target) index++;
    for (const level of LEVELS) {
      const centre = index * L + L / 2;
      if (centre > level.end-15 && centre < level.end+28) index++;
    }
    const centre = index * L + L / 2;
    // A snapped hazard must never skip an authored cue or the Lagoon launch.
    const stage = LEVELS[levelAt(centre)];
    if (CUES.some(offset=>target<stage.start+offset && centre+T.riverLength/2>=stage.start+offset)
        || (target<LAGOON.start && centre>=LAGOON.start)) {
      if (stage.location === "peaks") this.peakRow(target,"rest");
      else this.addObstacleRow(target,difficulty);
      return;
    }
    // Snapping a ground hazard to a segment centre can push it past takeoff.
    if (inFlight(centre)) {
      this.addObstacleRow(target,difficulty);
      return;
    }
    while (this.nextSegment < index) this.pushSegment(this.pickKind());
    const mountain = stage.location === "peaks";
    const river = !mountain && rng.chance(0.55);
    const length = river ? T.riverLength : mountain ? T.mountainGap : T.gapLength;
    const from = centre - length / 2;
    const to = centre + length / 2;

    let bridges: Lane[] = [];
    let lane = this.routeLane;
    if (river) {
      lane = this.stepRoute(difficulty);
      const second = LANES.filter((l) => l !== lane);
      bridges = difficulty < 0.3 || rng.chance(0.3) ? [lane, rng.pick(second)] : [lane];
      bridges.sort((a, b) => a - b);
    }
    if (!river && !mountain) this.ramps.push(from - 0.3);
    this.pushSegment(river ? "river" : "gap", { from, to, bridges });
    this.route.push({ d: centre, from, to, lane, action: river ? "free" : "jump" });
    this.routeLane = lane;
    // Row spacing after a hole is measured from its far edge.
    this.lastRow = to;
    this.lastWasHole = true;
    this.rowsSinceHazard = 0;
  }

  private fillSegments(until: number): void {
    while (this.nextSegment * T.segmentLength <= until) this.pushSegment(this.pickKind());
  }

  private pickKind(): SegmentKind {
    if (this.ruinsLeft > 0) {
      this.ruinsLeft--;
      return "ruins";
    }
    if (this.nextSegment > 3 && this.decor.chance(0.16)) {
      this.ruinsLeft = 1 + this.decor.int(2);
      return "ruins";
    }
    return "jungle";
  }

  private pushSegment(kind: SegmentKind, hole?: Segment["hole"]): void {
    const index = this.nextSegment++;
    this.segments.push({
      index,
      start: index * T.segmentLength,
      kind,
      variant: this.decor.int(4),
      hole,
    });
  }

  private addPickups(previous: number, step: RouteStep): void {
    const { rng } = this;
    this.rowsSinceEnergy++;
    const energy = this.rowsSinceEnergy >= 2 && rng.chance(0.55);
    if (energy) this.rowsSinceEnergy = 0;

    const room = step.from - previous;
    const ravine = step.to-step.from > 2 && LEVELS[levelAt(step.d)].location==="peaks";
    const coins = ravine || rng.chance(0.8);
    const pitch = Math.max(1.5, speedAt(previous) * 0.1);

    if (coins && step.enemy) {
      // Keep even the leading coins above the rival so its silhouette stays readable.
      const spacing = speedAt(step.d) * 0.068;
      for (let i = -2; i <= 2; i++) {
        this.addPickup("coin", step.lane, step.d + i * spacing, 2.65 - i * i * 0.12);
      }
    } else if (coins && inFlight(step.d) && step.action !== "free") {
      const direction = step.action === "jump" ? 1 : -1;
      for (let i = -2; i <= 2; i++) {
        this.addPickup("coin", step.lane, step.d + i * pitch, 0.8 + direction * (1.9 - 0.34 * i * i));
      }
    } else if (coins && step.action === "jump") {
      // An arc that follows the jump itself: take-off to landing.
      const span = speedAt(step.d) * CONFIG.player.jumpTime * 0.8;
      for (let i = 0; i < 5; i++) {
        const u = i / 4;
        const y = 0.7 + 4 * u * (1 - u) * (CONFIG.player.jumpHeight - 0.15);
        this.addPickup("coin", step.lane, step.d + (u - 0.5) * span, y);
      }
    } else if (coins) {
      const count = Math.min(6, Math.floor((room * 0.55) / pitch));
      for (let i = 0; i < count; i++) {
        this.addPickup("coin", step.lane, step.from + 1.4 - i * pitch, step.action === "slide" ? 0.45 : 0.7);
      }
    }
    // Change the artwork once per trail without consuming any gameplay RNG.
    if (coins) this.coinTrail = (this.coinTrail + 1) % COINS.length;
    if (energy) this.addPickup("energy", step.lane, previous + room * 0.36, 0.95);
  }

  private addPickup(type: Pickup["type"], lane: Lane, d: number, y: number): void {
    const pickup = { id: this.nextId++, lane, d, y, taken: false };
    this.pickups.push(type === "coin" ? { ...pickup, type, coinIndex: this.coinTrail } : { ...pickup, type });
  }
}

function trim<T>(items: T[], expired: (item: T) => boolean): void {
  let n = 0;
  for (const item of items) if (!expired(item)) items[n++] = item;
  items.length = n;
}
