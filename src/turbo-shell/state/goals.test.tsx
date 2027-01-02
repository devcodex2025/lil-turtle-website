import { afterEach, expect, it } from "vitest";
import {cleanup,render,screen} from "@testing-library/react";
import { Engine } from "../engine";
import { FLIGHT, LEVELS } from "../core/levels";
import { verifyReplay, type Replay } from "../core/replay";
import route from "../../../docs/quality/route-v15.json";
import { COIN_GOAL, defaultSave, load, sanitize } from "./storage";
import { useGame } from "./store";
import { Goals } from "../ui/Goals";

afterEach(()=>{
  cleanup();
  useGame.setState({...defaultSave(),phase:"menu",lastRun:null});
  localStorage.clear();
});

it("persists goals separately without changing replay, rank or score",()=>{
  const replay=route as Replay;
  const result=verifyReplay(replay);
  if (!result.ok) throw Error(result.reason);
  const {summary}=result;
  const finish = useGame.getState().finishRun;
  finish(summary,"obstacle",replay);
  expect(load().goals).toEqual({coins:COIN_GOAL,courses:LEVELS.length});
  const run=useGame.getState().lastRun!;
  expect(run.score).toBe(summary.score);
  expect(run.rank).toBe(1);
  expect(run.replay).toEqual(replay);
  render(<Goals run={run}/>);
  expect(screen.getByText(/This run/)).toHaveTextContent("2527 coins · 10 levels cleared");
  expect(screen.getByText("10 / 10 · Done")).toBeVisible();
  cleanup();
  finish(summary,"obstacle",replay);
  expect(load().goals).toEqual({coins:COIN_GOAL,courses:LEVELS.length});
  expect(load().records[0].score).toBe(summary.score);
  useGame.getState().clearRecords();
  expect(load().goals.coins).toBe(COIN_GOAL);
});

it("adds partial coin progress across runs up to the goal",()=>{
  const finish=useGame.getState().finishRun;
  const summary={score:54000,coins:1300,distance:10300,smashed:0,bestMultiplier:3};
  finish(summary,"obstacle",route as Replay);
  expect(load().goals).toEqual({coins:1300,courses:5});
  finish(summary,"obstacle",route as Replay);
  expect(load().goals).toEqual({coins:COIN_GOAL,courses:5});
});

it("starts legacy saves at zero and ignores practice and demos",()=>{
  const saved=sanitize({records:[{score:10000,coins:300,distance:4000}]});
  expect(saved.records).toHaveLength(1);
  expect(saved.goals).toEqual({coins:0,courses:0});
  expect(sanitize({goals:{coins:-2,courses:Infinity}}).goals).toEqual(saved.goals);
  const e=new Engine({seed:42,autopilot:true});
  e.start(FLIGHT);
  while(useGame.getState().phase==="running" && e.sim.tick<15000) e.frame(.1);
  expect(useGame.getState().phase).toBe("cleared");
  expect(useGame.getState().goals).toEqual(saved.goals);
  useGame.getState().finishRun({score:500,coins:12,distance:2001,smashed:0,bestMultiplier:1},"gap");
  expect(load().goals).toEqual(saved.goals);
});
