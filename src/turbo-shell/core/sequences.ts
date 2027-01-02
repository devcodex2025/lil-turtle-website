import type { LEVELS } from "./levels";

export type Beat = "rest" | "turn" | "jump" | "slide" | "rival";

type Location = typeof LEVELS[number]["location"];
export const SEQUENCES = {
  jungle: ["turn","jump","slide","turn"],
  city: ["turn","turn","slide","turn"],
  alpine: ["jump","turn","jump","rival"],
  ocean: ["turn","rival","turn","jump"],
  temple: ["slide","jump","slide","rival"],
  peaks: ["jump","rest","rival","jump"],
  reef: ["slide","jump","turn","slide"],
  circuit: ["turn","jump","turn","rival"],
  skyline: ["slide","turn","jump","slide"],
  sky: ["jump","slide","turn","slide"],
  lagoon: ["rival","turn","jump","turn"],
  noel: ["slide","turn","rival","jump"],
} as const satisfies Record<Location, readonly Beat[]>;

// Each phrase opens and closes on the current lane. Its first two beats
// introduce the motif, then it returns in full and with a longer ending.
export const CUES = [160,960,1740] as const;
export function sequence(location:Location, section:number): Beat[] {
  const motif = SEQUENCES[location];
  const beats:Beat[] = motif.slice(0,section===0?2:4);
  if (section===2) beats.push(location==="peaks" ? "rest" : "turn",motif[0]);
  return ["rest",...beats,"rest"];
}
