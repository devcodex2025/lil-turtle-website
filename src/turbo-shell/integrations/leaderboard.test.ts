import { webcrypto } from "node:crypto";
import { it, expect, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GET, POST } from "@/app/api/turbo-shell/scores/route";
import { runFingerprint, runTag, scoreLine, xPostId } from "./xShare";
import { Simulation } from "../core/simulation";
import { toReplay, summarize } from "../core/replay";

it("extracts only post IDs from X links", () => {
  expect(xPostId("https://x.com/i/web/status/123?t=foo")).toBe("123");
  expect(xPostId("https://mobile.twitter.com/user_1/status/123/")).toBe("123");
  for (const link of ["https://x.com.attacker.com/me/status/123", "https://x.com/intent/post", "https://example.org/x.com/me/status/123"]) {
    expect(xPostId(link)).toBeUndefined();
  }
});

it("requires a public X post matching the verified replay and ignores duplicate replays", async () => {
  const dir = mkdtempSync(join(tmpdir(),"turbo-shell-test-"));
  vi.stubEnv("TURBO_SHELL_DATA_DIR",dir);
  for (const key of ["VERCEL","UPSTASH_REDIS_REST_URL","UPSTASH_REDIS_REST_TOKEN"]) vi.stubEnv(key,"");
  const lookup = vi.fn();
  vi.stubGlobal("crypto", webcrypto);
  vi.stubGlobal("fetch", lookup);
  const post = (replay: unknown,player="Kira",postId: unknown = "123") => POST(new Request("http://localhost/",{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({replay,player,postId,character:"crown-16",score:9999999}),
  }));
  try {
    const sim = new Simulation(41);
    while (!sim.dead && sim.tick < 1000) sim.step();
    const replay = toReplay(sim);
    expect((await post({...replay,inputs:[null]})).status).toBe(400);
    expect((await post({...replay,ticks:1})).status).toBe(400);
    expect((await post(replay,"<>")).status).toBe(400);
    expect((await post(replay,"Kira",null)).status).toBe(400);
    expect((await post(replay,"Kira","https://example.org")).status).toBe(400);
    expect(lookup).not.toHaveBeenCalled();
    const line = scoreLine(summarize(sim));
    const tag = runTag(await runFingerprint(replay));
    const embed = (text: string) => Response.json({
      url:"https://x.com/Rider/status/123",
      html:`<blockquote><p lang="en">${text}</p>&mdash; ${tag}</blockquote>`,
    });
    lookup.mockResolvedValueOnce(new Response(null,{status:404}))
      .mockResolvedValueOnce(embed(line))
      .mockResolvedValueOnce(embed("Wrong score " + tag))
      .mockRejectedValueOnce(new Error("timeout"));
    expect((await post(replay)).status).toBe(422);
    expect((await post(replay)).status).toBe(422);
    expect((await post(replay)).status).toBe(422);
    expect((await post(replay)).status).toBe(502);
    expect(await (await GET()).json()).toEqual([]);
    const target = new URL(lookup.mock.calls[0][0]);
    expect(target.origin + target.pathname).toBe("https://publish.x.com/oembed");
    expect(target.searchParams.get("url")).toBe("https://x.com/i/status/123");
    lookup.mockImplementation(async () => embed(line + " " + tag + "."));
    expect(await (await post(replay)).json()).toEqual({rank:1});
    await post(replay,"Rider");
    expect(await (await GET()).json()).toEqual([{player:"Kira",character:"crown-16",score:summarize(sim).score,distance:summarize(sim).distance}]);
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    rmSync(dir,{recursive:true,force:true});
  }
});
