import type { CharacterId } from "../render/characters";
import type { Replay } from "../core/replay";

export interface Entry {
  player: string;
  character: CharacterId;
  distance: number;
  score: number;
}

export const leaderboardPath = "/api/turbo-shell/scores";

export async function postRun(player: string, character: CharacterId, replay: Replay): Promise<number | null> {
  const response = await fetch(leaderboardPath, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ player, character, replay }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Submission failed");
  return (await response.json()).rank;
}
