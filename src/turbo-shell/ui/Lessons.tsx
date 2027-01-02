import { useEffect, useRef, useState } from "react";
import { attachInput } from "../input";
import type { Action } from "../core/types";
import { useGame } from "../state/store";
import { Button, Dialog, ShellMark } from "./primitives";

const steps = [
  ["left", "Change lane", "Move around rocks.", "←", "Swipe left"],
  ["jump", "Jump", "Clear a log with a short jump.", "↑", "Swipe up"],
  ["slide", "Slide", "Duck under a branch.", "↓", "Swipe down"],
  ["turbo", "Turbo", "Collect energy until the shell fills. Rocks still block you.", "Shift", "Tap the shell"],
  ["jump", "Climb", "In flight, rise above orange gates.", "↑", "Swipe up"],
  ["slide", "Dive", "Fly below blue gates. The plane returns to centre height.", "↓", "Swipe down"],
] as const;

export function Lessons() {
  const [index, setIndex] = useState(0);
  const pad = useRef<HTMLDivElement>(null);
  const close = () => useGame.getState().setPanel(null);
  const accept = (action: Action) => setIndex(i => steps[i]?.[0] === action ? i+1 : i);
  useEffect(() => {
    if (!pad.current) return;
    return attachInput(pad.current, {
      active: () => useGame.getState().panel === "lessons",
      action: accept,
      togglePause: () => {}, // Game already handles Escape.
    });
  }, []);
  const step = steps[index];
  return <Dialog title="Riding lessons" onClose={close}>
    <div className="grid gap-4 text-center">
      <div aria-live="polite">
        <p className="font-bold">{index >= steps.length ? "Ready to ride!" :
          (index < 4 ? "Ground" : "Flight") + " · " + (index+1) + " / " + steps.length}</p>
        <h3 className="tsg-display text-2xl">{step?.[1] ?? "All six moves complete"}</h3>
        <p>{step?.[2] ?? "Start a full run from Palm Bay or try flight practice at L6."}</p>
      </div>
      <div className="tsg-lesson-pad" data-testid="lesson-pad" ref={pad} hidden={!step}>
        {step && <>
          {step[0] === "turbo" && <button type="button" aria-label="Activate Turbo" onClick={()=>accept("turbo")}>
            <ShellMark className="size-16"/>
          </button>}
          <span className="tsg-if-mouse">Press {step[3]}</span>
          <span className="tsg-if-touch">{step[4]}</span>
        </>}
      </div>
      <Button data-autofocus onClick={close}>Back to menu</Button>
    </div>
  </Dialog>;
}
