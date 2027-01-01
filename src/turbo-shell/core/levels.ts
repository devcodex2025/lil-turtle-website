// Distances give each leg just under five minutes at its normal pace, including restart easing.
export const LEVELS = [
  { name: "Palm Bay", location: "jungle", ride: "run", start: 0, end: 3540, pace: 0, pressure: 0, sky: "#78d7ef", sun: "#fff1d2" },
  { name: "Coral City", location: "city", ride: "skate", start: 3540, end: 7800, pace: 0.6, pressure: 0.05, sky: "#ffac81", sun: "#ffd494" },
  { name: "Frost Peak", location: "alpine", ride: "snowboard", start: 7800, end: 12760, pace: 1.1, pressure: 0.11, sky: "#9abcdc", sun: "#dafff8" },
  { name: "Sunset Bay", location: "ocean", ride: "surf", start: 12760, end: 18360, pace: 1.6, pressure: 0.17, sky: "#f87197", sun: "#ff996d" },
  { name: "Crown Ruins", location: "temple", ride: "run", start: 18360, end: 24560, pace: 2.1, pressure: 0.23, sky: "#8874ec", sun: "#c7cafa" },
  { name: "Sky Islands", location: "sky", ride: "plane", start: 24560, end: 31280, pace: 2.6, pressure: 0.27, sky: "#62ccff", sun: "#ffefd9" },
  { name: "Classic Lagoon", location: "lagoon", ride: "skate", start: 31280, end: 38420, pace: 3.1, pressure: 0.30, sky: "#78d7ef", sun: "#fff1d2" },
] as const;

export const FLIGHT = LEVELS[5];
export const LAGOON = LEVELS[6];
export const FLIGHT_START = FLIGHT.start;
export function inFlight(distance: number) {
  return distance >= FLIGHT.start && distance < FLIGHT.end;
}

export function levelAt(distance: number) {
  const index = LEVELS.findIndex(l => distance < l.end);
  return index === -1 ? LEVELS.length - 1 : index;
}

export const FINISH_APPROACH = 100;
export const FINISH = LEVELS[LEVELS.length - 1].end;
/** One-based course number, or zero for Endless. */
export function stageNumber(distance: number) {
  return distance >= FINISH ? 0 : levelAt(distance) + 1;
}

export const CHECKPOINT_BONUS = 250;


export const RIDE_LABEL = { run:"Run", skate:"Rocket skate", snowboard:"Snowboard", surf:"Surfboard", plane:"Airplane" };
