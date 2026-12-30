"use client";

import { useEffect, useState } from "react";
import type { Engine } from "../engine";
import { onlineLeaderboard } from "../integrations/leaderboard";
import { characterById } from "../render/characters";
import type { QualityName } from "../render/quality";
import { useGame, type FinishedRun } from "../state/store";
import { gameUrl } from "../integrations/config";
import { Button, Dialog } from "./primitives";
import { canShareFile, copyText, drawScoreCard, shareText, xIntentUrl } from "./share";

export function PauseMenu({ engine }: { engine: Engine }) {
  const { setPanel } = useGame.getState();
  return (
    <Dialog title="Paused">
      <div className="grid gap-3">
        <Button tone="go" data-autofocus data-testid="resume" onClick={() => engine.resume()}>Resume</Button>
        <Button data-testid="restart" onClick={() => engine.start()}>Restart</Button>
        <Button onClick={() => setPanel("settings")}>Settings</Button>
        <Button data-testid="quit" onClick={() => engine.toMenu()}>Main menu</Button>
      </div>
    </Dialog>
  );
}

const CAUSES: Record<FinishedRun["cause"], string[]> = {
  obstacle: ["Shell shocked", "Bonk"],
  gap: ["Mind the gap", "Long way down"],
  water: ["Wrong kind of turtle", "Splash"],
};

export function GameOver({ engine, capture, allowDownload }: { engine: Engine; capture: () => HTMLCanvasElement | null; allowDownload: boolean }) {
  const run = useGame((s) => s.lastRun);
  const [card, setCard] = useState<{ url: string; file: File } | null>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    const frame = capture();
    if (!frame || !run) return;
    let url: string | null = null, live = true;
    void drawScoreCard(frame, run).then((blob) => {
      if (!blob || !live) return;
      url = URL.createObjectURL(blob);
      setCard({ url, file: new File([blob], `lil-turtle-turbo-shell-${run.score}.png`, { type: "image/png" }) });
    });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [capture, run]);

  if (!run) return null;
  const lines = CAUSES[run.cause];
  const shareCard = async () => {
    if (!card) return;
    try {
      await navigator.share({ files: [card.file], text: `${shareText(run)} ${gameUrl()}` });
    } catch {
      /* the player closed the share sheet */
    }
  };
  return (
    <Dialog title={lines[run.score % lines.length]} wide>
      <div data-testid="game-over" className="tsg-over grid gap-4">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
          <div>
            <div className="text-sm font-bold text-[#6b4a22]">Score</div>
            <div className="tsg-display text-6xl leading-none tabular-nums" data-testid="final-score">{run.score.toLocaleString("en-US")}</div>
          </div>
          {run.isBest ? <span className="tsg-badge" data-testid="new-best">New best!</span> : (
            <div className="text-right">
              <div className="text-sm font-bold text-[#6b4a22]">Personal best</div>
              <div className="tsg-display text-2xl tabular-nums" data-testid="best-score">{run.best.toLocaleString("en-US")}</div>
            </div>
          )}
        </div>
        <dl className="tsg-stats">
          <div><dt>Distance</dt><dd data-testid="final-distance">{run.distance.toLocaleString("en-US")} m</dd></div>
          <div><dt>Coins</dt><dd data-testid="final-coins">{run.coins}</dd></div>
          <div><dt>Smashed</dt><dd>{run.smashed}</dd></div>
          <div><dt>Best ×</dt><dd>{run.bestMultiplier}</dd></div>
        </dl>
        <Button tone="go" data-autofocus data-testid="play-again" className="tsg-btn-big" onClick={() => engine.start()}>Play again</Button>
        <div className="flex items-stretch gap-3">
          {card && (
            // eslint-disable-next-line @next/next/no-img-element -- blob URL generated on the device
            <img src={card.url} alt="Your score card" data-testid="score-card" className="hidden w-40 self-center rounded-xl border-[3px] border-[#0b0f0d] sm:block" />
          )}
          <div className="grid flex-1 grid-cols-2 gap-3">
            <a className="tsg-btn tsg-btn-dark" data-testid="share-x" href={xIntentUrl(run)} target="_blank" rel="noopener noreferrer">Share on X</a>
            {card && canShareFile(card.file)
              ? <Button onClick={shareCard}>Share card</Button>
              : allowDownload && <a className="tsg-btn tsg-btn-plain" data-testid="save-card" href={card?.url} download={card?.file.name} aria-disabled={!card}>Save card</a>}
            <Button data-testid="copy" onClick={async () => setNote((await copyText(`${shareText(run)} ${gameUrl()}`)) ? "Copied" : "Copy failed")}>{note || "Copy text"}</Button>
            <Button data-testid="to-menu" onClick={() => engine.toMenu()}>Main menu</Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}

