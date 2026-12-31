"use client";

import Image from "next/image";
import { useState } from "react";
import type { Engine } from "../engine";
import { CHARACTERS } from "../render/characters";
import { useGame } from "../state/store";
import { Button, Dialog, Icon, Logo } from "./primitives";

export function Menu({ engine, homeHref }: { engine: Engine; homeHref?: string }) {
  const [open, setOpen] = useState(false);
  const ready = useGame((s) => s.ready);
  const character = useGame((s) => s.character);
  const index = Math.max(0, CHARACTERS.findIndex(c => c.id === character));
  const selected = CHARACTERS[index];
  const cycle = (delta: number) => setCharacter(CHARACTERS[(index + delta + CHARACTERS.length) % CHARACTERS.length].id);
  const best = useGame((s) => s.records[0]?.score ?? 0);
  const { setCharacter, setPanel } = useGame.getState();
  return (
    <div className="tsg-menu">
      <div className="tsg-menu-head">
        <Logo />
        <p className="tsg-tagline">Slow by nature. Fast by choice.</p>
      </div>
      <div className="tsg-menu-body">
        <div className="tsg-picker">
          <Button aria-label="Previous rider" onClick={() => cycle(-1)}><Icon name="back" /></Button>
          <Button onClick={() => setOpen(true)} aria-label={`Choose rider, ${selected.name}`}>
            <Image src={selected.portrait} alt="" width={46} height={46} unoptimized className="rounded-xl" />
            <span>{selected.name}<small>Change rider</small></span>
          </Button>
          <Button aria-label="Next rider" onClick={() => cycle(1)}><span className="rotate-180"><Icon name="back" /></span></Button>
        </div>
        {open && <Dialog wide title="Choose your rider" onClose={() => setOpen(false)}>
          <div className="tsg-roster">
            {CHARACTERS.map(c => (
              <button type="button" key={c.id} data-autofocus={c.id === character || undefined} aria-pressed={c.id === character}
                data-testid={`character-${c.id}`} onClick={() => { setCharacter(c.id); setOpen(false); }}>
                <Image width={104} height={104} src={c.portrait} unoptimized alt="" />{c.name}
              </button>
            ))}
          </div>
        </Dialog>}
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
