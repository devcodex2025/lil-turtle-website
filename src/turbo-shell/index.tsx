"use client";

import dynamic from "next/dynamic";
import type { GameProps } from "./Game";

/** Three.js and the game load only on this route, and only in the browser. */
const Game = dynamic(() => import("./Game"), { ssr: false, loading: Loading });

function Loading() {
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 60, display: "grid", placeItems: "center", background: "#7fcfd0", color: "#0b0f0d", fontWeight: 700 }}>
      <p role="status">Loading Turbo Shell…</p>
    </div>
  );
}

export default function TurboShell(props: GameProps) {
  return <Game {...props} />;
}
