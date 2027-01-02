import {expect,it} from "vitest";
import {TrackGenerator} from "./generator";
import {FINISH,LEVELS} from "./levels";
import {CUES,sequence,SEQUENCES} from "./sequences";

it("reaches every distinct motif with a clear entry and exit on each course",()=>{
  expect(new Set(Object.values(SEQUENCES).map(m=>m.join())).size).toBe(LEVELS.length);
  for(let seed=1;seed<=25;seed++) {
    const track=new TrackGenerator(seed);
    track.update(FINISH,0);
    for(const {start,location} of LEVELS) {
      CUES.forEach((offset,section)=>{
        const first=track.route.findIndex(r=>r.d>=start+offset);
        const beats=sequence(location,section);
        const actual=track.route.slice(first,first+beats.length).map((row,j)=>{
          if(row.enemy) return "rival";
          if(row.action!=="free") return row.action;
          return row.lane!==track.route[first+j-1].lane ? "turn" : "rest";
        });
        expect(actual,location+" seed "+seed).toEqual(beats);
        expect(track.route[first+beats.length-1].d).toBeLessThan(start+2000);
      });
    }
  }
});
