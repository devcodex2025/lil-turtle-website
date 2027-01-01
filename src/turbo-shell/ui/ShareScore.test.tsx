import { expect, it, vi } from "vitest";
import { render, fireEvent, screen, cleanup } from "@testing-library/react";
import { webcrypto } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GET, POST } from "@/app/api/turbo-shell/scores/route";
import { GameOver } from "@/turbo-shell/ui/panels";
import { LeaderboardPanel } from "@/turbo-shell/ui/Leaderboard";
import { SIM_VERSION } from "../core/config";
import { load, sanitize, SAVE_KEY } from "@/turbo-shell/state/storage";
import { useGame } from "@/turbo-shell/state/store";
import { Engine } from "@/turbo-shell/engine";

async function withBoard(test: (publish: (text: string) => void, api: (path: string, opts?: RequestInit) => Promise<Response>) => Promise<void>) {
  const initial = useGame.getState();
  useGame.setState({...sanitize({}), lastRun:null, panel:null, phase:"menu"});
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
  try {
    await test(text => { published = text; }, api);
  } finally {
    cleanup();
    useGame.setState(initial);
    window.localStorage.removeItem(SAVE_KEY);
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    rmSync(dir,{recursive:true,force:true});
  }
}

it("only submits a score after sharing on X and providing a matching post", () =>
  withBoard(async (publish, api) => {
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
    publish(dest.searchParams.get("text")!);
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
    expect(screen.getByText("Score already submitted")).toBeInTheDocument();
  }));

it("posts the best saved ride after reloading, using its own rider and a verified X post", () =>
  withBoard(async publish => {
    const old = { score:39554, distance:2554, coins:50, character:"crown-2" };
    useGame.setState(sanitize({records: Array(10).fill(old), character:"crown-16"}));
    const engine = new Engine({seed:42});
    engine.start();
    const firstLane = engine.sim.track.route[0].lane;
    engine.input(firstLane === -1 ? "left" : "right");
    for (let i=0; i<200 && useGame.getState().phase !== "over"; i++) engine.frame(.1);
    const best = useGame.getState().lastRun!;
    useGame.getState().setCharacter("bowler");
    engine.start();
    for (let i=0; i<200 && useGame.getState().phase !== "over"; i++) engine.frame(.1);
    expect(useGame.getState().lastRun!.score).toBeLessThan(best.score);
    engine.toMenu();
    useGame.setState({...load(), lastRun:null});
    expect(useGame.getState().records[9].score).toBe(39554);
    render(<LeaderboardPanel />);
    fireEvent.click(screen.getByText("My best · Top 10"));
    const share = await screen.findByRole("link",{name:"Share best on X"});
    const text = new URL(share.getAttribute("href")!).searchParams.get("text")!;
    expect(text).toContain("I scored " + best.score);
    share.addEventListener("click", e => e.preventDefault(), {once:true});
    fireEvent.click(share);
    expect(await (await GET()).json()).toEqual([]);
    fireEvent.change(screen.getByLabelText("Public nickname"),{target:{value:"SavedRider"}});
    fireEvent.change(screen.getByLabelText("X post link"),{target:{value:"https://x.com/test/status/123"}});
    fireEvent.click(screen.getByText("Post score"));
    expect(await screen.findByText(/Use the public X post/)).toBeInTheDocument();
    expect(load().shareableBest?.submitted).toBe(false);
    publish(text);
    fireEvent.click(screen.getByText("Post score"));
    expect(await screen.findByText("SavedRider")).toBeInTheDocument();
    expect(screen.getByText("Shared rank #1")).toBeInTheDocument();
    expect(await (await GET()).json()).toEqual([{
      player:"SavedRider", character:"crown-16", score:best.score, distance:best.distance
    }]);
    expect(load().shareableBest?.submitted).toBe(true);
    fireEvent.click(screen.getByText("My best · Top 10"));
    expect(screen.queryByText("Share best on X")).toBeNull();
    fireEvent.click(screen.getByText("Erase personal runs"));
    fireEvent.click(screen.getByText("Tap again to erase personal runs"));
    expect(load().shareableBest).toBeUndefined();
    expect(load().records).toEqual([]);
  }));

it("keeps legacy scores local and rejects incompatible or damaged replay data", () =>
  withBoard(async () => {
    const old = { score:39554, distance:2554, coins:50, character:"crown-2" };
    for (const replay of [undefined, {version:0, seed:42, ticks:200, inputs:[]}, {version:SIM_VERSION, seed:42, ticks:200, inputs:[null]}]) {
      const data = sanitize({ records:[old], shareableBest:{...old, replay} });
      expect(data.shareableBest).toBeUndefined();
      useGame.setState(data);
    }
    render(<LeaderboardPanel />);
    fireEvent.click(screen.getByText("My best · Top 10"));
    expect(screen.getByText("39,554")).toBeInTheDocument();
    expect(screen.queryByText("Share best on X")).toBeNull();
    expect(screen.getByText(/Only new rides/)).toBeInTheDocument();
  }));
