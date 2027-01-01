import type { FinishedRun } from "../state/store";
import { runTag, scoreLine } from "../integrations/xShare";
import { gameUrl, X_HANDLE } from "../integrations/config";

export function shareText(run: Pick<FinishedRun, "score" | "distance">): string {
  return `${scoreLine(run)} Slow by nature. Fast by choice. Beat me:`;
}

/** Opens X's composer; the player reviews and posts it themselves. */
export function xIntentUrl(run: Pick<FinishedRun, "score" | "distance">, fingerprint: string): string {
  const params = new URLSearchParams({ text: `${scoreLine(run)} ${runTag(fingerprint)}. Beat me:`, url: gameUrl() });
  if (X_HANDLE) params.set("via", X_HANDLE);
  return `https://x.com/intent/post?${params}`;
}

const W = 1200, H = 675;

/** Draws a 1200×675 card over the final gameplay frame. */
export async function drawScoreCard(frame: HTMLCanvasElement, run: FinishedRun): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d");
  if (!c) return null;
  const k = Math.max(W / frame.width, H / frame.height), w = frame.width * k, h = frame.height * k;
  // Copy before the first await: a WebGL canvas is blank again once its frame is presented.
  c.drawImage(frame, (W - w) / 2, (H - h) / 2, w, h);
  await document.fonts?.load?.('80px "Titan One"').catch(() => undefined);

  const display = '"Titan One", system-ui, sans-serif', body = '"Outfit Variable", system-ui, sans-serif';
  // Ink-outlined panel, same construction as the in-game cards.
  const panel = (x: number, y: number, pw: number, ph: number, r: number, fill: string, line = 8) => {
    c.beginPath();
    c.roundRect(x, y, pw, ph, r);
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = line;
    c.strokeStyle = "#0b0f0d";
    c.stroke();
  };
  const text = (s: string, x: number, y: number, size: number, fill: string, stroke = 0, font = display, align: CanvasTextAlign = "left") => {
    c.font = `${font === body ? "700 " : ""}${size}px ${font}`;
    c.textAlign = align;
    c.lineJoin = "round";
    if (stroke) {
      c.lineWidth = stroke;
      c.strokeStyle = "#0b0f0d";
      c.strokeText(s, x, y);
    }
    c.fillStyle = fill;
    c.fillText(s, x, y);
  };
  text("LIL TURTLE", 52, 96, 58, "#b1d495", 18);
  text("TURBO SHELL", 52, 164, 72, "#ffb23e", 20);
  panel(52, 392, 560, 231, 32, "#fdf6e3");
  text("SCORE", 88, 446, 26, "#6b4a22", 0, body);
  text(run.score.toLocaleString("en-US"), 84, 540, 100, "#0b0f0d");
  text(`${run.distance.toLocaleString("en-US")} m    ${run.coins.toLocaleString("en-US")} coins    best x${run.bestMultiplier}`, 88, 592, 28, "#257a5c", 0, body);
  if (run.isBest) {
    panel(322, 362, 252, 62, 31, "#ff4242", 7);
    text("NEW BEST", 448, 405, 32, "#ffffff", 0, display, "center");
  }
  text(gameUrl().replace(/^https?:\/\//, ""), W - 48, H - 40, 30, "#ffffff", 10, body, "right");
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API is blocked in some embeds; fall back to a selection copy.
    const area = document.createElement("textarea");
    area.value = text;
    area.style.cssText = "position:fixed;opacity:0";
    document.body.append(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

export function canShareFile(file: File): boolean {
  return typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
}
