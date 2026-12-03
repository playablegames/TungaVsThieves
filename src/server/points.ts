// PLAY TO PAY (owner 2026-11-29, slim test). Signed-in players (Google, optional) earn points for a win at a table
// with >= MIN_REAL signed-in players (owner 2026-12-03: 1 = a win at a table of bots counts too). The ledger + rules live in Supabase (migration 0006); this file only
//   1. turns a phone's Supabase access token into a user id (never trusted from the body), and
//   2. reports a finished table to pp_award (which re-checks the 4-player rule and pays each result once).
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { GameRow } from "./store";
import { HttpError } from "./game";
import { addOfferAndRelease, createGiftOrder, lookupPin, release, type Address } from "./woo";
import { mailReport } from "./mail";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
let sb: SupabaseClient | null = url && service ? createClient(url, service, { auth: { persistSession: false } }) : null;
/** tests swap in a fake */
export const setPointsClient = (c: SupabaseClient | null) => { sb = c; };

export const MIN_REAL = 1; // owner 2026-12-03: "let bot wins count" (was 4 real signed-in players)
/** a counted player made at least this many moves themselves, and let at most this many timers run out */
export const MIN_OWN_MOVES = 3;
export const MAX_MISSED = 1;

/** the 3-month test window for the Terms page: starts_at + ends_at in pp_settings (set on launch day, 29 Nov 2026 -> 1 Mar 2027); null before launch */
export async function testWindow(): Promise<{ from: Date; to: Date } | null> {
  if (!sb) return null;
  const { data } = await sb.from("pp_settings").select("key, value").in("key", ["starts_at", "ends_at"]);
  const get = (k: string) => data?.find((r) => r.key === k)?.value;
  const end = get("ends_at");
  if (typeof end !== "string") return null;
  const to = new Date(end), start = get("starts_at");
  const from = typeof start === "string" ? new Date(start) : new Date(new Date(to).setMonth(to.getMonth() - 3));
  return Number.isNaN(to.getTime()) ? null : { from, to };
}

/** the signed-in user behind `Authorization: Bearer <access token>`, or null (guests play as before) */
export async function userOf(req: Request): Promise<{ id: string; email: string } | null> {
  const h = req.headers.get("authorization");
  const jwt = h?.startsWith("Bearer ") ? h.slice(7).trim() : "";
  if (!jwt || !sb) return null;
  const { data, error } = await sb.auth.getUser(jwt);
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? "" };
}

/** Who counts at a finished table: a signed-in person (not a bot, not covered by a stand-in at the end) who played
 *  the game themselves (MIN_OWN_MOVES, at most MAX_MISSED timers run out). One account = one seat.
 *  secs = from the deal to now: the database pays only real-length games (anti-fraud, owner 2026-11-29). */
export function tableResult(row: GameRow, now = Date.now()):
  { real: number; winners: string[]; players: { uid: string; won: boolean }[]; secs: number } | null {
  const s = row.state;
  if (row.status !== "over" || !s || s.phase.kind !== "over") return null;
  const winner = s.phase.winner;
  const counted = new Map<string, number>(); // uid -> seat (first seat only)
  row.lobby.forEach((p, seat) => {
    if (p.uid && !p.bot && !p.away && !counted.has(p.uid) && (p.moves ?? 0) >= MIN_OWN_MOVES && (p.missed ?? 0) <= MAX_MISSED) counted.set(p.uid, seat);
  });
  const players = [...counted].map(([uid, seat]) => ({ uid, won: s.players[seat]?.side === winner }));
  const secs = row.startedAt ? Math.max(0, Math.round((now - row.startedAt) / 1000)) : 0;
  return { real: counted.size, winners: players.filter((p) => p.won).map((p) => p.uid), players, secs };
}

/** called once when a table ends; pp_award_game is idempotent, so a retry never pays twice. Every counted table is
 *  recorded (won or lost) so the claim checks can see who plays with whom and how often they win. */
