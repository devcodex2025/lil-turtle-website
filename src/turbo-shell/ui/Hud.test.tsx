import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { COINS } from "../core/coins";
import { Engine } from "../engine";
import { Hud } from "./Hud";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("keeps six live balances and their total through pickups, pause and restart", () => {
  let refresh: FrameRequestCallback;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    refresh = callback;
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", vi.fn());

  const engine = new Engine({seed:42});
  engine.start();
  render(<Hud engine={engine} />);
  const list = within(screen.getByRole("list", {name:"Coins by type"}));
  const items = list.getAllByRole("listitem");
  expect(items).toHaveLength(6);
  function check(counts: number[]) {
    act(() => refresh(0));
    expect(screen.getByTestId("coins").textContent).toBe(String(counts.reduce((a,b) => a+b,0)));
    COINS.forEach((coin, i) => {
      expect(within(items[i]).getByRole("img", {name:coin.name})).toBeVisible();
      expect(items[i].textContent).toBe(String(counts[i]));
    });
  }
  check([0,0,0,0,0,0]);
  const sim = engine.sim;
  function collect(...indices: number[]) {
    for (const coinIndex of indices) {
      sim.track.pickups.unshift({id:-1, lane:0, d:sim.d+0.2, y:0.7, taken:false, type:"coin", coinIndex});
    }
    sim.step();
  }
  collect(1,2,1);
  check([0,2,1,0,0,0]);
  collect(0,3,3,3,4,5);
  check([1,2,1,3,1,1]);
  engine.pause();
  check([1,2,1,3,1,1]);
  engine.resume();
  collect(5);
  check([1,2,1,3,1,2]);
  engine.start();
  check([0,0,0,0,0,0]);
  engine.toMenu();
});
