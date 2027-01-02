import { afterEach, expect, it } from "vitest";
import { Autopilot } from "./core/autopilot";
import { Engine } from "./engine";
import { LEVELS, FINISH, FLIGHT, SKYLINE, REEF, CIRCUIT, PEAKS, NOEL, LAGOON, stageNumber } from "./core/levels";
import { sanitize } from "./state/storage";
import { useGame } from "./state/store";
import { TrackGenerator } from "./core/generator";
import { summarize, toReplay, verifyReplay } from "./core/replay";

afterEach(()=>useGame.setState({phase:"menu",panel:null}));

const maxLevelSeconds = 200;
const frameSeconds = 0.1;
const maxFrames = maxLevelSeconds / frameSeconds;

it("keeps original stage numbers alongside new 2 km results", () => {
  const record = { character:"mini-1", distance:3100, coins:3, score:5000 };
  const saved = sanitize({records:[record, {...record, distance:5600}, {...record, stage:1}, {...record, stage:stageNumber(record.distance)}]});
  expect(saved.records.map(r=>r.stage)).toEqual([6,0,1,2]);
  expect(sanitize(saved).records).toEqual(saved.records);
});

it("stops at each 2 km finish without Turbo, including after transition easing", () => {
  const engine = new Engine({seed:42});
  engine.start();
  engine.autopilot = new Autopilot({useTurbo:false});
  for (const level of LEVELS) {
    let frames = 0;
    while (frames < maxFrames && useGame.getState().phase === "running") {
      engine.frame(frameSeconds);
      frames++;
    }
    expect(useGame.getState().phase,level.name).toBe("cleared");
    expect(Math.floor(engine.distance)).toBe(level.end);
    expect(engine.sim.prevD).toBeLessThan(level.start + 2000);
    expect(engine.sim.d).toBeGreaterThanOrEqual(level.start + 2000);
    engine.resume();
  }
});

it("stops once at all checkpoints and resumes with the same replay",()=>{
  const engine = new Engine({seed:42,autopilot:true});
  engine.start();
  for (const stage of LEVELS) {
    for(let i=0;i<maxFrames && useGame.getState().phase==="running" && !engine.sim.dead;i++) engine.frame(frameSeconds);
    expect(useGame.getState().phase).toBe("cleared");
    expect(Math.floor(engine.distance)).toBe(stage.end);
    const before = toReplay(engine.sim), score=engine.sim.score;
    engine.input("left");
    engine.pause();
    engine.frame(frameSeconds);
    expect(toReplay(engine.sim)).toEqual(before);
    expect(engine.sim.score).toBe(score);
    engine.resume();
    expect(useGame.getState().phase).toBe("running");
  }
  engine.autopilot=null;
  for(let i=0;i<500 && !engine.sim.dead;i++) engine.frame(frameSeconds);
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


it.each([FLIGHT, SKYLINE, REEF, CIRCUIT, PEAKS])("keeps $name practice separate from personal records and the next race",(course)=>{
  const engine = new Engine({seed:42,autopilot:true});
  const {records, runs} = useGame.getState();
  engine.start(course);
  expect(engine.distance).toBe(course.start);
  for (let i=0;i<maxFrames && useGame.getState().phase==="running";i++) engine.frame(frameSeconds);
  expect(Math.floor(engine.distance)).toBe(course.end);
  expect(useGame.getState().phase).toBe("cleared");
  engine.autopilot = null;
  engine.start(course);
  for (let i=0;i<100;i++) engine.frame(frameSeconds);
  expect(useGame.getState().phase).toBe("over");
  expect(useGame.getState().lastRun).toBeNull();
  expect(useGame.getState().records).toEqual(records);
  expect(useGame.getState().runs).toBe(runs);
  engine.toMenu();
  engine.start();
  expect(engine.distance).toBe(0);
  expect(engine.practice).toBeNull();
});


it("lets players ride Noel Village directly without scoring a full race",()=>{
  const engine = new Engine({seed:42,autopilot:true});
  const {records,runs} = useGame.getState();
  engine.start(NOEL);
  expect(engine.distance).toBe(NOEL.start);
  for (let i=0;i<maxFrames && useGame.getState().phase==="running";i++) engine.frame(frameSeconds);
  expect(Math.floor(engine.distance)).toBe(NOEL.end);
  expect(useGame.getState().phase).toBe("cleared");
  expect(useGame.getState().records).toEqual(records);
  expect(useGame.getState().runs).toBe(runs);
  engine.toMenu();
});

it("starts lagoon practice at the original launch pad and stops at the seventh finish",()=>{
  const engine = new Engine({seed:42,autopilot:true});
  const {records,runs} = useGame.getState();
  engine.start(LAGOON);
  expect(engine.distance).toBe(LAGOON.start);
  expect(engine.sim.flying).toBe(false);
  let ramps = 0;
  engine.subscribe(events=>{ramps += events.filter(e=>e.type==="ramp").length;});
  for (let i=0;i<maxFrames && useGame.getState().phase==="running";i++) engine.frame(frameSeconds);
  expect(ramps).toBeGreaterThan(0);
  expect(Math.floor(engine.distance)).toBe(LAGOON.end);
  expect(useGame.getState().phase).toBe("cleared");
  expect(useGame.getState().records).toEqual(records);
  expect(useGame.getState().runs).toBe(runs);
  engine.toMenu();
});
