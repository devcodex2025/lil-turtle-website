"use client";

import { useEffect, useRef, useState } from "react";
import { FINISH, LEVELS, levelAt } from "../core/levels";
import { CONFIG } from "../core/config";
import type { GameEvent } from "../core/types";
import type { Engine } from "../engine";
import { useGame } from "../state/store";
import { CoinIcon } from "./Coins";
import { Icon, ShellMark } from "./primitives";

const TOASTS: Partial<Record<GameEvent["type"], (e: GameEvent) => string>> = {
  ramp: () => "Jet jump! +20 Turbo",
  turboReady: () => "Turbo ready!",
  nearMiss: () => "Close call!",
  tierUp: (e) => `Flow ×${e.detail}`,
  turboWarning: () => "Turbo fading",
  break: () => "Smash!",
};

/**
 * Numbers change every frame, so they are written straight to the DOM from one
 * animation-frame loop instead of going through React state.
 */
export function Hud({ engine }: { engine: Engine }) {
  const score = useRef<HTMLSpanElement>(null);
  const level = useRef<HTMLSpanElement>(null);
  const progress = useRef<HTMLProgressElement>(null);
  const distance = useRef<HTMLSpanElement>(null);
  const coins = useRef<HTMLSpanElement>(null);
  const multiplier = useRef<HTMLSpanElement>(null);
  const turbo = useRef<HTMLButtonElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const [coinIndex, setCoinIndex] = useState(engine.sim.lastCoin);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const novice = useGame((s) => s.runs < 2);

  useEffect(() => {
    let raf = 0;
    let shownCoin = -1;
    const cache = new Map<HTMLElement, string>();
    const write = (el: HTMLElement | null, text: string) => {
      if (!el || cache.get(el) === text) return;
      cache.set(el, text);
      el.textContent = text;
    };
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const { sim } = engine;
      write(score.current, Math.floor(sim.score).toLocaleString("en-US"));
      write(distance.current, `${Math.floor(sim.d).toLocaleString("en-US")} m`);
      const index = levelAt(sim.d), stage = LEVELS[index];
      write(level.current,sim.d >= FINISH ? "Endless" : `L${index+1} · ${stage.name}`);
      if (progress.current) progress.current.value = (sim.d-stage.start)/(stage.end-stage.start);
      write(coins.current, String(sim.coins));
      if (shownCoin !== sim.lastCoin) {
        shownCoin = sim.lastCoin;
        setCoinIndex(shownCoin);
      }
      write(multiplier.current, `×${sim.multiplier}`);
      const active = sim.turbo > 0;
      const fill = active ? sim.turbo / CONFIG.turbo.duration : sim.charge / CONFIG.turbo.max;
      const button = turbo.current;
      if (button) {
        button.style.setProperty("--fill", fill.toFixed(3));
        const state = active ? (sim.turbo < CONFIG.turbo.warning ? "ending" : "active") : fill >= 1 ? "ready" : "charging";
        if (button.dataset.state !== state) {
          button.dataset.state = state;
          button.setAttribute("aria-label", state === "ready" ? "Activate Turbo" : `Turbo ${state}`);
        }
      }
      if (root.current) root.current.dataset.turbo = String(active);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  useEffect(() => {
    let id = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = engine.subscribe((events) => {
      for (const e of events) {
        const text = TOASTS[e.type]?.(e);
        if (!text) continue;
        setToast({ id: ++id, text });
        clearTimeout(timer);
        timer = setTimeout(() => setToast(null), 900);
      }
    });
    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, [engine]);

  // The first three rows teach one move each; name it just before it is needed.
  useEffect(() => {
    if (!novice) return;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const timer = setInterval(() => {
      const { sim } = engine;
      const step = sim.track.route.find((r) => r.to > sim.d);
      if (!step || sim.d > 130 || step.d - sim.d > 34) return setHint(null);
      if (step.action === "jump") setHint(touch ? "Swipe up to jump" : "↑ or Space to jump");
      else if (step.action === "slide") setHint(touch ? "Swipe down to slide" : "↓ to slide");
      else if (step.lane !== sim.lane) setHint(touch ? (step.lane < sim.lane ? "Swipe left" : "Swipe right") : step.lane < sim.lane ? "← to change lane" : "→ to change lane");
      else setHint(null);
    }, 80);
    return () => clearInterval(timer);
  }, [engine, novice]);

  return (
    <div ref={root} className="tsg-hud" data-testid="hud">
      <div className="tsg-speedlines" aria-hidden="true" />
      <div className="tsg-hud-top">
        <div>
          <div className="flex items-center gap-2">
            <span ref={score} data-testid="score" className="tsg-hud-score">0</span>
            <span ref={multiplier} data-testid="multiplier" className="tsg-hud-mult">×1</span>
          </div>
          <div className="tsg-hud-row">
            <span ref={distance} data-testid="distance">0 m</span>
            <span className="flex items-center gap-1.5"><CoinIcon index={coinIndex} /><span ref={coins} data-testid="coins">0</span></span>
          </div>
        </div>
        <div className="tsg-stage">
          <span ref={level} data-testid="level" />
          <progress ref={progress} max="1" aria-label="Level progress" />
        </div>
        <button type="button" className="tsg-icon pointer-events-auto" data-testid="pause" aria-label="Pause" onClick={() => engine.pause()}>
          <Icon name="pause" />
        </button>
      </div>
      {toast && <div key={toast.id} className="tsg-toast">{toast.text}</div>}
      {hint && <div className="tsg-hint" data-testid="hint">{hint}</div>}
      <button
        ref={turbo}
        type="button"
        data-testid="turbo"
        className="tsg-turbo"
        // pointerdown, not click: the boost must land the instant it is pressed.
        onPointerDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          engine.input("turbo");
        }}
      >
        <span className="tsg-turbo-ring" />
        <ShellMark className="tsg-turbo-mark" />
        <span className="tsg-turbo-label">Turbo</span>
      </button>
    </div>
  );
}