const PRESETS: QualityName[] = ["low", "medium", "high", "ultra"];

export function SettingsPanel() {
  const settings = useGame((s) => s.settings);
  const storageOk = useGame((s) => s.storageOk);
  const { setSettings, setPanel } = useGame.getState();
  const [full, setFull] = useState(() => Boolean(document.fullscreenElement));
  useEffect(() => {
    const sync = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  const slider = (label: string, key: "music" | "sfx" | "resolution", min: number) => (
    <label className="tsg-setting">
      <span>{label}</span>
      <input type="range" min={min} max={100} step={5} value={Math.round(settings[key] * 100)} data-testid={`set-${key}`} onChange={(e) => setSettings({ [key]: Number(e.target.value) / 100 })} />
      <output className="w-12 text-right tabular-nums">{Math.round(settings[key] * 100)}%</output>
    </label>
  );
  const toggle = (label: string, key: "adaptive" | "reducedMotion" | "showStats") => (
    <label className="tsg-setting">
      <span>{label}</span>
      <input type="checkbox" role="switch" className="tsg-switch" checked={settings[key]} data-testid={`set-${key}`} onChange={(e) => setSettings({ [key]: e.target.checked })} />
    </label>
  );
  return (
    <Dialog title="Settings" onClose={() => setPanel(null)}>
      <div className="grid gap-4">
        <fieldset>
          <legend className="mb-2 font-bold">Graphics</legend>
          <div className="tsg-segments" role="radiogroup" aria-label="Graphics preset">
            {PRESETS.map((q) => (
              <button key={q} type="button" role="radio" aria-checked={q === settings.quality} data-testid={`quality-${q}`} onClick={() => setSettings({ quality: q })} className="capitalize">{q}</button>
            ))}
          </div>
        </fieldset>
        {slider("Resolution", "resolution", 50)}
        {toggle("Adaptive resolution", "adaptive")}
        {slider("Music", "music", 0)}
        {slider("Sound effects", "sfx", 0)}
        {toggle("Reduced motion", "reducedMotion")}
        {toggle("Show FPS", "showStats")}
        {document.fullscreenEnabled && (
          <Button onClick={() => void (full ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}>{full ? "Exit fullscreen" : "Fullscreen"}</Button>
        )}
        {!storageOk && <p className="text-sm font-semibold text-[#a3271b]">This browser is blocking storage, so settings and scores last only until you close the page.</p>}
      </div>
    </Dialog>
  );
}

export function LeaderboardPanel() {
  const records = useGame((s) => s.records);
  const { setPanel, clearRecords } = useGame.getState();
  const [confirm, setConfirm] = useState(false);
  return (
    <Dialog title="Top runs" onClose={() => setPanel(null)}>
      {!onlineLeaderboard && <p className="mb-3 text-sm font-semibold text-[#6b4a22]" data-testid="local-label">Saved on this device only.</p>}
      {records.length === 0 ? (
        <p className="tsg-empty">No runs yet. Your ten best will show up here.</p>
      ) : (
        <ol className="tsg-table" data-testid="records">
          {records.map((r, i) => (
            <li key={`${r.at}-${i}`}>
              <span className="tsg-display w-7 text-center">{i + 1}</span>
              <span className="tsg-display flex-1 text-xl tabular-nums">{r.score.toLocaleString("en-US")}</span>
              <span className="tabular-nums">{r.distance.toLocaleString("en-US")} m</span>
              <span className="w-16 text-right text-sm">{characterById(r.character).name}</span>
            </li>
          ))}
        </ol>
      )}
      {records.length > 0 && (
        <button type="button" className="mt-4 text-sm font-bold text-[#a3271b] underline underline-offset-4" onClick={() => (confirm ? (clearRecords(), setConfirm(false)) : setConfirm(true))}>
          {confirm ? "Tap again to erase all runs" : "Erase runs"}
        </button>
      )}
    </Dialog>
  );
}
