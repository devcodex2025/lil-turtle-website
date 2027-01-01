import type { Simulation } from "../core/simulation";
import type { GameEvent } from "../core/types";

/**
 * All sound is synthesised at run time: no samples, so nothing to license or
 * download. The context is only created from a user gesture (`unlock`), as
 * browsers require.
 */
const BPM = 116;
const STEP = 60 / BPM / 4;
const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

// Four bars in A-flat major pentatonic. -1 is a rest.
const CHORDS = [[56, 63, 68], [53, 60, 68], [49, 56, 65], [51, 58, 67]];
const MARIMBA = [
  [80, -1, 75, -1, 72, -1, 75, 80, -1, 75, -1, 72, 70, -1, 72, -1],
  [77, -1, 72, -1, 68, -1, 72, 77, -1, 80, -1, 77, 75, -1, 72, -1],
  [80, -1, 77, -1, 73, -1, 77, 80, -1, 85, -1, 80, 77, -1, 73, -1],
  [82, -1, 79, -1, 75, -1, 79, 82, -1, 84, -1, 82, 79, 77, 75, -1],
];
const BASS = [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0];

export class GameAudio {
  private context: AudioContext | null = null;
  private music!: GainNode;
  private sfx!: GainNode;
  private ambience!: GainNode;
  private lead!: BiquadFilterNode;
  private noise!: AudioBuffer;
  private turboHum: { gain: GainNode; osc: OscillatorNode } | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextNote = 0;
  private stepIndex = 0;
  private stepSound = 0;
  private coinRun = 0;
  private lastCoin = 0;
  private levels = { music: 0.5, sfx: 0.8 };
  private playing = false;
  private intensity = 0;

  get state(): AudioContextState | "locked" {
    return this.context?.state ?? "locked";
  }

  /** Call from a click, tap or key press. Safe to call repeatedly. */
  unlock(): void {
    try {
      if (!this.context) this.build();
      if (this.context!.state === "suspended") void this.context!.resume();
    } catch {
      this.context = null; // no Web Audio: the game is simply silent
    }
  }

  setLevels(music: number, sfx: number): void {
    this.levels = { music, sfx };
    if (!this.context) return;
    const t = this.context.currentTime;
    this.music.gain.setTargetAtTime(music * music * 0.5, t, 0.05);
    this.sfx.gain.setTargetAtTime(sfx * sfx * 0.9, t, 0.05);
    this.ambience.gain.setTargetAtTime(sfx * sfx * 0.35, t, 0.05);
  }

  /** `playing` false (paused, hidden tab) silences everything without losing the beat. */
  setScene(playing: boolean, inRun: boolean): void {
    this.playing = playing;
    this.intensity = inRun ? 1 : 0;
    if (!this.context) return;
    if (playing) void this.context.resume();
    else void this.context.suspend();
  }

