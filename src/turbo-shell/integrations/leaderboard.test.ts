import { it, expect, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GET, POST } from "@/app/api/turbo-shell/scores/route";
import { Simulation } from "../core/simulation";
import { toReplay, summarize } from "../core/replay";

it("shares verified scores, rejects malformed inputs and ignores duplicate replays", async () => {
  const dir = mkdtempSync(join(tmpdir(),"turbo-shell-test-"));
  vi.stubEnv("TURBO_SHELL_DATA_DIR",dir);
  for (const key of ["VERCEL","UPSTASH_REDIS_REST_URL","UPSTASH_REDIS_REST_TOKEN"]) vi.stubEnv(key,"");
  const post = (replay: unknown,player="Kira") => POST(new Request("http://localhost/",{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({replay,player,character:"crown-16",score:9999999}),
  }));
  try {
    const sim = new Simulation(41);
    while (!sim.dead && sim.tick < 1000) sim.step();
    const replay = toReplay(sim);
    expect((await post({...replay,inputs:[null]})).status).toBe(400);
    expect((await post({...replay,ticks:1})).status).toBe(400);
    expect((await post(replay,"<>")).status).toBe(400);
    expect(await (await post(replay)).json()).toEqual({rank:1});
    await post(replay,"Rider");
    expect(await (await GET()).json()).toEqual([{player:"Kira",character:"crown-16",score:summarize(sim).score,distance:summarize(sim).distance}]);
  } finally {
    vi.unstubAllEnvs();
    rmSync(dir,{recursive:true,force:true});
  }
});
