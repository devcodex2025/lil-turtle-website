export type QualityName = "low" | "medium" | "high" | "ultra";

export interface Quality {
  /** Ceiling for devicePixelRatio. */
  maxDpr: number;
  shadows: boolean;
  shadowSize: number;
  /** Share of grass and small plants that is drawn. */
  foliage: number;
  /** Segments drawn ahead of the player. */
  segments: number;
  /** Metres beyond which segments switch to simple meshes. */
  lodDistance: number;
  particles: number;
  outline: boolean;
  lightShafts: boolean;
  antialias: boolean;
}

export const QUALITY: Record<QualityName, Quality> = {
  low: { maxDpr: 1, shadows: false, shadowSize: 0, foliage: 0.22, segments: 3, lodDistance: 0, particles: 40, outline: false, lightShafts: false, antialias: false },
  medium: { maxDpr: 1.5, shadows: true, shadowSize: 1024, foliage: 0.5, segments: 4, lodDistance: 32, particles: 70, outline: true, lightShafts: true, antialias: true },
  high: { maxDpr: 2, shadows: true, shadowSize: 2048, foliage: 0.8, segments: 4, lodDistance: 52, particles: 110, outline: true, lightShafts: true, antialias: true },
  ultra: { maxDpr: 2, shadows: true, shadowSize: 4096, foliage: 1, segments: 5, lodDistance: 90, particles: 160, outline: true, lightShafts: true, antialias: true },
};

/** A cautious first guess; the player can override it and adaptive resolution corrects it. */
export function guessQuality(): QualityName {
  if (typeof window === "undefined") return "medium";
  const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  const cores = navigator.hardwareConcurrency ?? 4;
  const memory = (navigator as { deviceMemory?: number }).deviceMemory ?? 4;
  if (coarse) return cores >= 8 && memory >= 6 ? "medium" : "low";
  return cores >= 8 ? "high" : "medium";
}
