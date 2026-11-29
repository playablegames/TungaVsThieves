// PLAY TO PAY (owner 2026-11-29, slim test). Signed-in players (Google, optional) earn points for a win at a table
// with >= 4 real signed-in players. The ledger + rules live in Supabase (migration 0006); this file only
//   1. turns a phone's Supabase access token into a user id (never trusted from the body), and
//   2. reports a finished table to pp_award (which re-checks the 4-player rule and pays each result once).
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { GameRow } from "./store";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
let sb: SupabaseClient | null = url && service ? createClient(url, service, { auth: { persistSession: false } }) : null;
/** tests swap in a fake */
export const setPointsClient = (c: SupabaseClient | null) => { sb = c; };

export const MIN_REAL = 4;

/** the signed-in user behind `Authorization: Bearer <access token>`, or null (guests play as before) */
export async function userOf(req: Request): Promise<{ id: string; email: string } | null> {
  const h = req.headers.get("authorization");
  const jwt = h?.startsWith("Bearer ") ? h.slice(7).trim() : "";
  if (!jwt || !sb) return null;
  const { data, error } = await sb.auth.getUser(jwt);
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? "" };
}

/** Who earns at a finished table. Bots and players a stand-in covered at the end don't count; one account = one seat. */
export function tableResult(row: GameRow): { real: number; winners: string[] } | null {
  const s = row.state;
  if (row.status !== "over" || !s || s.phase.kind !== "over") return null;
  const winner = s.phase.winner;
  const counted = new Map<string, number>(); // uid -> seat (first seat only)
  row.lobby.forEach((p, seat) => { if (p.uid && !p.bot && !p.away && !counted.has(p.uid)) counted.set(p.uid, seat); });
  const winners = [...counted].filter(([, seat]) => s.players[seat]?.side === winner).map(([uid]) => uid);
  return { real: counted.size, winners };
}

/** called once when a table ends; pp_award is idempotent, so a retry never pays twice */
export async function awardTable(row: GameRow): Promise<number> {
  const r = tableResult(row);
  if (!r || r.real < MIN_REAL || !r.winners.length || !sb) return 0;
  // a blip at the moment the game ends must not lose the points: 3 tries (pp_award is safe to repeat)
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await sb.rpc("pp_award", { p_game: "tunga", p_code: row.code, p_real: r.real, p_winners: r.winners });
    if (!error) return Number(data) || 0;
    console.error("pp_award", row.code, attempt, error.message);
    await new Promise((ok) => setTimeout(ok, 500 * (attempt + 1)));
  }
  return 0;
}

/** won = this account already has its one free box (owner: one per person) · ended = all boxes of the test are taken */
export type Points = { signedIn: true; email: string; points: number; goal: number; won: boolean; ended: boolean }
  | { signedIn: false; ended: boolean };

/** the home screen line + sheet */
export async function pointsOf(user: { id: string; email: string } | null): Promise<Points> {
  if (!sb) return { signedIn: false, ended: true };
  if (!user) {
    const { data } = await sb.rpc("pp_open");
    return { signedIn: false, ended: data === false };
  }
  const { data, error } = await sb.rpc("pp_status", { p_user: user.id });
  if (error || !data) return { signedIn: false, ended: true };
  const d = data as { points: number; goal: number; won: boolean; ended: boolean };
  return { signedIn: true, email: user.email, points: d.points, goal: d.goal, won: d.won, ended: d.ended };
}

/** signed in after sitting down: tie the account to the seat (once; never moves a seat to another account) */
export function claimSeat(row: GameRow, seat: number, uid: string): GameRow {
  const p = row.lobby[seat];
  if (p && !p.bot && !p.uid && !row.lobby.some((q) => q.uid === uid)) p.uid = uid;
  return row;
}
