import assert from "node:assert/strict";
import { readFileSync, writeFileSync, statSync } from "node:fs";

const label = process.argv[2];
assert.match(label ?? "", /^[a-z0-9-]+$/);
const dir = "docs/quality/" + label;
const names = ["Palm Bay","Coral City","Frost Peak","Sunset Bay","Crown Ruins","Sky Islands","Classic Lagoon","Noel Village","Skyline","Apex Park","Azure Reef","Cloud Peaks"];
const lines = ["# Turbo Shell · "+label,"","[Методика та обмеження](../README.md)",""];
for (const profile of ["desktop","mobile"]) {
  const data = JSON.parse(readFileSync(dir+"/"+profile+".json"));
  const { viewport, browser, bytes, readyMs, levels, settings, hazards } = data;
  assert(levels.length>=8 && levels.length<=names.length);
  assert.deepEqual(data.practice,[6,7,8,9,10,11,12].filter(n=>n<=levels.length));
  assert(bytes>0 && readyMs>0);
  lines.push("## "+profile+" · "+viewport.width+"×"+viewport.height+" · "+settings.quality,"",
    "Chrome "+browser+", seed "+data.seed+". До готовності старту "+readyMs+" мс, отримано "+bytes+" Б. [JSON]("+profile+".json)","",
    "Пройдені тренування L6–L"+levels.length+". Об’єкти на всіх смугах пройдених рядів — "+Object.entries(hazards).map(([k,v])=>k+" "+v).join(", ")+".","",
    "| Локація | Кадри | FPS p50/95 | мс p50/95 | Draw calls p50/95 | Heap MiB | DPR |",
    "|---|---|---:|---:|---:|---:|---:|");
  const pair = o => o.p50+" / "+o.p95;
  for (const [i,row] of levels.entries()) {
    assert.equal(row.n,i+1);
    const links = ["menu","start","middle","finish"].map((key,j)=>{
      const path = profile+"-"+row.n+"-"+key+".jpg";
      assert(statSync(dir+"/"+path).size>5000);
      return "["+["Меню","12 м","1000 м","1975 м"][j]+"]("+path+")";
    });
    lines.push("| "+[names[i],links.join(" · "),pair(row.fps),pair(row.ms),pair(row.calls),row.heapMiB,row.dpr].join(" | ")+" |");
  }
  lines.push("");
}
writeFileSync(dir+"/README.md",lines.join("\n"));
