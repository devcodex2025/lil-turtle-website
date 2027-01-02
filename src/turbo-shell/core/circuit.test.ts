import { expect, it } from "vitest";
import { CIRCUIT, inFlight, SKYLINE } from "./levels";
import { TrackGenerator } from "./generator";
import { CARS } from "./cars";
import { defaultSave, load, sanitize } from "../state/storage";
import { useGame } from "../state/store";

it("lands at Apex Park and keeps a continuous road until the finish",()=>{
  expect(inFlight(SKYLINE.end-.01)).toBe(true);
  expect(inFlight(CIRCUIT.start)).toBe(false);
  expect(inFlight(CIRCUIT.end-.01)).toBe(false);
  for(let seed=1;seed<=50;seed++) {
    const track=new TrackGenerator(seed);
    track.update(CIRCUIT.end-21,CIRCUIT.start);
    expect(track.route.slice(0,2).map(row=>row.action)).toEqual(["free","jump"]);
    expect(track.obstacles.some(o=>o.d<CIRCUIT.end && o.type==="branch")).toBe(false);
    expect(track.segments.some(segment=>segment.hole)).toBe(false);
    expect(track.ramps).toHaveLength(0);
  }
});

it("keeps the car independent of the selected rider and accepts legacy saves",()=>{
  expect(sanitize({car:"invalid"}).car).toBe("blaze");
  expect(sanitize({character:"rocket"}).car).toBe("blaze");
  useGame.setState({...defaultSave(),character:"rocket"});
  for(const {id} of CARS) {
    useGame.getState().setCar(id);
    expect(load()).toMatchObject({car:id,character:"rocket"});
  }
  localStorage.clear();
  useGame.setState(defaultSave());
});
