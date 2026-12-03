// RATE LIMITS (anti-fraud, owner 2026-11-29): how often one network (IP) or one signed-in account may create tables,
// join, claim a box or look up PINs. Counted in the database (rl_hit, migration 0009) so every server copy shares the
// count. Generous on purpose: a whole hostel can share one IP. If the database can't answer, the request goes through
// (a hiccup must not lock players out). Moves are limited per seat in memory (actLimit): cheap, and the rules already
// refuse anything illegal.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { HttpError } from "./game";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
let sb: SupabaseClient | null = url && service ? createClient(url, service, { auth: { persistSession: false } }) : null;
/** tests swap in a fake (or null = no limits) */
export const setLimitsClient = (c: SupabaseClient | null) => { sb = c; };

type Rule = { by: "ip" | "user"; max: number; secs: number };
export const RULES: Record<"create" | "join" | "account" | "redeem" | "pin" | "code", Rule[]> = {
  create: [{ by: "ip", max: 60, secs: 3600 }, { by: "user", max: 20, secs: 3600 }],
  join: [{ by: "ip", max: 300, secs: 3600 }],
  account: [{ by: "ip", max: 300, secs: 3600 }],
  redeem: [{ by: "user", max: 5, secs: 3600 }, { by: "ip", max: 20, secs: 3600 }],
  pin: [{ by: "ip", max: 60, secs: 600 }],
  // sign-in codes by email: "user" here = the email address (no account yet), so nobody can flood one inbox
  code: [{ by: "user", max: 5, secs: 900 }, { by: "ip", max: 30, secs: 3600 }],
};

/** the caller's network address as Vercel sees it */
export function ipOf(req: Request): string {
  return req.headers.get("x-real-ip")?.trim() || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

/** throws 429 when this IP / account has done `what` too often in the window */
export async function limit(req: Request, what: keyof typeof RULES, userId?: string | null): Promise<void> {
  if (!sb) return;
  for (const r of RULES[what]) {
    const who = r.by === "ip" ? ipOf(req) : userId;
    if (!who) continue;
    const { data, error } = await sb.rpc("rl_hit", { p_key: `${what}:${r.by}:${who}`, p_window_secs: r.secs, p_max: r.max });
    if (error) { console.error("rl_hit", what, error.message); return; }
    if (data === false) throw new HttpError(429, "Too many tries. Wait a few minutes and try again.");
  }
}

/** moves: at most 10 a second per seat (per server copy) */
const recent = new Map<string, { at: number; n: number }>();
export function actLimit(token: string | null): void {
  if (!token) return;
  const now = Date.now(), w = recent.get(token);
  if (!w || now - w.at >= 1000) { recent.set(token, { at: now, n: 1 }); if (recent.size > 5000) recent.clear(); return; }
  if (++w.n > 10) throw new HttpError(429, "Slow down");
}

/** old windows out of the table, at most once an hour (called by the sweep) */
let lastClean = 0;
export async function cleanLimits(now = Date.now()): Promise<number> {
  if (!sb || now - lastClean < 3600_000) return 0;
  lastClean = now;
  const { count } = await sb.from("rl_hits").delete({ count: "exact" }).lt("window_start", new Date(now - 86_400_000).toISOString());
  return count ?? 0;
}
