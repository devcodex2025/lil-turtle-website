import type { RunSummary } from "@/turbo-shell/core/replay";
import { runTag, scoreLine, xPostId } from "@/turbo-shell/integrations/xShare";

export async function verifyPost(postId: string, run: RunSummary, fingerprint: string) {
  const params = new URLSearchParams({
    url: "https://x.com/i/status/" + postId,
    omit_script: "true", hide_thread: "true", dnt: "true",
  });
  const response = await fetch("https://publish.x.com/oembed?" + params, {
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
  });
  if ([400, 403, 404].includes(response.status)) return false;
  if (!response.ok) throw new Error("X unavailable");
  const { url, html } = await response.json();
  if (typeof url !== "string" || xPostId(url) !== postId || typeof html !== "string") return false;
  // Only inspect the post body, excluding author names, attribution and link attributes.
  const body = /<p\b[^>]*>([\s\S]*?)<\/p>/i.exec(html)?.[1].replace(/<[^>]*>/g, "").replace(/\s+/g, " ");
  return !!body && body.includes(scoreLine(run)) && body.includes(runTag(fingerprint));
}
