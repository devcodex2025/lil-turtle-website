"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { stageNumber } from "../core/levels";
import { toReplay } from "../core/replay";
import type { Engine } from "../engine";
import { type Entry, leaderboardPath, postRun, SubmissionError } from "../integrations/leaderboard";
import { characterById } from "../render/characters";
import { runFingerprint, xPostId } from "../integrations/xShare";
import { xIntentUrl } from "./share";
import { type FinishedRun, useGame } from "../state/store";
import { Button, Dialog, Icon } from "./primitives";

export function SubmitRun({ engine, run }: { engine: Engine; run: FinishedRun }) {
  const [replay] = useState(() => toReplay(engine.sim));
  const [fingerprint, setFingerprint] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  const [link, setLink] = useState("");
  const [player, setPlayer] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const { character, setPanel } = useGame.getState();
  const postId = xPostId(link);
  const eligible = !engine.autopilot && !sent;

  useEffect(() => {
    void runFingerprint(replay).then(setFingerprint).catch(() => {
      setStatus("Open the game over HTTPS to share a verified score.");
    });
  }, [replay]);

  return (
    <div className="grid min-w-0 gap-3">
      <div className="grid grid-cols-2 gap-2">
        <a className="tsg-btn tsg-btn-dark" data-testid="share-x"
          href={fingerprint ? xIntentUrl(run, fingerprint) : undefined}
          aria-disabled={!fingerprint} target="_blank" rel="noopener noreferrer"
          onClick={() => { if (fingerprint) setOpened(true); }}>Share on X</a>
        <Button aria-label="Leaderboard" onClick={() => setPanel("leaderboard")}>
          <span className="hidden sm:block"><Icon name="trophy" /></span>Leaderboard
        </Button>
      </div>
      {eligible && !opened && !status && <p className="text-center text-sm font-bold">Share on X, then paste your post link to join the leaderboard.</p>}
      {eligible && opened && <form className="grid min-w-0 gap-2" onSubmit={async e => {
        e.preventDefault();
        if (busy || !player.trim() || !postId) return;
        setBusy(true);
        setStatus("");
        try {
          const rank = await postRun(player, character, replay, postId);
          setSent(true);
          setStatus(rank ? "Shared rank #" + rank : "Outside the top 20");
        } catch (error) {
          setStatus(error instanceof SubmissionError ? error.message : "Could not post. Check your nickname or try again later.");
        } finally { setBusy(false); }
      }}>
        <label className="grid min-w-0 gap-1 text-sm font-bold">
          Paste the link to your public X post for this ride.
          <input required type="url" aria-label="X post link" placeholder="https://x.com/…/status/…"
            className="min-w-0 rounded-2xl border-2 px-3 py-2 text-base" value={link} disabled={busy}
            onChange={e => { setLink(e.target.value); setStatus(""); }} />
        </label>
        {link && !postId && <p role="alert" className="text-sm">Use a link to a post on x.com or twitter.com.</p>}
        <div className="flex min-w-0 gap-2">
          <input required aria-label="Public nickname" maxLength={16} pattern="[\p{L}\p{N}_ \-]+" placeholder="Public nickname"
            className="min-w-0 flex-1 rounded-2xl border-2 px-3 font-bold" value={player} disabled={busy} onChange={e=>setPlayer(e.target.value)} />
          <Button tone="go" type="submit" disabled={busy || !postId || !player.trim()}>{busy ? "Checking…" : "Post score"}</Button>
        </div>
      </form>}
      {status && <p className="font-bold" role="status">{status}</p>}
    </div>
  );
}

export function LeaderboardPanel() {
  const records = useGame(s=>s.records);
  const { setPanel, clearRecords } = useGame.getState();
  const [confirm,setConfirm] = useState(false);
  const [local,setLocal] = useState(false);
  const [shared,setShared] = useState<Entry[] | null>(null);
  const [offline,setOffline] = useState(false);
  useEffect(()=>{
    const controller = new AbortController();
    fetch(leaderboardPath,{signal:controller.signal,cache:"no-store"})
      .then(response => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(setShared)
      .catch(()=>{ if (!controller.signal.aborted) setOffline(true); });
    return ()=>controller.abort();
  },[]);
  const rows = local ? records.map(r=>({...r,player:characterById(r.character).name})) : shared?.map(r=>({...r,stage:stageNumber(r.distance)}));
  return (
    <Dialog title="Leaderboard" onClose={()=>setPanel(null)}>
      <div className="tsg-segments mb-3" style={{gridTemplateColumns:"1fr 1fr"}}>
        {["Shared · Top 20","My best · Top 10"].map((label,i)=>(
          <button type="button" key={label} data-autofocus={i===0 || undefined} aria-pressed={local===Boolean(i)}
            onClick={()=>{ setLocal(Boolean(i)); setConfirm(false); }}>{label}</button>
        ))}
      </div>
      {!rows ? <p role="status">{offline ? "Shared scores unavailable. Your personal runs are under My best." : "Loading scores…"}</p>
        : !rows.length ? <p className="tsg-empty">{local ? "Finish a ride to set your first score." : "Finish a ride, share it on X and post your score here."}</p>
        : <ol className="tsg-table" data-testid="records">
          {rows.map((r,i) => {
            const rider = characterById(r.character);
            return <li key={i}>
              <strong className="tsg-display w-6">{i+1}</strong>
              <Image alt={rider.name} src={rider.portrait} width={38} height={38} unoptimized className="rounded-lg" />
              <div className="min-w-0 flex-1"><b className="block truncate">{r.player}</b>
                <small>{r.stage === 0 ? "Endless" : "L"+r.stage} · {r.distance} m</small>
              </div>
              <span className="tsg-display">{r.score.toLocaleString("en-US")}</span>
            </li>;
          })}
        </ol>}
      {local && records.length > 0 && <button className="mt-3 underline" onClick={()=>confirm ? (clearRecords(),setConfirm(false)) : setConfirm(true)}>
        {confirm ? "Tap again to erase personal runs" : "Erase personal runs"}
      </button>}
    </Dialog>
  );
}
