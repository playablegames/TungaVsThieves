// THE STORY OF THE GAME (owner 2026-12-09: "It used to show the final trajectory of who was who and what happened in
// the game"). Pure: the events the end view carries (public + the secret results, never whispers) → plain lines, round by
// round: who was who at the deal, every card played and what it found, each Teer Kaman's call and result, Dal Badal's
// swaps, every vote-out, and where the two Stones travelled.
import type { TableView } from "@/server/game";

type Ev = TableView["events"][number];
export type Tone = "plain" | "good" | "bad" | "dal" | "stone" | "head";
export interface StoryLine { round: number; text: string; tone: Tone }

const STONE: Record<string, string> = { TUNGA_STONE: "the Tunga Stone", BHADRA_STONE: "the Bhadra Stone" };
const CARD_NAME: Record<string, string> = {
  FAISLA: "Faisla", TALASHI: "Talashi", KUNDLI: "Kundli", HERA_PHERI: "Hera Pheri", BHUKAMP: "Bhukamp", TEER_KAMAN: "Teer Kaman",
  DAL_BADAL: "Dal Badal", TUNGA_STONE: "Tunga Stone", BHADRA_STONE: "Bhadra Stone",
};
const cardName = (c: string) => CARD_NAME[c] ?? c;
const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}` : xs[0] ?? "nothing");

export function story(events: Ev[], names: string[]): StoryLine[] {
  const out: StoryLine[] = [];
  const nm = (x: unknown) => (typeof x === "number" ? names[x] ?? "?" : "?");
  const priv = (e: Ev) => (e.to === "all" ? null : e.to[0] ?? null);
  let round = 1;
  const push = (text: string, tone: Tone = "plain") => out.push({ round, text, tone });

  // who was who at the deal: the first role each seat was told
  const start: Record<number, string> = {};
  for (const e of events) {
    if (e.type === "round" || e.type === "play") break;
    const s = priv(e);
    if (e.type === "role" && s !== null && !(s in start)) start[s] = (e.data as { role: string }).role;
  }
  const dealt = Object.entries(start).map(([s, r]) => `${nm(Number(s))}: ${r}`);
  if (dealt.length) push(`At the deal — ${dealt.join(" · ")}`, "head");

  let dalAt = -1;
  for (let i = 0; i < events.length; i++) {
    const e = events[i], d = (e.data ?? {}) as Record<string, unknown>, who = nm(d.seat);
    switch (e.type) {
      case "round": round = (d.round as number) ?? round + 1; break;
      case "play": {
        const card = d.card as string;
        if (card === "TEER_KAMAN") break; // the shot line says it all
        const on = typeof d.target === "number" ? ` on ${nm(d.target)}` : "";
        // the secret result, only the player who played it saw it (it shows now the game is over)
        const res = events.slice(i + 1, i + 6).find((x) => priv(x) === d.seat && (x.type === "kundli" || x.type === "talashi" || x.type === "stole"));
        const rd = (res?.data ?? {}) as { role?: string; cards?: string[] };
        const found = res?.type === "kundli" ? ` — saw ${rd.role}` : res?.type === "talashi" ? ` — saw ${list((rd.cards ?? []).map(cardName))}` : res?.type === "stole" ? ` — took ${list((rd.cards ?? []).map(cardName))}` : "";
        push(`${who} played ${cardName(card)}${on}${found}`);
        break;
      }
      case "teer_kaman": {
        const shown = events.slice(i + 1, i + 4).find((x) => x.type === "teer_kaman_shown");
        const real = (shown?.data as { role?: string } | undefined)?.role;
        push(`${who} shot Teer Kaman at ${nm(d.target)}, called ${list((d.roles as string[]) ?? [])} — ${d.hit ? "HIT" : "MISS"}${real ? ` (${nm(d.target)} was ${real})` : ""}`, d.hit ? "good" : "bad");
        break;
      }
      case "dal_badal":
        dalAt = e.n;
        push(`${who} played Dal Badal, showed ${d.role as string}, shuffled roles with ${list(((d.targets as number[]) ?? []).map(nm))}`, "dal");
        break;
      case "role": {
        const s = priv(e);
        if (s !== null && dalAt >= 0 && e.n - dalAt <= 6) push(`  ${nm(s)} is now ${(d as { role: string }).role}`, "dal");
        break;
      }
      case "out": {
        const shot = events.slice(Math.max(0, i - 3), i).some((x) => x.type === "teer_kaman");
        push(`${who} is out${shot ? "" : " — voted out"}`, "bad");
        break;
      }
      case "tie": push("Faisla: a tie, nobody out"); break;
      case "bhukamp_done": push(`Bhukamp: everyone passed one card to the ${d.dir === -1 ? "right" : "left"}`); break;
      case "gave": { // the Stones' path (other cards stay quiet)
        const s = priv(e), stones = ((d.cards as string[]) ?? []).filter((c) => c in STONE);
        if (s !== null && stones.length) push(`${nm(s)} passed ${list(stones.map((c) => STONE[c]))} to ${nm(d.to)}`, "stone");
        break;
      }
      case "robbed": break;
      case "over": push(String((d.reason as string) ?? e.msg), d.winner === "V" ? "good" : "bad"); break;
    }
  }
  return out;
}
