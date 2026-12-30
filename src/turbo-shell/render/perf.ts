/** Frame-time statistics plus the controller behind "Adaptive resolution". */
export class PerfMonitor {
  private readonly times = new Float32Array(180);
  private count = 0;
  private cursor = 0;
  private cooldown = 2;
  /** Multiplier applied on top of the player's resolution setting. */
  scale = 1;
  /** Smoothed main-thread time spent on simulation and scene updates, in ms (excludes draw submission). */
  cpu = 0;

  sample(dt: number): void {
    this.times[this.cursor] = dt * 1000;
    this.cursor = (this.cursor + 1) % this.times.length;
    this.count = Math.min(this.count + 1, this.times.length);
  }

  measure<T>(work: () => T): T {
    const start = performance.now();
    const result = work();
    this.cpu += (performance.now() - start - this.cpu) * 0.1;
    return result;
  }

  stats(): { fps: number; p50: number; p95: number } {
    if (this.count === 0) return { fps: 0, p50: 0, p95: 0 };
    const sorted = Array.from(this.times.slice(0, this.count)).sort((a, b) => a - b);
    const mean = sorted.reduce((a, b) => a + b, 0) / sorted.length;
    return { fps: 1000 / mean, p50: sorted[Math.floor(sorted.length * 0.5)], p95: sorted[Math.floor(sorted.length * 0.95)] };
  }

  /** Returns true when `scale` changed. Drops fast, recovers slowly, never oscillates every second. */
  adapt(dt: number): boolean {
    this.cooldown -= dt;
    if (this.cooldown > 0 || this.count < 60) return false;
    const { p50 } = this.stats();
    const before = this.scale;
    if (p50 > 21) this.scale = Math.max(0.5, this.scale - 0.12);
    else if (p50 < 12.5) this.scale = Math.min(1, this.scale + 0.05);
    this.cooldown = this.scale < before ? 1.5 : 5;
    if (this.scale === before) return false;
    this.count = this.cursor = 0;
    return true;
  }
}
