const COURSE_LENGTH = 2000;
function course(number: number) {
  return { start: (number - 1) * COURSE_LENGTH, end: number * COURSE_LENGTH };
}

export const LEVELS = [
  { name: "Palm Bay", location: "jungle", ride: "run", ...course(1), pace: 0, pressure: 0, sky: "#78d7ef", sun: "#fff1d2" },
  { name: "Coral City", location: "city", ride: "skate", ...course(2), pace: 0.6, pressure: 0.05, sky: "#ffac81", sun: "#ffd494" },
  { name: "Frost Peak", location: "alpine", ride: "snowboard", ...course(3), pace: 1.1, pressure: 0.11, sky: "#9abcdc", sun: "#dafff8" },
  { name: "Sunset Bay", location: "ocean", ride: "surf", ...course(4), pace: 1.6, pressure: 0.17, sky: "#f87197", sun: "#ff996d" },
  { name: "Crown Ruins", location: "temple", ride: "run", ...course(5), pace: 2.1, pressure: 0.23, sky: "#8874ec", sun: "#c7cafa" },
  { name: "Sky Islands", location: "sky", ride: "plane", ...course(6), pace: 2.6, pressure: 0.27, sky: "#62ccff", sun: "#ffefd9" },
  { name: "Classic Lagoon", location: "lagoon", ride: "skate", ...course(7), pace: 3.1, pressure: 0.30, sky: "#78d7ef", sun: "#fff1d2" },
  { name: "Noel Village", location: "noel", ride: "snowboard", ...course(8), pace: 3.4, pressure: 0.32, sky: "#8695ed", sun: "#ffe5b5" },
  { name: "Skyline", location: "skyline", ride: "cape", ...course(9), pace: 3.7, pressure: 0.35, sky: "#58bcf6", sun: "#fff0d2" },
  { name: "Apex Park", location: "circuit", ride: "car", ...course(10), pace: 4.1, pressure: 0.38, sky: "#56bfff", sun: "#fff3d8" },
  { name: "Azure Reef", location: "reef", ride: "sub", ...course(11), pace: 4.3, pressure: 0.4, sky: "#0865ad", sun: "#91edff" },
  { name: "Cloud Peaks", location: "peaks", ride: "run", ...course(12), pace: 4.55, pressure: 0.43, sky: "#82dfdf", sun: "#ffe8b0" },
] as const;

export const PEAKS = LEVELS[11];
export const REEF = LEVELS[10];
export const CIRCUIT = LEVELS[9];
export const SKYLINE = LEVELS[8];
export function isFlightRide(ride: typeof LEVELS[number]["ride"]) {
  return ride === "plane" || ride === "cape" || ride === "sub";
}

export const NOEL = LEVELS[7];

export const FLIGHT = LEVELS[5];
export const LAGOON = LEVELS[6];
export const FLIGHT_START = FLIGHT.start;
export function inFlight(distance: number) {
  return isFlightRide(LEVELS[levelAt(distance)].ride);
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


export const RIDE_LABEL = { run:"Run", skate:"Rocket skate", snowboard:"Snowboard", surf:"Surfboard", plane:"Airplane", cape:"Sky Wizard", car:"Race car", sub:"Submarine" };
