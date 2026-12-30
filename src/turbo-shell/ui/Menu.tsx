"use client";

import type { Engine } from "../engine";
import { CHARACTERS } from "../render/characters";
import { useGame } from "../state/store";
import { Button, Icon, Logo } from "./primitives";

export function Menu({ engine, homeHref }: { engine: Engine; homeHref?: string }) {
  const ready = useGame((s) => s.ready);
  const character = useGame((s) => s.character);
  const best = useGame((s) => s.records[0]?.score ?? 0);
  const { setCharacter, setPanel } = useGame.getState();
  return (
    <div className="tsg-menu">
      <div className="tsg-menu-head">
        <Logo />
        <p className="tsg-tagline">Slow by nature. Fast by choice.</p>
      </div>
      <div className="tsg-menu-body">
        <div role="radiogroup" aria-label="Choose your turtle" className="flex gap-3">
          {CHARACTERS.map((c) => (
            <button key={c.id} type="button" role="radio" aria-checked={c.id === character} data-testid={`character-${c.id}`} onClick={() => setCharacter(c.id)} className="tsg-pick" style={{ "--pick": c.backdrop } as React.CSSProperties}>
              <Hat id={c.id} />
              <span className="tsg-display text-xl leading-none">{c.name}</span>
            </button>
          ))}
        </div>
        <Button tone="go" data-testid="play" disabled={!ready} onClick={() => engine.start()} className="tsg-btn-big w-full">
          {ready ? "Play" : "Growing jungle…"}
        </Button>
        <div className="flex gap-3">
          <Button className="flex-1" data-testid="open-leaderboard" onClick={() => setPanel("leaderboard")}>
            <Icon name="trophy" /> <span className="tabular-nums">{best > 0 ? best.toLocaleString("en-US") : "Scores"}</span>
          </Button>
          <Button data-testid="open-settings" onClick={() => setPanel("settings")} aria-label="Settings">
            <Icon name="gear" />
          </Button>
          {homeHref && (
            <a className="tsg-btn tsg-btn-plain" href={homeHref} aria-label="Back to the Lil Turtle website">
              <Icon name="back" />
            </a>
          )}
        </div>
        <p className="tsg-keys" aria-label="Controls">
          <span className="tsg-if-mouse"><kbd>←</kbd><kbd>→</kbd> move <kbd>↑</kbd> jump <kbd>↓</kbd> slide <kbd>Shift</kbd> Turbo</span>
          <span className="tsg-if-touch">Swipe to move, jump and slide</span>
        </p>
      </div>
    </div>
  );
}

/** Flat hat icons in the style of the portraits. */
function Hat({ id }: { id: string }) {
  const ink = { stroke: "#0b0f0d", strokeWidth: 5, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 120 80" className="h-14 w-full" aria-hidden="true">
      {id === "wizard" ? (
        <>
          <path {...ink} fill="#8c6cab" d="M34 55C38 34 48 16 64 9c10-4 22-2 28 9l5 12-14-7c-2 10 3 22 6 32Z" />
          <path {...ink} fill="#e59d43" d="M33 46q28-9 54 0l3 12H30Z" />
          <path {...ink} fill="#6a4d92" d="M6 44q8 13 26 13 28-5 56 0 18 0 26-13 2 16-14 25-40 12-80 0Q4 60 6 44Z" />
          <path {...ink} fill="#ffcb52" d="M60 37l9 14-9 14-9-14Z" />
        </>
      ) : (
        <>
          <path {...ink} fill="#25272d" d="M26 56C22 22 38 7 60 7s38 15 34 49Z" />
          <path fill="#dde3ec" d="M67 17q14 2 17 17-15 0-17-17Z" />
          <path {...ink} fill="#8b9194" d="M25 45q35-9 70 0v12H25Z" />
          <path {...ink} fill="#25272d" d="M5 55q-2-9 10-7 45 14 90 0 12-2 10 7-4 14-55 14T5 55Z" />
        </>
      )}
    </svg>
  );
}
