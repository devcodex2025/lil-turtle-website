import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { FLIGHT, LEVELS, SKYLINE } from "../core/levels";
import { Engine } from "../engine";
import { useGame } from "../state/store";
import { Hud } from "./Hud";
import { LevelComplete, PracticeResult } from "./LevelComplete";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  useGame.setState({phase:"menu",car:"blaze"});
  localStorage.clear();
});

it("counts down the last 100 metres, names the completed course and waits for Continue", () => {
  vi.stubGlobal("requestAnimationFrame", () => 1);
  vi.stubGlobal("cancelAnimationFrame", vi.fn());
  const engine = new Engine({seed:42});
  engine.start();
  LEVELS.forEach(({name,end},i) => {
    for (const metres of [100, 1]) {
      engine.sim.d = end - metres + 0.15;
      const view = render(<Hud engine={engine} />);
      expect(screen.getByTestId("level")).toHaveTextContent(`Finish · ${metres} m`);
      view.unmount();
    }
    engine.sim.d = end - 0.01;
    engine.sim.track.update(end+170,end-14);
    // Resume eases in, so its first frame may not advance the fixed simulation clock.
    const tick = engine.sim.tick;
    for (let frame=0; frame<3 && engine.sim.tick===tick; frame++) engine.frame(0.1);
    expect(engine.sim.tick).toBe(tick+1);
    expect(useGame.getState().phase,name).toBe("cleared");
    const result = render(<LevelComplete engine={engine} />);
    expect(screen.getByText(name)).toBeVisible();
    expect(screen.getByText(/2,000 m · Finish bonus/)).toBeVisible();
    if (end === SKYLINE.end) {
      const tick = engine.sim.tick;
      fireEvent.click(screen.getByTestId("car-volt"));
      expect(screen.getByTestId("car-volt")).toHaveAttribute("aria-pressed","true");
      expect(useGame.getState().car).toBe("volt");
      expect(engine.sim.tick).toBe(tick);
    } else expect(screen.queryByRole("group",{name:"Choose your car"})).toBeNull();
    const next = screen.getByTestId("next-level");
    expect(next).toHaveTextContent(i === LEVELS.length-1 ? "Go endless" : "Start level "+(i+2));
    fireEvent.click(next);
    expect(useGame.getState().phase).toBe("running");
    result.unmount();
  });
  render(<Hud engine={engine} />);
  expect(screen.getByTestId("level")).toHaveTextContent("Endless");
  expect(screen.queryByRole("progressbar")).toBeNull();
});

it("only celebrates a practice finish when the course is complete", () => {
  const engine = new Engine({seed:42});
  engine.start(FLIGHT);
  const view = render(<PracticeResult engine={engine} />);
  expect(screen.getByRole("heading")).toHaveTextContent("Practice over");
  engine.sim.d = FLIGHT.end;
  view.rerender(<PracticeResult engine={engine} />);
  expect(screen.getByRole("heading")).toHaveTextContent("Sky Islands complete!");
});
