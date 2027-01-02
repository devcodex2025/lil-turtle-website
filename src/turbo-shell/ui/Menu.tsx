"use client";

import { Garage } from "./Garage";
import { Goals } from "./Goals";

import { Lessons } from "./Lessons";
import { Wardrobe } from "./Wardrobe";
import Image from "next/image";
import { LEVELS, RIDE_LABEL } from "../core/levels";
import type { Engine } from "../engine";
import { CHARACTERS, characterById } from "../render/characters";
import { useGame } from "../state/store";
import { Button, Dialog, Icon, Logo } from "./primitives";

export function Menu({ engine, homeHref }: { engine: Engine; homeHref?: string }) {
  const editing = useGame(s=>s.editingOutfit);
  const preview = useGame(s=>s.preview);
  const course = LEVELS[preview];
  const climbing = course.location === "peaks";
  const racing = course.ride === "car";
  const wizard = course.ride === "cape";
  const diving = course.ride === "sub";
  const flight = course.ride === "plane" || wizard || diving;
  const best = useGame(s => s.records[0]?.score ?? 0);
  const setPanel = useGame(s => s.setPanel);
  const lessons = useGame(s=>s.panel === "lessons");
  const showRiders = useGame(s => s.panel === "riders");
  const ready = useGame((s) => s.ready);
  const character = useGame((s) => s.character);
  const index = CHARACTERS.findIndex(c => c.id === character);
  const selected = characterById(character);
  const setCharacter = useGame(s => s.setCharacter);
  const cycle = (delta: number) => setCharacter(CHARACTERS[((index < 0 && delta < 0 ? 0 : index) + delta + CHARACTERS.length) % CHARACTERS.length].id);
  return (
    <>
      {lessons && <Lessons />}
      <header className="tsg-nav">
        <a href={homeHref ?? "/"} aria-label="Back to the Lil Turtle website">
          <Icon name="back" /><Image src="/apple-touch-icon.png" alt="" width={42} height={42} unoptimized />Lil Turtle
        </a>
        <button type="button" data-testid="open-leaderboard" onClick={() => setPanel("leaderboard")}>
          <Icon name="trophy" /> Leaderboard
        </button>
        <button type="button" data-testid="open-settings" onClick={() => setPanel("settings")} aria-label="Settings">
          <Icon name="gear" />
        </button>
      </header>
      {!editing && <div className="tsg-intro">
        <Logo />
        <p>{climbing ? "Run to the right. Jump from the gold edges and follow the coins over the ravines." : diving ? "Pilot your mini sub through Azure Reef. Rise over coral and dive below rock arches." : racing ? "Pick a car for Dash. Steer around walls and jump over tires on the Apex Park circuit." : wizard ? "Fly over the city as Sky Wizard. Your regular rider returns on the other courses." : course.location === "noel"
          ? "Celebrate Christmas and New Year on the snowy slopes of Noel Village. Every rider gets a Santa outfit here!"
          : `Pick a rider and clear all ${LEVELS.length} levels to unlock Endless.`}</p>
      </div>}
      {!editing && !wizard && !racing && <button type="button" className="tsg-customize" onClick={()=>useGame.setState({editingOutfit:true})}>
        <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 6l4 4M3 21l5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L4 16Z"/>
        </svg>Customize
      </button>}
      {racing && <div className="tsg-preview"><Garage /></div>}
      {!wizard && !racing && <div className="tsg-preview">
        <div className="tsg-picker">
          <Button aria-label="Previous rider" onClick={() => cycle(-1)}><Icon name="back" /></Button>
          <Button onClick={() => setPanel("riders")} aria-label={`Choose rider, ${selected.name}`}>
            <Image src={selected.portrait} alt="" width={46} height={46} unoptimized className="rounded-xl" />
            <span>{selected.name}<small>Change rider</small></span>
          </Button>
          <Button aria-label="Next rider" onClick={() => cycle(1)}><span className="rotate-180"><Icon name="back" /></span></Button>
        </div>
      </div>}
      {showRiders && <Dialog wide title="Choose your rider" onClose={() => setPanel(null)}>
          <div className="tsg-roster">
            {CHARACTERS.map(c => (
              <button type="button" key={c.id} data-autofocus={c.id === character || undefined} aria-pressed={c.id === character}
                data-testid={`character-${c.id}`} onClick={() => { setCharacter(c.id); setPanel(null); }}>
                <Image width={104} height={104} src={c.portrait} unoptimized alt="" />{c.name}
              </button>
            ))}
          </div>
        </Dialog>}
      {editing ? <Wardrobe close={()=>useGame.setState({editingOutfit:false})} /> : <div className="tsg-start">
        <p className="tsg-mode" aria-live="polite">Preview · {course.name}</p>
        <Button tone="go" data-testid="play" disabled={!ready} onClick={() => engine.start()} className="tsg-btn-big w-full">
          {ready ? <><svg width="22" height="26" viewBox="0 0 22 26" aria-hidden="true"><path d="M1 3 Q1 0 4 2 L20 11 Q23 13 20 15 L4 24 Q1 26 1 23Z" fill="currentColor"/></svg>Full run · Palm Bay</> : "Loading course…"}
        </Button>
        {(climbing || racing || flight || course.location === "lagoon" || course.location === "noel") && (
          <>
            <Button className="mt-3 w-full" aria-describedby="practice-rule" disabled={!ready} onClick={() => engine.start(course)}>
              {climbing ? "Practice Cloud Peaks" : diving ? "Practice Azure Reef" : racing ? "Practice Apex Park" : wizard ? "Practice Skyline" : flight ? "Practice flight" : course.location === "noel" ? "Practice Noel Village" : "Practice lagoon"}
            </Button>
            <p className="tsg-mode" id="practice-rule">{racing && "← → Steer · ↑ Jump · "}{diving ? "↑ Rise · ↓ Dive · " : flight && "↑ Climb · ↓ Dive · "}Practice doesn’t count toward records.</p>
          </>
        )}
        <p className="tsg-keys" aria-label="Controls">
          <span className="tsg-if-mouse">{climbing ? "Auto-run · " : <><kbd>←</kbd><kbd>→</kbd> move </>}<kbd>↑</kbd> {diving ? "rise" : flight ? "climb" : "jump"} <kbd>↓</kbd> {racing ? "land" : flight ? "dive" : "slide"} <kbd>Shift</kbd> Turbo</span>
          <span className="tsg-if-touch">{climbing ? "Auto-run. Swipe up to jump." : diving ? "Swipe to steer, rise or dive." : racing ? "Swipe to steer, jump or land." : flight ? "Swipe to steer, climb or dive." : "Swipe to move, jump or slide."} Tap the shell for Turbo.</span>
        </p>
        <button className="tsg-lessons" type="button" onClick={()=>setPanel("lessons")}>Replay riding lessons</button>
      </div>}
      <section className="tsg-course" aria-label="Course map">
        <div><h2>Preview levels</h2><span>Personal best <b>{best.toLocaleString("en-US")}</b></span></div>
        <ol>{LEVELS.map((l,i) => (
          <li key={l.name} style={{"--stage":l.sky} as React.CSSProperties}>
            <button type="button" aria-pressed={preview === i} data-testid={`preview-${i+1}`}
              onClick={()=>useGame.setState({preview:i,editingOutfit:false})}>
              <b>{i+1}</b><span>{l.name}<small>{l.location==="peaks" ? "Side run" : RIDE_LABEL[l.ride]}</small></span>
            </button>
          </li>
        ))}</ol>
        <Goals />
      </section>
    </>
  );
}
