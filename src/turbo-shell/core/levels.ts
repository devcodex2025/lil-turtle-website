export const LEVELS = [
  { name: "Palm Bay", ride: "run", start: 0, end: 150, pace: 0, pressure: 0, sky: "#78d7ef", sun: "#fff1d2" },
  { name: "Coral Run", ride: "skate", start: 150, end: 350, pace: 0.6, pressure: 0.05, sky: "#ffac81", sun: "#ffd494" },
  { name: "Jade Falls", ride: "snowboard", start: 350, end: 650, pace: 1.1, pressure: 0.11, sky: "#50e8bf", sun: "#dafff8" },
  { name: "Sunset Pass", ride: "surf", start: 650, end: 1000, pace: 1.6, pressure: 0.17, sky: "#f87197", sun: "#ff996d" },
  { name: "Crown Rush", ride: "run", start: 1000, end: 1500, pace: 2.1, pressure: 0.23, sky: "#8874ec", sun: "#c7cafa" },
] as const;

export function levelAt(distance: number) {
  const index = LEVELS.findIndex(l => distance < l.end);
  return index === -1 ? LEVELS.length - 1 : index;
}

export const FINISH = LEVELS[LEVELS.length - 1].end;
export const CHECKPOINT_BONUS = 250;
