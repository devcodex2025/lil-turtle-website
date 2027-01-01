"use client";

import "@fontsource/titan-one";
import "@fontsource-variable/outfit";
import "./turbo-shell.css";
import "./landing.css";
import { Component, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { GameAudio } from "./audio/audio";
import { LEVELS } from "./core/levels";
import { Engine } from "./engine";
import { attachInput } from "./input";
import GameCanvas, { preloadModels, type RenderProbe } from "./render/GameCanvas";
import { useGame } from "./state/store";
import { FlightResult, LevelComplete } from "./ui/LevelComplete";
import { Hud } from "./ui/Hud";
import { Menu } from "./ui/Menu";
import { LeaderboardPanel } from "./ui/Leaderboard";
import { GameOver, PauseMenu, SettingsPanel } from "./ui/panels";
import { Button, Dialog } from "./ui/primitives";

if (typeof window !== "undefined") preloadModels();

function hasWebGL2(): boolean {
  try {
    const context = document.createElement("canvas").getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return context !== null;
  } catch {
    return false;
  }
}

/** Query switches for testing: ?seed=42 fixes the track, ?autopilot=1 plays itself, ?debug=1 exposes window.__turboShell. */
function readFlags() {
  const q = new URLSearchParams(window.location.search);
  const seed = Number.parseInt(q.get("seed") ?? "", 10);
  return { seed: Number.isFinite(seed) ? seed >>> 0 : null, autopilot: q.get("autopilot") === "1", debug: q.get("debug") === "1" };
}

export interface GameProps {
  /** Shows a "back" button in the menu. */
  homeHref?: string;
  /** Set false inside sandboxed frames that block downloads; hides "Save card". */
  allowDownload?: boolean;
}

export default function Game({ homeHref, allowDownload = true }: GameProps) {
  const [flags] = useState(readFlags);
  const [supported] = useState(hasWebGL2);
  const [engine] = useState(() => new Engine(flags));
  const [audio] = useState(() => new GameAudio());
  const surface = useRef<HTMLDivElement>(null);
  const probe = useRef<RenderProbe | null>(null);
  const phase = useGame((s) => s.phase);
  const panel = useGame((s) => s.panel);
  const settings = useGame((s) => s.settings);

  const onProbe = useCallback((p: RenderProbe | null) => {
    probe.current = p;
  }, []);
  const capture = useCallback(() => probe.current?.capture() ?? null, []);

  useEffect(() => {
    if (!surface.current) return;
    // A client-side navigation can mount a new engine after leaving mid-race.
    engine.toMenu();
    const preview = Number(new URLSearchParams(window.location.search).get("preview")) - 1;
    if (LEVELS[preview]) useGame.setState({preview});
    return attachInput(surface.current, {
      action: (a) => engine.input(a),
      active: () => useGame.getState().phase === "running",
      togglePause: () => {
        const { phase, panel, setPanel } = useGame.getState();
        if (panel) setPanel(null);
        else if (phase === "running") engine.pause();
        else if (phase === "paused") engine.resume();
      },
    });
  }, [engine]);

  // Leaving the tab or window pauses; nobody should lose a run to a notification.
  useEffect(() => {
    const away = () => {
      if (document.hidden) engine.pause();
      audio.setScene(!document.hidden && useGame.getState().phase !== "paused", useGame.getState().phase === "running");
    };
    const blur = () => {
      if (!flags.debug) engine.pause();
    };
    document.addEventListener("visibilitychange", away);
    window.addEventListener("blur", blur);
    return () => {
      document.removeEventListener("visibilitychange", away);
      window.removeEventListener("blur", blur);
    };
  }, [engine, audio, flags]);

  useEffect(() => {
    const unlock = () => {
      audio.unlock();
      audio.setScene(useGame.getState().phase !== "paused", useGame.getState().phase === "running");
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    const unsubscribe = engine.subscribe((events) => audio.handle(events));
    let last = performance.now(), raf = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      audio.frame(engine.sim, useGame.getState().phase === "running", (now - last) / 1000);
      last = now;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
      unsubscribe();
      cancelAnimationFrame(raf);
      audio.dispose();
    };
  }, [engine, audio]);

  useEffect(() => audio.setScene(phase !== "paused", phase === "running"), [audio, phase]);
  useEffect(() => audio.setLevels(settings.music, settings.sfx), [audio, settings.music, settings.sfx]);

  useEffect(() => {
    if (!flags.debug) return;
    const target = window as unknown as { __turboShell?: unknown };
    target.__turboShell = { engine, store: useGame, audio, stats: () => probe.current?.read() ?? null, breakdown: () => probe.current?.breakdown() ?? null };
    return () => {
      delete target.__turboShell;
    };
  }, [engine, audio, flags]);

  if (!supported) {
    return (
      <div className="tsg-root">
        <Dialog title="This browser can't display the game">
          <p>Turbo Shell needs WebGL 2. Try the current version of Chrome, Edge, Firefox or Safari, and check that hardware acceleration is switched on.</p>
        </Dialog>
      </div>
    );
  }
  return (
    <div className={`tsg-root ${settings.reducedMotion ? "tsg-still" : ""}`} data-phase={phase} data-testid="game">
      <div ref={surface} className="tsg-surface" aria-label="Turbo Shell game screen" data-testid="surface">
        <LoadGuard>
          <Suspense fallback={null}>
            <GameCanvas engine={engine} onProbe={onProbe} />
          </Suspense>
        </LoadGuard>
      </div>
      {(phase === "running" || phase === "paused") && <Hud engine={engine} />}
      {phase === "menu" && <Menu engine={engine} homeHref={homeHref} />}
      {phase === "cleared" && !engine.practiceFlight && <LevelComplete engine={engine} />}
      {(phase === "over" || phase === "cleared") && engine.practiceFlight && <FlightResult engine={engine} />}
      {phase === "paused" && !panel && <PauseMenu engine={engine} />}
      {phase === "over" && !engine.practiceFlight && <div hidden={!!panel}><GameOver engine={engine} capture={capture} allowDownload={allowDownload} /></div>}
      {panel === "settings" && <SettingsPanel />}
      {panel === "leaderboard" && <LeaderboardPanel />}
      {(flags.debug || settings.showStats) && <StatsOverlay probe={probe} />}
    </div>
  );
}

function StatsOverlay({ probe }: { probe: React.RefObject<RenderProbe | null> }) {
  const [text, setText] = useState("");
  useEffect(() => {
    const timer = setInterval(() => {
      const s = probe.current?.read();
      if (s) setText(`${s.fps.toFixed(0)} fps  p95 ${s.p95.toFixed(1)} ms  cpu ${s.cpu.toFixed(1)} ms\n${s.calls} calls  ${(s.triangles / 1000).toFixed(0)}k tris  dpr ${s.dpr.toFixed(2)}`);
    }, 500);
    return () => clearInterval(timer);
  }, [probe]);
  return <div className="tsg-debug">{text}</div>;
}

/** Turns a failed model download into a message with a way out. */
class LoadGuard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error("Turbo Shell failed to start", error);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Dialog title="The course didn't load">
        <p className="mb-4">Some game files couldn&apos;t be downloaded. Check your connection, then try again.</p>
        <Button tone="go" onClick={() => window.location.reload()}>Try again</Button>
      </Dialog>
    );
  }
}