  private build(): void {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = (this.context = new Context());
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.connect(ctx.destination);
    const bus = () => {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(limiter);
      return g;
    };
    this.music = bus();
    this.sfx = bus();
    this.ambience = bus();
    this.lead = ctx.createBiquadFilter();
    this.lead.type = "lowpass";
    this.lead.frequency.value = 1500;
    this.lead.connect(this.music);
    const echo = ctx.createDelay(1), feedback = ctx.createGain();
    echo.delayTime.value = STEP * 3;
    feedback.gain.value = 0.28;
    this.lead.connect(echo).connect(feedback).connect(echo);
    feedback.connect(this.music);

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    // Ambience: a stream (band-passed noise) under slow wind.
    for (const [type, frequency, q, level, wobble] of [["bandpass", 900, 0.6, 0.16, 0.13], ["lowpass", 260, 0.3, 0.5, 0.07]] as const) {
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
      source.buffer = this.noise;
      source.loop = true;
      filter.type = type;
      filter.frequency.value = frequency;
      filter.Q.value = q;
      gain.gain.value = level;
      lfo.frequency.value = wobble;
      depth.gain.value = level * 0.4;
      lfo.connect(depth).connect(gain.gain);
      source.connect(filter).connect(gain).connect(this.ambience);
      source.start();
      lfo.start();
    }
    this.nextNote = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 60);
    this.setLevels(this.levels.music, this.levels.sfx);
  }

  private tone(out: AudioNode, type: OscillatorType, from: number, to: number, at: number, length: number, level: number, attack = 0.004): void {
    const ctx = this.context!, osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + length);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0008, at + length);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }

  private hiss(out: AudioNode, type: BiquadFilterType, from: number, to: number, at: number, length: number, level: number, q = 1): void {
    const ctx = this.context!, source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = this.noise;
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(30, to), at + length);
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.0008, at + length);
    source.connect(filter).connect(gain).connect(out);
    source.start(at, Math.random());
    source.stop(at + length + 0.02);
  }

  private schedule(): void {
    const ctx = this.context;
    if (!ctx || !this.playing || ctx.state !== "running") return;
    if (this.nextNote < ctx.currentTime - 0.3) this.nextNote = ctx.currentTime + 0.05;
    while (this.nextNote < ctx.currentTime + 0.18) {
      const at = this.nextNote, i = this.stepIndex % 16, bar = Math.floor(this.stepIndex / 16) % 4, section = Math.floor(this.stepIndex / 64) % 4;
      const note = MARIMBA[bar][i];
      if (note > 0 && (this.intensity || i % 4 === 0)) {
        this.tone(this.lead, "sine", midi(note), midi(note), at, 0.32, 0.26);
        this.tone(this.lead, "triangle", midi(note + 24), midi(note + 24), at, 0.07, 0.07);
      }
      if (section === 3 && this.intensity && i % 8 === 0) this.tone(this.lead, "triangle", midi(MARIMBA[bar][0] + 12), midi(MARIMBA[bar][0] + 12), at, 0.7, 0.07, 0.05);
      if (i === 0) for (const n of CHORDS[bar]) this.tone(this.lead, "triangle", midi(n), midi(n), at, STEP * 15, 0.055, 0.12);
      if (this.intensity) {
        if (BASS[i]) this.tone(this.music, "triangle", midi(CHORDS[bar][0] - 12), midi(CHORDS[bar][0] - 12), at, 0.24, 0.36);
        if (i % 8 === 0) this.tone(this.music, "sine", 130, 42, at, 0.2, 0.6);
        if (i % 8 === 4) this.hiss(this.music, "bandpass", 1900, 1300, at, 0.1, 0.18);
        this.hiss(this.music, "highpass", 7000, 8000, at, 0.035, i % 4 === 2 ? 0.1 : 0.04);
      }
      // Birds, now and then.
      if (Math.random() < 0.016) {
        const base = 1900 + Math.random() * 1600, chirps = 2 + Math.floor(Math.random() * 3);
        for (let c = 0; c < chirps; c++) this.tone(this.ambience, "sine", base * 1.25, base * 0.85, at + c * 0.13, 0.1, 0.12, 0.02);
      }
      this.stepIndex++;
      this.nextNote += STEP;
    }
  }

  /** Once per frame: footsteps and the Turbo hum follow the simulation. */
  frame(sim: Simulation, running: boolean, dt: number): void {
    const ctx = this.context;
    if (!ctx || ctx.state !== "running") return;
    const t = ctx.currentTime, spinning = running && !sim.dead && sim.turbo > 0;
    if (running && !sim.dead && sim.grounded && !sim.sliding && !spinning) {
      this.stepSound -= dt;
      if (this.stepSound <= 0) {
        this.stepSound = Math.max(0.13, 0.3 - sim.speed * 0.0065);
        this.hiss(this.sfx, "lowpass", 520 + Math.random() * 180, 140, t, 0.07, 0.2);
      }
    }
    if (spinning && !this.turboHum) {
      const osc = ctx.createOscillator(), gain = ctx.createGain(), filter = ctx.createBiquadFilter(), chop = ctx.createOscillator(), depth = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.value = 92;
      filter.type = "lowpass";
      filter.frequency.value = 700;
      chop.frequency.value = 17;
      depth.gain.value = 0.05;
      gain.gain.value = 0.0001;
      gain.gain.setTargetAtTime(0.09, t, 0.1);
      chop.connect(depth).connect(gain.gain);
      osc.connect(filter).connect(gain).connect(this.sfx);
      osc.start();
      chop.start();
      this.turboHum = { gain, osc };
      this.lead.frequency.setTargetAtTime(5200, t, 0.2);
    } else if (spinning && this.turboHum) {
      this.turboHum.osc.frequency.setTargetAtTime(92 + sim.turboBlend * 48, t, 0.2);
    } else if (!spinning && this.turboHum) {
      const { gain, osc } = this.turboHum;
      this.turboHum = null;
      gain.gain.cancelScheduledValues(t);
      gain.disconnect();
      osc.stop(t + 0.05);
      this.lead.frequency.setTargetAtTime(1500, t, 0.3);
    }
  }

  handle(events: readonly GameEvent[]): void {
    const ctx = this.context;
    if (!ctx || ctx.state !== "running") return;
    const t = ctx.currentTime, out = this.sfx;
    for (const e of events) {
      switch (e.type) {
        case "lane":
          this.hiss(out, "bandpass", 700, 1900, t, 0.11, 0.2, 1.4);
          break;
        case "jump":
          this.tone(out, "sine", 260, 620, t, 0.17, 0.3);
          break;
        case "land":
          this.tone(out, "sine", 150, 60, t, 0.11, 0.34);
          break;
        case "slide":
          this.hiss(out, "bandpass", 1500, 450, t, 0.36, 0.3, 0.8);
          break;
        case "coin": {
          // Coins collected in a row climb the scale.
          this.coinRun = t - this.lastCoin < 0.5 ? Math.min(this.coinRun + 1, 9) : 0;
          this.lastCoin = t;
          const n = 80 + [0, 2, 4, 7, 9, 12, 14, 16, 19, 21][this.coinRun];
          this.tone(out, "square", midi(n), midi(n), t, 0.05, 0.07);
          this.tone(out, "sine", midi(n + 12), midi(n + 12), t + 0.045, 0.2, 0.16);
          break;
        }
        case "energy":
          this.tone(out, "sawtooth", 320, 1280, t, 0.2, 0.07);
          this.tone(out, "sine", 640, 1920, t, 0.28, 0.2);
          break;
        case "turboReady":
          [72, 76, 79, 84].forEach((n, i) => this.tone(out, "triangle", midi(n), midi(n), t + i * 0.07, 0.25, 0.2));
          break;
        case "turboStart":
          this.hiss(out, "bandpass", 300, 5200, t, 0.5, 0.5, 0.7);
          this.tone(out, "sawtooth", 90, 520, t, 0.42, 0.18);
          break;
        case "turboWarning":
          [0, 0.2, 0.4].forEach((d) => this.tone(out, "square", 880, 880, t + d, 0.06, 0.07));
          break;
        case "turboEnd":
          this.tone(out, "sawtooth", 420, 80, t, 0.35, 0.12);
          break;
        case "stun":
          this.tone(out, "triangle", 340, 68, t, 0.14, 0.46);
          this.hiss(out, "lowpass", 2200, 280, t, 0.07, 0.32);
          // A short metallic sparkle for each star above the enemy.
          [1260, 1840, 1530].forEach((hz, i) => {
            const at = t + 0.04 + i * 0.075;
            this.tone(out, "sine", hz, hz * 0.97, at, 0.24, 0.16);
            this.tone(out, "sine", hz * 2.43, hz * 2.4, at, 0.09, 0.035);
          });
          break;
        case "break":
          this.hiss(out, "lowpass", 3800, 200, t, 0.28, 0.7);
          this.tone(out, "square", 190, 55, t, 0.16, 0.22);
          break;
        case "nearMiss":
          this.hiss(out, "bandpass", 3200, 900, t, 0.22, 0.32, 2);
          break;
        case "tierUp":
          [76, 83].forEach((n, i) => this.tone(out, "triangle", midi(n), midi(n), t + i * 0.08, 0.2, 0.16));
          break;
        case "fall":
          this.tone(out, "sine", 700, 130, t, 0.6, 0.22);
          break;
        case "death":
          if (e.detail === "water") this.hiss(out, "lowpass", 2600, 220, t, 0.7, 0.8);
          else {
            this.hiss(out, "lowpass", 1700, 90, t, 0.35, 0.8);
            this.tone(out, "square", 230, 48, t, 0.32, 0.26);
          }
          [67, 63, 60].forEach((n, i) => this.tone(out, "triangle", midi(n), midi(n - 1), t + 0.35 + i * 0.16, 0.3, 0.18));
          break;
      }
    }
  }

  dispose(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    void this.context?.close();
    this.context = null;
  }
}