export async function awardTable(row: GameRow): Promise<number> {
  const r = tableResult(row);
  if (!r || r.real < MIN_REAL || !sb) return 0;
  // a blip at the moment the game ends must not lose the points: 3 tries (pp_award_game is safe to repeat)
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await sb.rpc("pp_award_game", { p_game: "tunga", p_code: row.code, p_players: r.players, p_secs: r.secs });
    if (!error) return Number(data) || 0;
    console.error("pp_award_game", row.code, attempt, error.message);
    await new Promise((ok) => setTimeout(ok, 500 * (attempt + 1)));
  }
  return 0;
}

/** won = this account already has its one free box (owner: one per person) · ended = test over (date or boxes)
 *  pending = box claimed, thank-you offer not answered yet (the sheet reopens on it) */
export type Offer = { product_id: number; name: string; price: number };
export type Points = { signedIn: true; email: string; points: number; goal: number; won: boolean; ended: boolean;
    pending: { id: number; order: number } | null; offer: Offer }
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
  const d = data as { points: number; goal: number; won: boolean; ended: boolean; pending: { id: number; order: number } | null; offer: Offer };
  return { signedIn: true, email: user.email, points: d.points, goal: d.goal, won: d.won, ended: d.ended, pending: d.pending, offer: d.offer };
}

const setting = async <T,>(key: string): Promise<T> => {
  const { data, error } = await sb!.from("pp_settings").select("value").eq("key", key).single();
  if (error) throw error;
  return data.value as T;
};

const REDEEM_ERRORS: Record<string, string> = {
  not_enough_points: "You need 500 points", already_won: "You already have your free box",
  test_full: "All the free boxes are taken", test_over: "The free box offer has ended",
  week_full: "This week's free boxes are taken — try again next week",
  already_sent_here: "A free box already went to this phone number or address",
};

/** the same address however it is typed: letters and digits only, plus the PIN */
export const addressKey = (address: string, pin: string) => `${address.toLowerCase().replace(/[^a-z0-9]/g, "")}|${pin}`;

/** ② SEND MY BALE: take the points, make the order (on hold until the offer is answered) */
export async function redeem(user: { id: string; email: string } | null, body: Record<string, unknown>) {
  if (!user || !sb) throw new HttpError(401, "Sign in first");
  const str = (k: string, max: number) => String(body[k] ?? "").trim().slice(0, max);
  const phone = str("phone", 20).replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  const a: Address = { name: str("name", 60), phone, address: str("address", 200), pin: str("pin", 6), city: "", state: "" };
  if (!/^[6-9]\d{9}$/.test(a.phone)) throw new HttpError(400, "Check the phone number");
  if (a.name.length < 2) throw new HttpError(400, "Type your full name");
  if (a.address.length < 8) throw new HttpError(400, "Type the full address");
  const place = await lookupPin(a.pin);
  if (!place) throw new HttpError(400, "Check the PIN code");
  Object.assign(a, place);

  const { data: claim, error } = await sb.rpc("pp_redeem_box", {
    p_user: user.id, p_product: "bale", p_phone: a.phone, p_address_key: addressKey(a.address, a.pin),
  });
  if (error) {
    const code = Object.keys(REDEEM_ERRORS).find((k) => error.message.includes(k));
    throw new HttpError(409, code ? REDEEM_ERRORS[code] : "Could not claim the box — try again");
  }
  const { id, held } = claim as { id: number; held: string[] };
  try {
    const gift = await setting<{ product_id: number }>("gift");
    const order = await createGiftOrder(a, user.email, Number(id), gift.product_id, held);
    const { error: e2 } = await sb.rpc("pp_settle", { p_id: id, p_status: "dispatched", p_woo_order: order.id });
    if (e2) console.error("pp_settle", id, e2.message);
    await mailReport(
      held.length ? `HOLD: Play to Pay box #${order.number} needs your OK` : `Play to Pay box claimed: order #${order.number}`,
      [`${user.email} claimed a free Bale box: WooCommerce order #${order.number}.`,
        `Ship to: ${a.name}, ${a.phone}, ${a.address}, ${a.city}, ${a.state} ${a.pin}`,
        "The winner may still add Tunga (cash on delivery) to the same parcel.",
        held.length
          ? `\nHELD by the fraud checks. It will NOT ship until you approve it:\n- ${held.join("\n- ")}\n\nTo approve: WooCommerce > Orders > #${order.number} > set status to Processing.\nTo refuse: set it to Cancelled.`
          : "\nIt ships by itself once the winner answers the offer (or after 30 minutes).",
        "\nStop all earning and claiming at once: in Supabase SQL run   update pp_settings set value = 'true' where key = 'paused';",
      ].join("\n")).catch(() => false);
    return { order: Number(order.number) || order.id };
  } catch (e) {
    console.error("gift order", id, e);
    await sb.rpc("pp_settle", { p_id: id, p_status: "cancelled" }); // points come back
    throw new HttpError(502, "Could not place the order — your points are safe, try again");
  }
}

