import { Garage } from "./Garage";
import { impact } from "./guidance";
import { CoinCollection } from "./Coins";
import { CHECKPOINT_BONUS, FINISH, isFlightRide, LEVELS, RIDE_LABEL, levelAt } from "../core/levels";
import type { Engine } from "../engine";
import { Button, Dialog, Icon } from "./primitives";

function FinishBanner() {
  return (
    <div className="tsg-finish-banner">
      <div className="tsg-prize"><Icon name="trophy" /></div>
    </div>
  );
}

export function LevelComplete({ engine }: { engine: Engine }) {
  const { d, score, coins } = engine.sim;
  const endless = d >= FINISH;
  const cleared = endless ? LEVELS.length : levelAt(d);
  const completed = LEVELS[cleared-1], next = LEVELS[cleared];
  return (
    <Dialog title={endless ? `All ${LEVELS.length} cleared!` : "Level " + cleared + " complete!"}>
      <div className="tsg-clear" data-testid="level-complete">
        <FinishBanner />
        <p className="tsg-display text-2xl">{completed.name}</p>
        <p className="font-bold">{(completed.end - completed.start).toLocaleString("en-US")} m · Finish bonus +{CHECKPOINT_BONUS}</p>
        <div className="tsg-totals">
          <span>{Math.floor(score).toLocaleString("en-US")} pts</span>
          <span>{coins} coins</span>
          <span>{Math.floor(d).toLocaleString("en-US")} m total</span>
        </div>
        <CoinCollection counts={engine.sim.coinCounts} />
        <p className="font-bold">{endless ? "Endless mode unlocked" : `Up next · ${next.name} · ${RIDE_LABEL[next.ride]}`}</p>
        {next && isFlightRide(next.ride) && <p>↑ {next.ride === "sub" ? "Rise" : "Climb"} · ↓ Dive · ← → Steer<br />Swipe in the same directions on mobile.</p>}
        {next?.location === "peaks" && <p>Run right automatically. Jump at the gold edges to cross the ravines.</p>}
        {next?.ride === "car" && <><Garage /><p>Steer around walls and jump over tires.</p></>}
        {next?.location === "lagoon" && <p>Stay in the middle to launch off the first ramp.</p>}
        <Button data-autofocus data-testid="next-level" tone="go" onClick={()=>engine.resume()}>
          {endless ? "Go endless" : "Start level "+(cleared+1)}
          <span className="rotate-180"><Icon name="back" /></span>
        </Button>
        <button type="button" className="cursor-pointer py-1 text-sm font-bold underline" onClick={()=>engine.toMenu()}>Main menu</button>
      </div>
    </Dialog>
  );
}


export function PracticeResult({ engine }: { engine: Engine }) {
  const { d, coinCounts } = engine.sim;
  const course = engine.practice;
  if (!course) return null;
  const flight = isFlightRide(course.ride);
  return (
    <Dialog title={d >= course.end ? course.name + " complete!" : "Practice over"}>
      <div className="tsg-clear">
        {d >= course.end && <FinishBanner />}
        <p className="tsg-display text-2xl">{Math.floor(d-course.start)} / {course.end-course.start} m</p>
        <CoinCollection counts={coinCounts} />
        {engine.sim.dead && <p role="status">{impact(engine.sim)}</p>}
        <p>Practice runs don’t count towards records.</p>
        {course.ride === "car" && <Garage />}
        <Button tone="go" data-autofocus onClick={() => engine.start(course)}>{course.location === "peaks" ? "Run again" : course.ride === "car" ? "Race again" : course.ride === "sub" ? "Dive again" : flight ? "Fly again" : "Ride again"}</Button>
        <Button onClick={() => engine.toMenu()}>Main menu</Button>
      </div>
    </Dialog>
  );
}
