// THE LIVE ARGUMENT (owner 2026-12-10: "the tags feel like absolutes, they must feel like claims"). Words belong to the
// player who SAID them: they sit above the speaker, never on the player they are about. They stay until the speaker's
// next turn begins, then live only in the chat file. No label, no tick, nothing struck out: the table judges.
import { CARD } from "@/lib/cards";
import type { Card } from "@/rules/game";
import type { TableView } from "@/server/game";

type Ev = TableView["events"][number];
export interface Said { text: string; n: number }

const LOUD = new Set(["announce", "say", "chat"]);
/** "Raju 🤖: Asha has the Tunga Stone." -> ["Asha has Tunga Stone"]; an announcement may hold a role and a Stone sentence */
export function sentences(e: Ev): string[] {
  const i = e.msg.indexOf(":");
  const text = (e.type === "announce" || i < 0 ? e.msg : e.msg.slice(i + 1)).replace(/\s*🤖/gu, "").replace(/\bthe (Tunga|Bhadra) Stone/g, "$1 Stone");
  return text.split(/\.\s+|\.$/).map((x) => x.trim()).filter(Boolean);
}
/** "Raju is Daku" -> about Raju, his role; "Raju has Tunga Stone" -> about Raju, his Stone; anything else -> on its own */
function parse(t: string): { who: string; kind: "role" | "stone" | "other"; rest: string } {
  const m = /^((?:My Kundli: )?(.+?)) ((is|am|has|have|doesn't have|don't have) .+)$/.exec(t);
  return m ? { who: m[2], kind: m[4] === "is" || m[4] === "am" ? "role" : "stone", rest: m[3].replace(/!$/, "") } : { who: "", kind: "other", rest: t };
}

/** per speaker, since their last turn began: the newest `max` players they spoke about, a role and a Stone about the same
 *  player in one sentence ("Raju is Daku, has Tunga Stone"). `speakers`: only the newest so many (a full table). */
export function liveWords(view: Pick<TableView, "events">, max = 2, speakers = Infinity): Record<number, Said[]> {
  type About = { who: string; role?: string; stone?: string; other?: string; n: number };
  const by: Record<number, About[]> = {};
  const gone = new Set<number>();
  for (const e of view.events) {
    const d = (e.data ?? {}) as { seat?: number };
    if (typeof d.seat !== "number") continue;
    if (e.type === "out") gone.add(d.seat);
    // an out player has no next turn: their words go when the next turn begins
    if (e.type === "turn") { delete by[d.seat]; for (const x of gone) delete by[x]; continue; }
    if (!LOUD.has(e.type) || !e.msg) continue;
    for (const t of sentences(e)) {
      const p = parse(t), list = (by[d.seat] ??= []);
      const old = list.find((x) => x.who === p.who);
      by[d.seat] = [...list.filter((x) => x !== old), { ...(p.kind === "other" ? {} : old), who: p.who, [p.kind]: p.kind === "other" ? t : p.rest, n: e.n }];
    }
  }
  const text = (a: About) => a.other ?? `${a.who} ${[a.role, a.stone].filter(Boolean).join(", ")}`;
  const newest = Object.entries(by).sort(([, a], [, b]) => b.at(-1)!.n - a.at(-1)!.n).slice(0, speakers);
  return Object.fromEntries(newest.map(([k, a]) => [k, a.slice(-max).map((x) => ({ text: text(x), n: x.n }))]));
}

export interface LastMove { passed: boolean; text: string }
/** THE LAST MOVE under each name, in full words (owner 2026-12-10): "Passed 3 cards", "Kundli on Raju", "Played Bhukamp".
 *  It stays until that player's next move. The 3 cards that go on after a card was played are not a pass. */
export function lastMoves(events: Ev[], names: string[], you: number): Record<number, LastMove> {
  const out: Record<number, LastMove> = {};
  const fresh = new Set<number>(); // their turn began and they haven't played yet
  const on = (x: number) => (x === you ? "you" : (names[x] ?? "").replace(/\s*🤖/u, ""));
  for (const e of events) {
    const d = (e.data ?? {}) as { seat?: number; card?: Card; target?: number; n?: number; auto?: boolean };
    if (typeof d.seat !== "number") continue;
    const s = d.seat;
    const played = (c: Card) => { fresh.delete(s); out[s] = { passed: false, text: typeof d.target === "number" ? `${CARD[c].name} on ${on(d.target)}` : `Played ${CARD[c].name}` }; };
    if (e.type === "turn") fresh.add(s);
    else if (e.type === "pass") { if (fresh.has(s) && !d.auto) out[s] = { passed: true, text: `Passed ${d.n ?? 3} cards` }; fresh.delete(s); }
    else if (e.type === "play" && d.card) played(d.card);
    else if (e.type === "teer_kaman") played("TEER_KAMAN");
    else if (e.type === "dal_badal") played("DAL_BADAL");
  }
  return out;
}
