import type { Replay, RunSummary } from "../core/replay";

export async function runFingerprint({ seed, ticks, inputs }: Replay): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify([seed, ticks, inputs]));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export function scoreLine(run: Pick<RunSummary, "score" | "distance">) {
  return `I scored ${run.score.toLocaleString("en-US")} and rode ${run.distance.toLocaleString("en-US")} m as Lil Turtle in Turbo Shell.`;
}

export function runTag(id: string) {
  return "Run " + id.slice(0, 16);
}

// Only the numeric post ID leaves the browser. Discard tracking parameters.
export function xPostId(link: string): string | undefined {
  return /^https:\/\/(?:(?:www|mobile)\.)?(?:x|twitter)\.com\/(?:\w{1,15}|i\/web)\/status\/([1-9]\d{0,19})\/?(?:[?#].*)?$/i.exec(link.trim())?.[1];
}
