/** The only place environment variables are read. All are optional and public. */
export const GAME_URL = process.env.NEXT_PUBLIC_GAME_URL?.replace(/\/$/, "") || null;
export const X_HANDLE = process.env.NEXT_PUBLIC_X_HANDLE?.replace(/^@/, "") || null;

/** The configured public URL, or the address the player is actually on. Never a made-up one. */
export function gameUrl(): string {
  if (GAME_URL) return GAME_URL;
  if (typeof window === "undefined") return "";
  return window.location.origin + window.location.pathname;
}
