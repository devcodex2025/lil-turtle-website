import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {verifyReplay} from "../src/turbo-shell/core/replay";

const runs=["keyboard","touch"].map(profile=>JSON.parse(readFileSync("tmp/route-"+profile+".json","utf8")));
assert.deepEqual(runs[0].replay,runs[1].replay);
for(const {replay,score,distance} of runs) {
  const result=verifyReplay(replay);
  assert(result.ok && result.summary.score===score && result.summary.distance===distance && distance>=16000);
  assert(!verifyReplay({...replay,version:12}).ok);
  console.log(result);
}

const manual = JSON.parse(readFileSync("docs/quality/step-v13.json","utf8"));
assert.notDeepEqual(manual.inputs,runs[0].replay.inputs);
const result=verifyReplay(manual);
assert(result.ok && result.summary.distance>=16000 && result.summary.score===129621);
console.log("Step-by-step run",result.summary);
