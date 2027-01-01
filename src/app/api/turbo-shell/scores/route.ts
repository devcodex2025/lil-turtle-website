import { runFingerprint } from "@/turbo-shell/integrations/xShare";
import { verifyPost } from "./verifyPost";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { SIM_VERSION } from "@/turbo-shell/core/config";
import { verifyReplay } from "@/turbo-shell/core/replay";
import type { Entry } from "@/turbo-shell/integrations/leaderboard";
import { isCharacterId } from "@/turbo-shell/render/characters";

export const runtime = "nodejs";
type RecordRow = Entry & { id: string };
const key = "turbo-shell-v" + SIM_VERSION;
const limit = 20;
const attempts = new Map<string, { count: number; until: number }>();

function allowed(request: Request) {
  const client = request.headers.get("x-real-ip") ?? "local";
  const now = Date.now();
  for (const [ip, rate] of attempts) if (rate.until <= now) attempts.delete(ip);
  const rate = attempts.get(client) ?? { count: 0, until: now+60000 };
  if (attempts.size >= 4096 && !attempts.has(client)) return false;
  attempts.set(client,rate);
  return ++rate.count <= 12;
}

function ranked(rows: RecordRow[], entry: RecordRow) {
  if (rows.some(r => r.id === entry.id)) return rows;
  return [...rows,entry].sort((a,b) => b.score-a.score || b.distance-a.distance).slice(0,limit);
}

// One Node server can update a small local board synchronously. On serverless
// deployments use a shared Redis REST endpoint with atomic compare-and-set.
async function board(entry?: RecordRow): Promise<RecordRow[]> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url && !token && !process.env.VERCEL) {
    const dir = process.env.TURBO_SHELL_DATA_DIR || join(process.cwd(),"tmp","scores");
    const path = join(dir,key+".json");
    const rows: RecordRow[] = existsSync(path) ? JSON.parse(readFileSync(path,"utf8")) : [];
    if (!entry) return rows;
    const updated = ranked(rows,entry);
    mkdirSync(dir,{recursive:true});
    writeFileSync(path+".tmp",JSON.stringify(updated));
    renameSync(path+".tmp",path);
    return updated;
  }
  if (!url || !token) throw new Error("Leaderboard storage unavailable");
  async function redis(command: string[]) {
    const response = await fetch(url!, {
      method:"POST", cache:"no-store", signal:AbortSignal.timeout(3000),
      headers:{ Authorization:"Bearer "+token, "Content-Type":"application/json" },
      body:JSON.stringify(command),
    });
    if (!response.ok) throw new Error("Redis unavailable");
    const data = await response.json();
    if (data.error) throw new Error("Storage error");
    return data.result;
  }
  const compareAndSet = "if (redis.call('GET',KEYS[1]) or '[]') ~= ARGV[1] then return 0 end redis.call('SET',KEYS[1],ARGV[2]) return 1";
  for (let retry=0; retry<4; retry++) {
    const raw = await redis(["GET",key]) ?? "[]";
    const rows: RecordRow[] = JSON.parse(raw);
    if (!entry) return rows;
    const next = ranked(rows,entry);
    if (await redis(["EVAL",compareAndSet,"1",key,raw,JSON.stringify(next)])) return next;
  }
  throw new Error("Board busy");
}

const error = (status: number) => Response.json({error:status},{status});
export async function GET() {
  try {
    const entries = (await board()).map(({player,character,distance,score}) => ({player,character,distance,score}));
    return Response.json(entries,{headers:{"Cache-Control":"no-store"}});
  } catch { return error(503); }
}

export async function POST(request: Request) {
  if (!allowed(request)) return error(429);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return error(415);
  const maxBytes = 256000;
  if (Number(request.headers.get("content-length")) > maxBytes) return error(413);
  let data;
  try {
    const reader = request.body?.getReader();
    if (!reader) return error(400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel(); return error(413); }
      chunks.push(value);
    }
    data = JSON.parse(Buffer.concat(chunks).toString());
  } catch { return error(400); }
  const player = typeof data?.player === "string" ? data.player.trim() : "";
  if (!/^[\p{L}\p{N}_ -]{1,16}$/u.test(player) || !isCharacterId(data.character)) return error(400);
  const { replay, postId } = data;
  if (typeof postId !== "string" || !/^[1-9]\d{0,19}$/.test(postId)) return error(400);
  const result = verifyReplay(replay);
  if (!result.ok) return error(400);
  const { distance,score } = result.summary;
  const id = await runFingerprint(replay);
  try {
    if (!await verifyPost(postId, result.summary, id)) return error(422);
  } catch { return error(502); }
  try {
    const rows = await board({player,character:data.character,score,distance,id});
    const rank = rows.findIndex(row => row.id === id)+1;
    return Response.json({rank:rank || null});
  } catch { return error(503); }
}
