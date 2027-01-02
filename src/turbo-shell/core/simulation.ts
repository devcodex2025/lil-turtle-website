import { enemyDistance, enemyX } from "./enemies";
import { COINS } from "./coins";
import { CHECKPOINT_BONUS, PEAKS, inFlight, LEVELS, levelAt } from "./levels";
import { CONFIG, GRAVITY, JUMP_VELOCITY, speedAt } from "./config";
import { TrackGenerator } from "./generator";
import {
  OBSTACLES,
  type Action,
  type DeathCause,
  type GameEvent,
  type GameEventType,
  type Lane,
  type ObstacleType,
  type Segment,
} from "./types";

const P = CONFIG.player;
const TB = CONFIG.turbo;
const S = CONFIG.score;
const DT = CONFIG.step;

/** One recorded input: the action was applied at the start of `tick`. */
export type RecordedInput = [tick: number, action: Action];

/**
 * The whole game, without a renderer. Same seed + same inputs → same result.
 * Nothing here touches the DOM, the clock or Math.random.
 */
export class Simulation {
  readonly track: TrackGenerator;
  readonly inputs: RecordedInput[] = [];
  readonly events: GameEvent[] = [];

  tick = 0;
  /** Distance travelled; `prev*` values let the renderer interpolate. */
  d = 0;
  prevD = 0;
  x = 0;
  prevX = 0;
  y = 0;
  prevY = 0;
  vy = 0;
  lane: Lane = 0;
  grounded = true;
  falling = false;
  slide = 0;
  speed: number = CONFIG.speed.start;

  charge = 0;
  turbo = 0;
  /** 0→1 as Turbo ramps in; drives speed and visuals. */
  turboBlend = 0;

  coins = 0;
  readonly coinCounts = COINS.map(() => 0);
  lastCoin = 0;
  orbs = 0;
  smashed = 0;
  nearMisses = 0;
  score = 0;
  flow = 0;
  bestMultiplier = 1;
  dead = false;
  /** Presentation only, excluded from replay and scoring. */
  hit?: ObstacleType;
  cause: DeathCause | null = null;

  private flightTime = 0;
  private flightFrom = 0;
  private flightTarget = 0;
  private jumpBuffer = 0;
  private slideBuffer = 0;
  private flowHold = 0;
  private lastLane: Lane = 0;
  private laneChangedAt = -1e9;

  constructor(readonly seed: number) {
    this.track = new TrackGenerator(seed);
    this.track.update(CONFIG.track.ahead, -CONFIG.track.behind);
  }

  /** Flow multiplier ×1…×5, before Turbo. */
  get tier(): number {
    let tier = 0;
    for (let i = 0; i < S.flowTiers.length; i++) if (this.flow >= S.flowTiers[i]) tier = i;
    return tier + 1;
  }

  get multiplier(): number {
    return this.tier * (this.turbo > 0 ? TB.scoreMultiplier : 1);
  }

  get flying(): boolean {
    return inFlight(this.d);
  }

  get sliding(): boolean {
    return this.slide > 0;
  }

  get height(): number {
    if (this.flying) return P.height;
    if (this.turbo > 0) return P.turboHeight;
    return this.slide > 0 ? P.slideHeight : P.height;
  }

  input(action: Action): void {
    if (this.dead || this.falling) return;
    if (this.d >= PEAKS.start && (action === "left" || action === "right")) return;
    this.inputs.push([this.tick, action]);
    switch (action) {
      case "left":
      case "right": {
        const next = this.lane + (action === "left" ? -1 : 1);
        if (next < -1 || next > 1) {
          this.emit("edge");
          return;
        }
        this.lastLane = this.lane;
        this.lane = next as Lane;
        this.laneChangedAt = this.tick;
        this.emit("lane", action === "left" ? -1 : 1);
        return;
      }
      case "jump":
        this.jumpBuffer = P.inputBuffer;
        this.slideBuffer = 0;
        return;
      case "slide":
        this.slideBuffer = P.inputBuffer;
        this.jumpBuffer = 0;
        return;
      case "turbo":
        if (this.charge >= TB.max && this.turbo <= 0) {
          this.charge = 0;
          this.turbo = TB.duration;
          this.slide = 0;
          this.emit("turboStart");
        }
    }
  }

