import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { COIN_ATLAS, COINS } from "./coins";
import { Autopilot } from "./autopilot";
import { Simulation } from "./simulation";
import { summarize, toReplay, verifyReplay } from "./replay";
import { CONFIG } from "./config";

it("uses the original site logo in the Lil Turtle tile shared by the HUD and 3D coins", () => {
  const atlas = readFileSync("public" + COIN_ATLAS, "utf8");
  const doc = new DOMParser().parseFromString(atlas, "image/svg+xml");
  const logo = doc.querySelector("image");
  expect(COINS[0].symbol).toBe("LILTURTLE");
  expect(logo?.getAttribute("xlink:href")).toBe(
    "data:image/png;base64," + readFileSync("public/LilTurtleLogo.png", "base64")
  );
});

it("collects all six designs, counts each once and keeps the leaderboard replay valid", () => {
  const sim = new Simulation(42);
  const pilot = new Autopilot();
  const counts = COINS.map(() => 0);
  while (!sim.dead && sim.tick < 6000) {
    if (sim.d < 460) pilot.update(sim);
    sim.step();
    for (const e of sim.events) {
      if (e.type === "coin") counts[Number(e.detail)]++;
    }
    sim.events.length = 0;
  }
  expect(counts).toHaveLength(6);
  expect(counts.every(count => count > 0)).toBe(true);
  expect(sim.coinCounts).toEqual(counts);
  expect(counts.reduce((a, b) => a + b)).toBe(sim.coins);
  expect(verifyReplay(toReplay(sim))).toEqual({ ok: true, summary: summarize(sim) });
  expect(new Simulation(42).coinCounts).toEqual([0, 0, 0, 0, 0, 0]);
});

it("awards identical points and flow for each design and keeps energy separate", () => {
  const base = new Simulation(42);
  base.step();
  COINS.forEach((_, coinIndex) => {
    const sim = new Simulation(42);
    sim.track.pickups.push({ id: -1, lane: 0, d: 0.2, y: 0.7, taken: false, type: "coin", coinIndex },
      { id: -2, lane: 0, d: 0.2, y: 0.7, taken: false, type: "energy" });
    sim.step();
    expect(sim.score - base.score).toBeCloseTo(CONFIG.score.perCoin);
    expect(sim.flow - base.flow).toBeCloseTo(CONFIG.score.flowPerCoin);
    expect(sim.lastCoin).toBe(coinIndex);
    expect(sim.orbs).toBe(1);
    expect(sim.coins).toBe(1);
    sim.step();
    expect(sim.coinCounts[coinIndex]).toBe(1);
  });
});
