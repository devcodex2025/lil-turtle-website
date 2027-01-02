import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const label = process.argv[2];
assert.match(label ?? "", /^[a-z0-9-]+$/);
const dir = label === "art" ? "tmp/art" : "docs/quality/"+label;
for (const profile of ["desktop","mobile"]) {
  const get = path => JSON.parse(readFileSync(path+"/"+profile+".json"));
  const before = get("docs/quality/baseline"), data = get(dir);
  assert.equal(before.settings.quality,data.settings.quality);
  assert.equal(before.gpu,data.gpu);
  assert.equal(before.seed,data.seed);
  assert.deepEqual(before.viewport,data.viewport);
  assert.equal(data.levels.length,12);
  for (const level of data.levels) {
    const detail = profile+" L"+level.n+" "+JSON.stringify(level);
    assert(level.fps.p50>=60 && level.ms.p95<=18 && level.calls.p95<=225,detail);
    assert(level.dpr>=(before.levels[level.n-1] ?? before.levels[level.n===12 ? 4 : level.n===10 ? 1 : 5]).dpr,detail);
  }
  const bounds = report => ({
    minFPS:Math.min(...report.levels.map(l=>l.fps.p50)),
    maxMs:Math.max(...report.levels.map(l=>l.ms.p95)),
    maxCalls:Math.max(...report.levels.map(l=>l.calls.p95)),
    readyMs:report.readyMs,bytes:report.bytes
  });
  console.log(profile,{before:bounds(before),after:bounds(data)});
  assert(data.readyMs<=3600 && data.bytes<=3700000);
}
