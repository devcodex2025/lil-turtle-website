import { expect, it, vi } from "vitest";
import { render, fireEvent, screen, cleanup } from "@testing-library/react";
import { webcrypto } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GET, POST } from "@/app/api/turbo-shell/scores/route";
import { GameOver } from "@/turbo-shell/ui/panels";
import { LeaderboardPanel } from "@/turbo-shell/ui/Leaderboard";
import { useGame } from "@/turbo-shell/state/store";
import { Engine } from "@/turbo-shell/engine";

it("only submits a score after sharing on X and providing a matching post",async()=>{
  const dir = mkdtempSync(join(tmpdir(),"turbo-x-check-"));
  vi.stubEnv("TURBO_SHELL_DATA_DIR",dir);
  for (const key of ["VERCEL","UPSTASH_REDIS_REST_URL","UPSTASH_REDIS_REST_TOKEN"]) vi.stubEnv(key,"");
  vi.stubGlobal("crypto",webcrypto);
  let published = "";
  const api=vi.fn(async (path:string,opts?:RequestInit)=>{
    if (path.startsWith("https://publish.x.com/oembed?")) {
      return Response.json({url:"https://x.com/test/status/123", html:`<blockquote><p>${published}</p></blockquote>`});
    }
    expect(path).toBe("/api/turbo-shell/scores");
    return opts?.method==="POST" ? POST(new Request("http://localhost"+path,opts)) : GET();
  });
  vi.stubGlobal("fetch",api);
  try{
    const engine=new Engine({seed:42});
    engine.start();
    for(let i=0;i<200 && useGame.getState().phase!=="over";i++) engine.frame(0.1);
    const score=useGame.getState().lastRun!.score;
    expect(score).toBeGreaterThan(0);
    render(<GameOver engine={engine} capture={()=>null} allowDownload={false}/>);
    expect(screen.queryByText("Post score")).toBeNull();
    expect(screen.queryByLabelText("Public nickname")).toBeNull();
    const link=await screen.findByRole("link",{name:"Share on X"});
    const dest=new URL(link.getAttribute("href")!);
    expect(dest.origin+dest.pathname).toBe("https://x.com/intent/post");
    expect(dest.searchParams.get("text")).toContain("I scored "+score);
    expect(link.getAttribute("target")).toBe("_blank");
    link.addEventListener("click",e=>e.preventDefault(),{once:true});
    fireEvent.click(link);
    fireEvent.blur(window);
    fireEvent.focus(window);
    expect(api).not.toHaveBeenCalled();
    expect(await (await GET()).json()).toEqual([]);
    expect(useGame.getState().records[0].score).toBe(score);
    fireEvent.change(screen.getByLabelText("Public nickname"),{target:{value:"TestRider"}});
    const submit=screen.getByRole("button",{name:"Post score"});
    expect(submit).toBeDisabled();
    const input=screen.getByLabelText("X post link");
    fireEvent.change(input,{target:{value:"https://example.org/test/status/123"}});
    expect(submit).toBeDisabled();
    fireEvent.change(input,{target:{value:"https://x.com/test/status/123?s=20"}});
    fireEvent.click(submit);
    expect(await screen.findByRole("status")).toHaveTextContent("Use the public X post");
    expect(await (await GET()).json()).toEqual([]);
    published=dest.searchParams.get("text")!;
    fireEvent.click(submit);
    expect(await screen.findByText("Shared rank #1")).toBeInTheDocument();
    expect(screen.queryByText("Post score")).toBeNull();
    fireEvent.click(screen.getByRole("button",{name:"Leaderboard"}));
    expect(useGame.getState().panel).toBe("leaderboard");
    cleanup();
    render(<LeaderboardPanel/>);
    expect(await screen.findByText("TestRider")).toBeInTheDocument();
    expect(screen.getByTestId("records")).toHaveTextContent(String(score));
    fireEvent.click(screen.getByText("My best · Top 10"));
    expect(screen.getByTestId("records")).toHaveTextContent(String(score));
  } finally {
    cleanup(); vi.unstubAllGlobals();vi.unstubAllEnvs();
    rmSync(dir,{recursive:true,force:true});
  }
});
