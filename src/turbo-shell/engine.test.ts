import { afterEach, expect, it } from "vitest";
import { Engine } from "./engine";
import { LEVELS, FINISH } from "./core/levels";
import { useGame } from "./state/store";
import { TrackGenerator } from "./core/generator";
import { summarize, toReplay, verifyReplay } from "./core/replay";

afterEach(()=>useGame.setState({phase:"menu",panel:null}));

it("stops once at all five checkpoints and resumes with the same replay",()=>{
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