  step(): void {
    if (this.dead) return;
    this.prevD = this.d;
    this.prevX = this.x;
    this.prevY = this.y;

    this.stepTurbo();
    this.speed = speedAt(this.d) * (1 + (TB.speedMultiplier - 1) * this.turboBlend);
    this.d += this.speed * DT;
    if (this.d >= PEAKS.start) this.lane = 0;
    this.x += (this.lane * CONFIG.track.laneWidth - this.x) * (1 - Math.exp(-P.laneResponse * DT));
    if (this.flying) this.stepFlight();
    else {
      if (inFlight(this.prevD)) {
        this.grounded = true;
        this.y = this.vy = this.jumpBuffer = this.slideBuffer = 0;
      }
      this.stepVertical();
    }
    this.stepFlow();
    this.score += this.speed * DT * S.perMetre * this.multiplier;

    const level = levelAt(this.prevD);
    const finish = LEVELS[level].end;
    if (this.prevD < finish && this.d >= finish) {
      this.score += CHECKPOINT_BONUS;
      this.charge = Math.min(TB.max, this.charge + TB.perOrb);
      this.emit("checkpoint", level + 1);
    }
    this.collect();
    this.collide();
    this.track.update(this.d + CONFIG.track.ahead, this.d - CONFIG.track.behind);
    this.tick++;
  }

  private stepTurbo(): void {
    const target = this.turbo > 0 ? 1 : 0;
    const delta = DT / TB.blend;
    this.turboBlend += Math.max(-delta, Math.min(delta, target - this.turboBlend));
    if (this.turbo <= 0) return;
    const before = this.turbo;
    this.turbo = Math.max(0, this.turbo - DT);
    if (before > TB.warning && this.turbo <= TB.warning) this.emit("turboWarning");
    if (this.turbo === 0) this.emit("turboEnd");
  }

  // Cruise is y=0. A tap changes altitude and levels out automatically.
  // A second tap can reverse the manoeuvre from its current altitude.
  private stepFlight(): void {
    this.grounded = false;
    this.slide = 0;
    if (!inFlight(this.prevD)) {
      this.flightTime = this.flightFrom = this.flightTarget = 0;
      this.y = this.vy = this.jumpBuffer = this.slideBuffer = 0;
    }
    if (this.jumpBuffer || this.slideBuffer) {
      this.flightTime = 0;
      this.flightFrom = this.y;
      this.flightTarget = this.jumpBuffer ? 1.9 : -1.9;
      this.emit(this.jumpBuffer ? "jump" : "slide");
      this.jumpBuffer = this.slideBuffer = 0;
    }
    this.flightTime += DT;
    const t = this.flightTime;
    const eased = (u: number) => u * u * (3 - 2 * u);
    if (t < 0.22) this.y = this.flightFrom + (this.flightTarget - this.flightFrom) * eased(t / 0.22);
    else if (t < 0.84) this.y = this.flightTarget * (1 - eased(Math.max(0, t - 0.50) / 0.34));
    else this.y = 0;
    this.vy = (this.y - this.prevY) / DT;
  }

  private stepVertical(): void {
    this.jumpBuffer = Math.max(0, this.jumpBuffer - DT);
    this.slide = Math.max(0, this.slide - DT);

    if (this.falling) {
      this.vy -= GRAVITY * DT;
      this.y += this.vy * DT;
      const water = this.holeAt(this.d, true)?.kind === "river";
      if (this.y < (water ? -0.55 : -2.4)) this.die(water ? "water" : "gap");
      return;
    }

    if (this.grounded) {
      const track = CONFIG.track;
      const lip = this.track.ramps.find(end => this.prevD < end && this.d >= end - track.rampLength);
      if (lip !== undefined && Math.abs(this.x) < 1) {
        this.y = track.rampHeight * Math.min(1, 1 + (this.d - lip) / track.rampLength);
        if (this.d >= lip) {
          this.jumpBuffer = P.inputBuffer;
          this.charge = Math.min(TB.max, this.charge + TB.perOrb);
          this.emit("ramp");
        }
      } else {
        this.y = 0;
      }
      if (this.jumpBuffer > 0) {
        this.jumpBuffer = 0;
        this.slide = 0;
        this.grounded = false;
        this.vy = JUMP_VELOCITY;
        this.emit("jump");
      } else if (this.slideBuffer > 0) {
        this.slideBuffer = 0;
        this.slide = P.slideTime;
        this.emit("slide");
      }
    } else if (this.slideBuffer > 0 && this.vy > -P.fastFall) {
      // Slide in mid-air = dive; the buffered slide starts on landing.
      this.vy = -P.fastFall;
      this.slideBuffer = 1;
    }

    if (!this.grounded) {
      this.vy -= GRAVITY * DT;
      this.y += this.vy * DT;
      if (this.y <= 0) {
        this.y = 0;
        if (!this.overHole()) {
          this.grounded = true;
          this.vy = 0;
          this.emit("land");
        }
      }
    }
    if (this.y <= 0 && this.overHole()) {
      this.falling = true;
      this.grounded = false;
      this.vy = Math.min(this.vy, -1);
      this.emit("fall");
    }
  }

  private holeAt(d: number, loose = false): Segment | null {
    const pad = loose ? -3 : CONFIG.track.edgeGrace;
    for (const s of this.track.segments) {
      if (s.hole && d > s.hole.from + pad && d < s.hole.to - pad) return s;
    }
    return null;
  }

