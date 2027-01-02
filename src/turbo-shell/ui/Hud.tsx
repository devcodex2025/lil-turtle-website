"use client";

import { useEffect, useRef, useState } from "react";
import { guidance } from "./guidance";
import { FINISH, FINISH_APPROACH, LEVELS, levelAt } from "../core/levels";
import { ENEMIES } from "../core/enemies";
import { COINS } from "../core/coins";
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
  break: e => e.detail === "enemy" ? `${ENEMIES[LEVELS[levelAt(e.d)].location]} defeated!` : "Smash!",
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
  const coinAmounts = useRef<(HTMLSpanElement | null)[]>([]);
  const [feedback, setFeedback] = useState("");
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const novice = useGame((s) => s.runs < 2);

  useEffect(() => {
    let raf = 0;
    let shownTotal = -1;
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
      write(distance.current, `${Math.floor(sim.d - (engine.practice?.start ?? 0)).toLocaleString("en-US")} m`);
      const index = levelAt(sim.d), stage = LEVELS[index];
      const remaining = Math.ceil(stage.end - sim.d);
      const finishing = remaining > 0 && remaining <= FINISH_APPROACH;
      const practice = engine.practice?.ride === "cape" ? "Skyline practice" : engine.practice?.ride === "plane" ? "Flight practice" : engine.practice?.location === "noel" ? "Noel Village practice" : "Lagoon practice";
      const label = engine.practice ? practice : sim.d >= FINISH ? "Endless" : `L${index+1} · ${stage.name}`;
      write(level.current, finishing ? `Finish · ${remaining} m` : label);
      level.current?.toggleAttribute("data-finishing", finishing);
      if (progress.current) {
        progress.current.value = (sim.d-stage.start)/(stage.end-stage.start);
        progress.current.toggleAttribute("hidden", sim.d >= FINISH);
      }
      if (shownTotal !== sim.coins) {
        shownTotal = sim.coins;
        write(coins.current, String(sim.coins));
        sim.coinCounts.forEach((count, i) => write(coinAmounts.current[i], String(count)));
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
      if (root.current) {
        root.current.dataset.turbo = String(active);
        root.current.dataset.flying = String(sim.flying);
      }
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, [engine]);

  useEffect(() => {
    let id = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let clearFeedback: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = engine.subscribe((events,sim) => {
      for (const e of events) {
        const actions:Partial<Record<GameEvent["type"],string>> = {
          jump:sim.flying?"Climb":"Jump", slide:sim.flying?"Dive":"Slide", land:"Landed",
          nearMiss:"Dodged", turboStart:"Turbo!", stun:"Stomp", death:"Impact",
        };
        if (actions[e.type]) {
          setFeedback(actions[e.type]!);
          clearTimeout(clearFeedback);
          clearFeedback = setTimeout(()=>setFeedback(""),450);
        }
        const text = TOASTS[e.type]?.(e);
        if (!text) continue;
        setToast({ id: ++id, text });
        clearTimeout(timer);
        timer = setTimeout(() => setToast(null), 900);
      }
    });
    return () => {
      unsubscribe();
      clearTimeout(clearFeedback);
      clearTimeout(timer);
    };
  }, [engine]);

  useEffect(() => {
    const touch = window.matchMedia("(pointer: coarse)").matches;
    const timer = setInterval(() => {
      setHint(guidance(engine.sim,novice && !engine.practice,touch));
    }, 50);
    return () => clearInterval(timer);
  }, [engine, novice]);

  return (
    <div ref={root} className="tsg-hud" data-testid="hud">
      <div className="tsg-speedlines" aria-hidden="true" />
      <div className="tsg-hud-top">
        <div className="tsg-hud-stats">
          <div className="flex items-center gap-2">
            <span ref={score} data-testid="score" className="tsg-hud-score">0</span>
            <span ref={multiplier} data-testid="multiplier" className="tsg-hud-mult">×1</span>
          </div>
          <div className="tsg-hud-row">
            <span ref={distance} data-testid="distance">0 m</span>
            <span>Coins <span ref={coins} data-testid="coins">0</span></span>
          </div>
        </div>
        <div className="tsg-stage">
          <span ref={level} data-testid="level" />
          <progress ref={progress} max="1" aria-label="Level progress" />
        </div>
        <button type="button" className="tsg-icon pointer-events-auto" data-testid="pause" aria-label="Pause" onClick={() => engine.pause()}>
          <Icon name="pause" />
        </button>
        <ul className="tsg-hud-coins" aria-label="Coins by type">
          {COINS.map((coin, i) => (
            <li key={coin.symbol}>
              <CoinIcon index={i} />
              <span ref={el => { coinAmounts.current[i] = el; }} data-testid={`coins-${coin.symbol}`}>0</span>
            </li>
          ))}
        </ul>
      </div>
      {feedback && <div className="tsg-feedback">{feedback}</div>}
      {toast && <div key={toast.id} className="tsg-toast">{toast.text}</div>}
      {hint && <div className="tsg-hint" role="status" data-testid="hint">{hint}</div>}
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
