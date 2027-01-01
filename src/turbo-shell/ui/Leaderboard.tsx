"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { stageNumber } from "../core/levels";
import type { ShareableRun } from "../state/storage";
import { type Entry, leaderboardPath, postRun, SubmissionError } from "../integrations/leaderboard";
import { characterById } from "../render/characters";
import { runFingerprint, xPostId } from "../integrations/xShare";
import { xIntentUrl } from "./share";
import { type FinishedRun, useGame } from "../state/store";
import { Button, Dialog, Icon } from "./primitives";

function BoardButton() {
  return <Button aria-label="Leaderboard" onClick={() => useGame.getState().setPanel("leaderboard")}>
    <span className="hidden sm:block"><Icon name="trophy" /></span>Leaderboard
  </Button>;
}

export function SubmitRun({ run }: { run: FinishedRun }) {
  if (!run.replay) return <BoardButton />;
  return <ShareRun run={{...run, replay: run.replay}} />;
}

function ShareRun({ run, onPosted }: { run: ShareableRun; onPosted?: (rank: number | null) => void }) {
  const { replay, character } = run;
  const saved = !!onPosted;
  const alreadySent = useGame(s => s.shareableBest?.replay === replay && s.shareableBest.submitted);
  const [fingerprint, setFingerprint] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  const [link, setLink] = useState("");
  const [player, setPlayer] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const postId = xPostId(link);
  const eligible = !alreadySent && !sent;

  useEffect(() => {
    void runFingerprint(replay).then(setFingerprint).catch(() => {
      setStatus("Open the game over HTTPS to share a verified score.");
    });
  }, [replay]);

  return (
    <div className="grid min-w-0 gap-3">
      <div className={saved ? "grid gap-2" : "grid grid-cols-2 gap-2"}>
        <a className={saved ? "tsg-btn tsg-btn-go" : "tsg-btn tsg-btn-dark"} data-testid="share-x"
          href={fingerprint ? xIntentUrl(run, fingerprint) : undefined}
          aria-disabled={!fingerprint} target="_blank" rel="noopener noreferrer"
          onClick={() => { if (fingerprint) setOpened(true); }}>
          {saved && <Icon name="trophy" />}{saved ? "Share best on X" : "Share on X"}
        </a>
        {!saved && <BoardButton />}
      </div>
      {eligible && !opened && !status && (saved
        ? <button type="button" className="text-sm font-bold underline" onClick={() => setOpened(true)}>Already shared? Paste your X link</button>
        : <p className="text-center text-sm font-bold">Share on X, then paste your post link to join the leaderboard.</p>)}
      {eligible && opened && <form className="grid min-w-0 gap-2" onSubmit={async e => {
        e.preventDefault();
        if (busy || !player.trim() || !postId) return;
        setBusy(true);
        setStatus("");
        try {
          const rank = await postRun(player, character, replay, postId);
          useGame.getState().markSubmitted(replay);
          onPosted?.(rank);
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
        <div className="tsg-post-fields">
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
  const best = useGame(s=>s.shareableBest);
  const [receipt, setReceipt] = useState<{ rank: number | null } | null>(null);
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
      .then(rows => { if (!controller.signal.aborted) setShared(rows); })
      .catch(()=>{ if (!controller.signal.aborted) setOffline(true); });
    return ()=>controller.abort();
  },[receipt]);
  const rows = local ? records.map(r=>({...r,player:characterById(r.character).name})) : shared?.map(r=>({...r,stage:stageNumber(r.distance)}));
  return (
    <Dialog title="Leaderboard" onClose={()=>setPanel(null)}>
      <div className="tsg-segments mb-3" style={{gridTemplateColumns:"1fr 1fr"}}>
        {["Shared · Top 20","My best · Top 10"].map((label,i)=>(
          <button type="button" key={label} data-autofocus={i===0 || undefined} aria-pressed={local===Boolean(i)}
            onClick={()=>{ setLocal(Boolean(i)); setConfirm(false); }}>{label}</button>
        ))}
      </div>
      {!local && receipt && <p role="status" className="tsg-board-note">
        {receipt.rank ? "Shared rank #" + receipt.rank : "Score verified · Outside the top 20"}
      </p>}
      {local && best && <section className="tsg-best" aria-label="Best ride for the shared leaderboard">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-bold">Best for Shared Top 20</h3>
            <p className="text-sm">{characterById(best.character).name} · {best.distance.toLocaleString("en-US")} m</p>
          </div>
          <strong className="tsg-display text-xl">{best.score.toLocaleString("en-US")}</strong>
        </div>
        {best.submitted ? <p className="text-sm font-bold">Score already submitted</p>
          : <ShareRun run={best} onPosted={rank => {
            setShared(null);
            setOffline(false);
            setReceipt({rank});
            setLocal(false);
            setConfirm(false);
          }} />}
      </section>}
      {local && records.length > 0 && (!best || records[0].score > best.score) &&
        <p className="mb-2 text-sm font-bold">Only new rides with a saved replay can join the shared leaderboard.</p>}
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
