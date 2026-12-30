import type { Replay, RunSummary } from "../core/replay";

/**
 * Boundary for an online leaderboard. NOT IMPLEMENTED: no backend or credentials
 * exist, so the game shows local records only and says so on screen.
 *
 * Contract for whoever implements it:
 *  - the client submits a Replay, never a score;
 *  - the server runs `verifyReplay` (src/turbo-shell/core has no browser imports,
 *    so it runs unchanged in a Vercel function or Supabase Edge Function) and
 *    stores the score *it* computed;
 *  - submissions are rate-limited per identity and rejected on SIM_VERSION mismatch.
 */
export type Period = "daily" | "weekly" | "all";

export interface OnlineEntry extends RunSummary {
  player: string;
  rank: number;
  at: string;
}

export interface OnlineLeaderboard {
  top(period: Period, limit: number): Promise<OnlineEntry[]>;
  submit(replay: Replay, player: { name: string; wallet?: string }): Promise<{ rank: number }>;
}

/** null = not configured. The UI must treat null as "local only". */
export const onlineLeaderboard: OnlineLeaderboard | null = null;
