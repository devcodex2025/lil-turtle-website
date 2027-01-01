import type { CharacterId } from "../render/characters";
import type { Replay } from "../core/replay";

export interface Entry {
  player: string;
  character: CharacterId;
  distance: number;
  score: number;
}

export const leaderboardPath = "/api/turbo-shell/scores";

export class SubmissionError extends Error {}

export async function postRun(player: string, character: CharacterId, replay: Replay, postId: string): Promise<number | null> {
  const response = await fetch(leaderboardPath, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ player, character, replay, postId }),
    signal: AbortSignal.timeout(20000),
  });
  if (response.status === 422) throw new SubmissionError("Use the public X post for this ride. Keep the score and run code in the post.");
  if (response.status === 502) throw new SubmissionError("Could not reach X. Try again in a moment.");
  if (response.status === 503) throw new SubmissionError("Leaderboard offline. Try again later.");
  if (response.status === 429) throw new SubmissionError("Too many attempts. Try again in a minute.");
  if (!response.ok) throw new Error("Submission failed");
  return (await response.json()).rank;
}