/** ④ the thank-you offer, answered once: "tunga" adds it to the same parcel (cash on delivery), "none" ships the Bale */
export async function answerOffer(user: { id: string; email: string } | null, choice: unknown) {
  if (!user || !sb) throw new HttpError(401, "Sign in first");
  if (choice !== "tunga" && choice !== "none") throw new HttpError(400, "Bad choice");
  const { data } = await sb.rpc("pp_status", { p_user: user.id });
  const pending = (data as { pending: { id: number; order: number } | null } | null)?.pending;
  if (!pending) return { ok: true }; // already answered (or released): nothing to do
  const { data: first } = await sb.rpc("pp_offer_answer", { p_id: pending.id, p_user: user.id, p_choice: choice });
  if (!first) return { ok: true };
  const hold = await isHeld(pending.id);
  try {
    if (choice === "tunga") {
      const offer = await setting<Offer>("offer");
      await addOfferAndRelease(pending.order, offer.product_id, offer.price, hold);
    } else await release(pending.order, "none", hold);
  } catch (e) {
    console.error("offer answer", pending.id, choice, e);
    throw new HttpError(502, "Could not update the order — we'll sort it out and WhatsApp you");
  }
  return { ok: true };
}

/** a claim the fraud checks held stays on-hold in WooCommerce until the owner sets it to Processing */
async function isHeld(id: number): Promise<boolean> {
  const { data } = await sb!.from("pp_redemptions").select("held_reasons").eq("id", id).maybeSingle();
  return Boolean((data as { held_reasons: string[] | null } | null)?.held_reasons?.length);
}

/** a claimed box whose offer was never answered ships with the Bale only after 30 min (at most every 5 min) */
let lastRelease = 0;
export async function releaseStale(now = Date.now()) {
  if (!sb || now - lastRelease < 5 * 60_000) return 0;
  lastRelease = now;
  const { data } = await sb.from("pp_redemptions").select("id, woo_order_id, held_reasons")
    .is("offer_choice", null).not("woo_order_id", "is", null).neq("status", "cancelled")
    .lt("updated_at", new Date(now - 30 * 60_000).toISOString()).limit(20);
  let n = 0;
  for (const r of data ?? []) {
    const { data: first } = await sb.rpc("pp_offer_answer", { p_id: r.id, p_user: null, p_choice: "timeout" });
    if (!first) continue;
    try { await release(r.woo_order_id, "timeout", Boolean(r.held_reasons?.length)); n++; } catch (e) { console.error("release", r.id, e); }
  }
  return n;
}

/** signed in after sitting down: tie the account to the seat (once; never moves a seat to another account) */
export function claimSeat(row: GameRow, seat: number, uid: string): GameRow {
  const p = row.lobby[seat];
  if (p && !p.bot && !p.uid && !row.lobby.some((q) => q.uid === uid)) p.uid = uid;
  return row;
}