  private overHole(): boolean {
    const hole = this.holeAt(this.d)?.hole;
    if (!hole) return false;
    return !hole.bridges.some(
      (lane) => Math.abs(this.x - lane * CONFIG.track.laneWidth) < CONFIG.track.bridgeHalfWidth,
    );
  }

  private stepFlow(): void {
    if (this.flowHold > 0) this.flowHold -= DT;
    else this.flow = Math.max(0, this.flow - S.flowDrain * DT);
  }

  private addFlow(points: number): void {
    const before = this.tier;
    this.flow = Math.min(S.flowTiers[S.flowTiers.length - 1] + 20, this.flow + points);
    this.flowHold = S.flowHold;
    if (this.tier > before) this.emit("tierUp", this.tier);
    this.bestMultiplier = Math.max(this.bestMultiplier, this.multiplier);
  }

  private collect(): void {
    const R = CONFIG.pickup;
    for (const p of this.track.pickups) {
      if (p.taken || p.d < this.prevD - R.radiusD || p.d > this.d + R.radiusD) continue;
      const px = p.lane * CONFIG.track.laneWidth;
      if (Math.abs(px - this.x) > R.radiusX) continue;
      if (Math.abs(p.y - (this.y + this.height / 2)) > R.radiusY) continue;
      p.taken = true;
      if (p.type === "coin") {
        this.coins++;
        this.coinCounts[p.coinIndex]++;
        this.lastCoin = p.coinIndex;
        this.score += S.perCoin * this.multiplier;
        this.addFlow(S.flowPerCoin);
        this.emitAt("coin", px, p.y, p.d, p.coinIndex);
      } else {
        this.orbs++;
        const ready = this.charge >= TB.max;
        this.charge = Math.min(TB.max, this.charge + TB.perOrb);
        this.emitAt("energy", px, p.y, p.d);
        if (!ready && this.charge >= TB.max) this.emit("turboReady");
      }
    }
  }

  private collide(): void {
    if (this.falling) return;
    for (const o of this.track.obstacles) {
      if (o.broken || o.passed || o.stunned) continue;
      const spec = OBSTACLES[o.type];
      const reach = spec.halfDepth + P.halfDepth;
      // Swept along the track, so high speed cannot tunnel through.
      if (o.d - reach > this.d) continue;
      const enemy = o.type === "enemy";
      const d = enemy ? enemyDistance(o.d, this.d) : o.d;
      if (d - reach > this.d) continue;
      const prevD = enemy ? enemyDistance(o.d, this.prevD) : o.d;
      if (prevD + reach < this.prevD) {
        o.passed = true;
        if (spec.top > 2 && o.type !== "branch" && this.justLeft(o.lane, (2 * reach) / this.speed)) {
          this.nearMisses++;
          this.score += S.perNearMiss * this.multiplier;
          this.addFlow(S.flowPerNearMiss);
          this.emit("nearMiss");
        }
        continue;
      }
      const x = enemy ? enemyX(o.lane, o.id, this.tick + 1) : o.lane * CONFIG.track.laneWidth;
      if (Math.abs(x - this.x) >= spec.halfWidth + P.halfWidth) continue;
      if (this.flying && !enemy) {
        // The two gate types block opposite halves of the air corridor.
        if (o.type === "log" && this.y >= spec.top) continue;
        if (o.type === "branch" && this.y + this.height <= spec.bottom) continue;
      } else if (this.y >= spec.top || this.y + this.height <= spec.bottom) continue;

      if (spec.breakable && this.turbo > 0) {
        o.broken = true;
        this.smashed++;
        this.score += S.perBreak * this.multiplier;
        this.addFlow(S.flowPerBreak);
        this.emitAt("break", x, 0.8, d, o.type);
        continue;
      }
      if (enemy && !this.flying && !this.grounded && this.vy < 0 && this.prevY >= spec.top) {
        o.stunned = { tick: this.tick + 1, x, d };
        this.y = spec.top;
        this.vy = JUMP_VELOCITY * 0.6;
        this.slide = this.slideBuffer = 0;
        this.emitAt("stun", x, spec.top, d, "enemy");
        continue;
      }
      this.hit = o.type;
      this.die("obstacle", o.type);
      return;
    }
  }

  /** Did the player leave `lane` within the near-miss window, measured to the obstacle's front edge? */
  private justLeft(lane: Lane, passing: number): boolean {
    const since = (this.tick - this.laneChangedAt) * DT - passing;
    return this.lastLane === lane && this.lane !== lane && since < S.nearMissWindow;
  }

  private die(cause: DeathCause, detail?: string): void {
    this.dead = true;
    this.cause = cause;
    this.emit("death", detail ?? cause);
  }

  private emit(type: GameEventType, detail?: string | number): void {
    this.emitAt(type, this.x, this.y, this.d, detail);
  }

  private emitAt(type: GameEventType, x: number, y: number, d: number, detail?: string | number): void {
    this.events.push({ type, x, y, d, detail });
  }
}
