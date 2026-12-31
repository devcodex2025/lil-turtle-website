"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { FINISH, levelAt } from "../core/levels";
import { toReplay } from "../core/replay";
import type { Engine } from "../engine";
import { type Entry, leaderboardPath, postRun } from "../integrations/leaderboard";
import { characterById } from "../render/characters";
import { useGame } from "../state/store";
import { Button, Dialog, Icon } from "./primitives";

export function SubmitRun({ engine }: { engine: Engine }) {
  const [player,setPlayer] = useState("");
  const [status,setStatus] = useState("");
  const [busy,setBusy] = useState(false);
  const [sent,setSent] = useState(false);
  const { character, setPanel } = useGame.getState();
  return (
    <div>
      <form className="flex gap-2" onSubmit={async e => {
        e.preventDefault();
        if (busy || sent || !player.trim()) return;
        setBusy(true);
        try {
          const rank = await postRun(player,character,toReplay(engine.sim));
          setSent(true);
          setStatus(rank ? "Shared rank #" + rank : "Outside the top 20");
        } catch {
          setStatus("Could not post. Check your name or try again later.");
        } finally { setBusy(false); }
      }}>
        {!sent && !engine.autopilot && <>
          <input required aria-label="Public nickname" maxLength={16} pattern="[\p{L}\p{N}_ \-]+" placeholder="Public nickname"
            className="min-w-0 flex-1 rounded-2xl border-2 px-3 font-bold" value={player} onChange={e=>setPlayer(e.target.value)} />
          <Button type="submit" disabled={busy || !player.trim()}>{busy ? "Checking…" : "Post score"}</Button>
        </>}
        <Button className={sent || engine.autopilot ? "w-full" : ""} aria-label="Leaderboard" onClick={()=>setPanel("leaderboard")}>
          <Icon name="trophy" />{(sent || engine.autopilot) && "Leaderboard"}
        </Button>
      </form>
      {status && <p className="mt-2 font-bold" role="status">{status}</p>}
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
  const rows = local ? records.map(r=>({...r,player:characterById(r.character).name})) : shared;
  return (
    <Dialog title="Leaderboard" onClose={()=>setPanel(null)}>
      <div className="tsg-segments mb-3" style={{gridTemplateColumns:"1fr 1fr"}}>
        {["Shared · Top 20","My best · Top 10"].map((label,i)=>(
          <button type="button" key={label} data-autofocus={i===0 || undefined} aria-pressed={local===Boolean(i)}
            onClick={()=>{ setLocal(Boolean(i)); setConfirm(false); }}>{label}</button>
        ))}
      </div>
      {!rows ? <p role="status">{offline ? "Shared scores unavailable. Your personal runs are under My best." : "Loading scores…"}</p>
        : !rows.length ? <p className="tsg-empty">{local ? "Finish a ride to set your first score." : "Finish a ride and post your score to take the lead."}</p>
        : <ol className="tsg-table" data-testid="records">
          {rows.map((r,i) => {
            const rider = characterById(r.character);
            return <li key={i}>
              <strong className="tsg-display w-6">{i+1}</strong>
              <Image alt={rider.name} src={rider.portrait} width={38} height={38} unoptimized className="rounded-lg" />
              <div className="min-w-0 flex-1"><b className="block truncate">{r.player}</b>
                <small>{r.distance >= FINISH ? "Endless" : "L"+(levelAt(r.distance)+1)} · {r.distance} m</small>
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
