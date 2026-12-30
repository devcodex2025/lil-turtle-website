import type { Action } from "./core/types";

export const KEY_ACTIONS: Record<string, Action> = {
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  ArrowUp: "jump", KeyW: "jump", Space: "jump",
  ArrowDown: "slide", KeyS: "slide",
  ShiftLeft: "turbo", ShiftRight: "turbo",
};

/** Pixels a finger travels before it counts as a swipe. Short, because waiting for touchend feels laggy. */
export const SWIPE_DISTANCE = 26;

export function swipeAction(dx: number, dy: number): Action | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_DISTANCE) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? "left" : "right";
  return dy < 0 ? "jump" : "slide";
}

export interface InputHandlers {
  action(action: Action): void;
  togglePause(): void;
  /** Only while true are keys captured and touch gestures suppressed. */
  active(): boolean;
}

/** Keyboard on window, gestures on `surface`. Returns a cleanup function. */
export function attachInput(surface: HTMLElement, handlers: InputHandlers): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === "Escape" || e.code === "KeyP") {
      if (e.repeat) return;
      handlers.togglePause();
      return;
    }
    const action = KEY_ACTIONS[e.code];
    if (!action || !handlers.active()) return;
    e.preventDefault(); // stops Space and arrows scrolling the page
    if (!e.repeat) handlers.action(action);
  };

  // One swipe per finger-press segment: after it fires, the origin moves on, so
  // "left, then up" works without lifting the finger.
  const fingers = new Map<number, { x: number; y: number; last: Action | null }>();
  const onDown = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, last: null });
  };
  const onMove = (e: PointerEvent) => {
    const f = fingers.get(e.pointerId);
    if (!f || !handlers.active()) return;
    const action = swipeAction(e.clientX - f.x, e.clientY - f.y);
    if (!action) return;
    f.x = e.clientX;
    f.y = e.clientY;
    if (action !== f.last) handlers.action(action);
    f.last = action;
  };
  const onUp = (e: PointerEvent) => fingers.delete(e.pointerId);
  const onTouch = (e: TouchEvent) => {
    if (handlers.active() && e.cancelable) e.preventDefault();
  };

  window.addEventListener("keydown", onKey);
  surface.addEventListener("pointerdown", onDown);
  surface.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  surface.addEventListener("touchmove", onTouch, { passive: false });
  return () => {
    window.removeEventListener("keydown", onKey);
    surface.removeEventListener("pointerdown", onDown);
    surface.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    surface.removeEventListener("touchmove", onTouch);
  };
}
