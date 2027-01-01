import { afterEach, expect, it } from "vitest";
import { Engine } from "./engine";
import { LEVELS, FINISH, FLIGHT, LAGOON } from "./core/levels";
import { useGame } from "./state/store";
import { TrackGenerator } from "./core/generator";
import { summarize, toReplay, verifyReplay } from "./core/replay";

afterEach(()=>useGame.setState({phase:"menu",panel:null}));

it("stops once at all seven checkpoints and resumes with the same replay",()=>{
  const engine = new Engine({seed:42,autopilot:true});
  engine.start();
  for (const stage of LEVELS) {
    for(let i=0;i<1200 && useGame.getState().phase==="running" && !engine.sim.dead;i++) engine.frame(0.1);
    expect(useGame.getState().phase).toBe("cleared");
    expect(Math.floor(engine.distance)).toBe(stage.end);
    const before = toReplay(engine.sim), score=engine.sim.score;
    engine.input("left");
    engine.pause();
    engine.frame(0.1);
    expect(toReplay(engine.sim)).toEqual(before);
    expect(engine.sim.score).toBe(score);
    engine.resume();
    expect(useGame.getState().phase).toBe("running");
  }
  engine.autopilot=null;
  for(let i=0;i<500 && !engine.sim.dead;i++) engine.frame(0.1);
  expect(verifyReplay(toReplay(engine.sim))).toEqual({ok:true,summary:summarize(engine.sim)});
});

it("leaves approaches and exits clear even around bridges and ramps",()=>{
  for(let seed=1;seed<=20;seed++) {
    const generator=new TrackGenerator(seed);
    generator.update(FINISH+200,0);
    for (const {end} of LEVELS) {
      expect(generator.route.some(step=>step.from<end+20 && step.to>end-7)).toBe(false);
    }
  }
});


it("keeps flight practice separate from personal records and the next race",()=>{
  const engine = new Engine({seed:42,autopilot:true});
  const {records, runs} = useGame.getState();
  engine.start(FLIGHT);
  expect(engine.distance).toBe(FLIGHT.start);
  for (let i=0;i<1000 && useGame.getState().phase==="running";i++) engine.frame(0.1);
  expect(Math.floor(engine.distance)).toBe(FLIGHT.end);
  expect(useGame.getState().phase).toBe("cleared");
  engine.autopilot = null;
  engine.start(FLIGHT);
  for (let i=0;i<100;i++) engine.frame(0.1);
  expect(useGame.getState().phase).toBe("over");
  expect(useGame.getState().lastRun).toBeNull();
  expect(useGame.getState().records).toEqual(records);
  expect(useGame.getState().runs).toBe(runs);
  engine.toMenu();
  engine.start();
  expect(engine.distance).toBe(0);
  expect(engine.practice).toBeNull();
});


it("starts lagoon practice at the original launch pad and stops at the seventh finish",()=>{
  const engine = new Engine({seed:42,autopilot:true});
  const {records,runs} = useGame.getState();
  engine.start(LAGOON);
  expect(engine.distance).toBe(LAGOON.start);
  expect(engine.sim.flying).toBe(false);
  let ramps = 0;
  engine.subscribe(events=>{ramps += events.filter(e=>e.type==="ramp").length;});
  for (let i=0;i<1000 && useGame.getState().phase==="running";i++) engine.frame(0.1);
  expect(ramps).toBeGreaterThan(0);
  expect(Math.floor(engine.distance)).toBe(LAGOON.end);
  expect(useGame.getState().phase).toBe("cleared");
  expect(useGame.getState().records).toEqual(records);
  expect(useGame.getState().runs).toBe(runs);
  engine.toMenu();
});
