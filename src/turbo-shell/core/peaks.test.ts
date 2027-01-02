import { expect, it } from "vitest";
import { Simulation } from "./simulation";
import { PEAKS } from "./levels";
import { CONFIG } from "./config";

it("opens Cloud Peaks with two manual jumps and marks ravines with coin arcs",()=>{
  for(let seed=1;seed<=50;seed++){
    const {track}=new Simulation(seed);
    track.update(PEAKS.end,PEAKS.start);
    const holes=track.segments.flatMap(s=>s.hole && s.hole.to<PEAKS.end ? [s.hole] : []);
    expect(holes.length).toBeGreaterThan(10);
    expect(holes.slice(0,2).map(h=>(h.from+h.to)/2-PEAKS.start)).toEqual([60,100]);
    expect(track.ramps).toHaveLength(0);
    expect(track.route.every(r=>r.lane===0 && r.action!=="slide")).toBe(true);
    expect(track.obstacles.every(o=>o.lane===0 && (o.type==="log" || o.type==="enemy"))).toBe(true);
    expect(track.pickups.every(p=>p.lane===0)).toBe(true);
    const guards=track.obstacles.filter(o=>o.type==="enemy" && o.d<PEAKS.end);
    expect(guards.length,"seed "+seed).toBeGreaterThanOrEqual(8);
    for(let i=1;i<track.route.length;i++){
      const prev=track.route[i-1], row=track.route[i];
      if(prev.to-prev.from>2) expect(row.enemy).toBeFalsy();
    }
    for(const hole of holes) {
      expect(hole.to-hole.from).toBeCloseTo(CONFIG.track.mountainGap);
      expect(hole.bridges).toHaveLength(0);
      expect(track.pickups.some(p=>p.type==="coin" && p.d>hole.from && p.d<hole.to && p.y>2)).toBe(true);
    }
  }
});

it("centres all approach lanes and requires a timed jump",()=>{
  for(const lane of [-1,0,1] as const) for(const jump of [false,true]) {
    const sim=new Simulation(42);
    sim.d=sim.prevD=PEAKS.start+48;
    sim.lane=lane;
    sim.x=lane*CONFIG.track.laneWidth;
    sim.track.update(sim.d+150,sim.d);
    while(!sim.dead && sim.d<PEAKS.start+78) {
      if(jump && sim.d>=PEAKS.start+53 && sim.d<PEAKS.start+54 && sim.grounded) sim.input("jump");
      sim.step();
    }
    sim.input("left");
    sim.input("right");
    expect(sim.lane).toBe(0);
    expect(sim.x).toBeCloseTo(0);
    if(jump) {
      expect(sim.dead).toBe(false);
      expect(sim.grounded).toBe(true);
    } else expect(sim.cause).toBe("gap");
  }
});
