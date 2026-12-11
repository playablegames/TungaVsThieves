// THE LIVE ARGUMENT (owner 2026-12-10: "the tags feel like absolutes, they must feel like claims"). Words belong to the
// player who SAID them: they sit above the speaker, never on the player they are about. They stay until the speaker's
// next turn begins, then live only in the chat file. No label, no tick, nothing struck out: the table judges.
import { CARD } from "@/lib/cards";
import type { Card, Talk } from "@/rules/game";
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

export interface LastMove { passed: boolean; text: string; age?: number } // age: turns begun since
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
    const played = (c: Card) => { fresh.delete(s); out[s] = { passed: false, age: 0, text: typeof d.target === "number" ? `${CARD[c].name} on ${on(d.target)}` : `Played ${CARD[c].name}` }; };
    if (e.type === "turn") {
      fresh.add(s);
      // (owner 2026-12-11 "do it next 5 turns") a move shows through the next 5 players' turns, gone when the sixth begins;
      // tapping the player still shows it on their page
      for (const [k, m] of Object.entries(out)) if (Number(k) !== s && ++m.age! >= 6) delete out[Number(k)];
    }
    else if (e.type === "pass") { if (fresh.has(s) && !d.auto) out[s] = { passed: true, age: 0, text: `Passed ${d.n ?? 3}` }; fresh.delete(s); }
    else if (e.type === "play" && d.card) played(d.card);
    else if (e.type === "teer_kaman") played("TEER_KAMAN");
    else if (e.type === "dal_badal") played("DAL_BADAL");
  }
  return out;
}

/** WHO THEY MIGHT BE, as text below each player (owner 2026-12-10: "what you say goes over in the cream bubble and the role
 *  claims are below the person, so we're trying to map who the player is based on the claims"). First their own claim in
 *  quotes, then what others say about them, always with whose word it is: it must never read as a fact. Out loud only, true
 *  or false alike; the game never judges, moves or ticks a claim. After a Dal Badal the words about a shuffled role card
 *  turn into the past ("I was Teacher", "Shyam said Chor"). Worked out from the log: a reload brings it back. */
export interface Below { own: string | null; others: string[]; about?: string[] } // about: what OTHERS say about them (shown above the seat)
type Claim = { text: string; how?: "Kundli" | "Talashi"; past?: boolean; n: number };
type Own = { role?: string; prev?: string; was?: string; village?: boolean; stone?: string; had?: string; none?: boolean };
const THIEF_WORD = new Set(["thief", "Chor", "Lootera", "Gunda", "Daku"]);
const stoneName = (w?: string) => (w?.startsWith("TUNGA") ? "Tunga Stone" : w?.startsWith("BHADRA") ? "Bhadra Stone" : "a Stone");

/** `hold`: a player whose own words are still in their bubble, from that event on: the claim comes down when it ends.
 *  `shown`: every loud event that became a line (the number above a card doesn't count those) */
export function whoTheyMightBe(events: Ev[], names: string[], you: number, hold: Record<number, number> = {}): { below: Record<number, Below>; shown: Set<number> } {
  const own: Record<number, Own> = {};
  const said: Record<number, Record<number, { role?: Claim; stone?: Claim }>> = {}; // about whom -> who said it
  const out = new Set<number>(), shown = new Set<number>();
  let lastAnnounce = -1;
  const hear = (from: number, k: Talk, n: number): void => {
    // (2026-12-11) the reaction lines: "Got Tunga Stone!" = I have it; "My Tunga Stone!" = I had it; "Tunga Stone!" (Talashi) = they have it
    if (k.t === "got") {
      if (k.what === "NOTHING" || k.what === "DAL_BADAL") return;
      return hear(from, { t: "stone", target: from, has: true, which: k.what === "BOTH" ? undefined : k.what }, n);
    }
    if (k.t === "found") return hear(from, { t: "saw_cards", target: k.target, cards: k.what === "BOTH" ? ["TUNGA_STONE", "BHADRA_STONE"] : k.what === "NOTHING" ? [] : [k.what] }, n);
    if (k.t === "lost") {
      if (out.has(from)) return;
      shown.add(n);
      if (n >= (hold[from] ?? Infinity)) return;
      const o = (own[from] ??= {});
      o.had = o.stone ?? stoneName(k.which); delete o.stone; delete o.none;
      if (k.how === "robbed" && !out.has(k.target)) ((said[k.target] ??= {})[from] ??= {}).stone = { text: stoneName(k.which), n };
      return;
    }
    const x = k.t === "claim" ? from : "target" in k ? k.target : -1;
    if (x < 0 || out.has(x) || k.t === "ask") return; // questions and reactions are no claims
    if (x === from) {
      if (k.t !== "claim" && k.t !== "vouch" && k.t !== "stone" && k.t !== "retract") return;
      shown.add(n);
      if (n >= (hold[x] ?? Infinity)) return;
      const o = (own[x] ??= {});
      if (k.t === "claim") { const before = o.role ?? o.was; if (before && before !== k.role) o.prev = before; else if (o.was) delete o.prev; /* saying it again keeps the story */ o.role = k.role; delete o.was; }
      else if (k.t === "vouch") o.village = true;
      else if (k.t === "stone" && k.has) { o.stone = stoneName(k.which); delete o.had; delete o.none; }
      else if (k.t === "stone" || k.what === "stone") { if (o.stone) o.had = o.stone; delete o.stone; o.none = k.t === "stone" && !o.had; }
      else { delete o.role; delete o.prev; delete o.was; delete o.village; }
      return;
    }
    const w = ((said[x] ??= {})[from] ??= {});
    switch (k.t) {
      case "vouch": w.role = { text: "villager", n }; break;
      case "accuse":
        // "thief" after "Chor" says less: the exact word stays
        if (!k.role && w.role && !w.role.past && THIEF_WORD.has(w.role.text)) break;
        if (w.role?.how && !w.role.past && w.role.text === k.role) break; // their Kundli already says it
        w.role = { text: k.role ?? "thief", n }; break;
      case "saw_role": w.role = { text: k.role, how: "Kundli", n }; break;
      case "stone": w.stone = { text: k.has ? stoneName(k.which) : "no Stone", n }; break;
      case "saw_cards": { const s = k.cards.find((c) => c.endsWith("STONE")); w.stone = { text: s ? stoneName(s) : "no Stone", how: "Talashi", n }; break; }
      case "retract": delete w[k.what === "stone" ? "stone" : "role"]; break;
    }
  };
  for (const e of events) {
    const d = (e.data ?? {}) as { seat?: number; talk?: Talk; talks?: Talk[]; targets?: number[]; about?: number; tag?: { role?: string; stone?: string } };
    if (typeof d.seat !== "number") continue;
    if (e.type === "out") { out.add(d.seat); delete own[d.seat]; delete said[d.seat]; } // their words about others stay
    else if (e.type === "dal_badal") for (const x of [d.seat, ...(d.targets ?? [])]) {
      const o = own[x];
      if (o) { if (o.role) o.was = o.role; else delete o.was; delete o.role; delete o.prev; delete o.village; }
      for (const w of Object.values(said[x] ?? {})) if (w.role) { if (w.role.past || w.role.how) delete w.role; /* (owner 2026-12-10) a Kundli of a shuffled card is void */ else w.role = { ...w.role, past: true }; }
    } else if (e.type === "say" && d.talk) hear(d.seat, d.talk, e.n);
    else if (e.type === "announce") {
      lastAnnounce = e.n;
      // the picked sentence keeps the exact role: the word reader hears "Raju is Chor" as "a thief"
      const x = d.about ?? d.seat;
      if (d.tag?.role) hear(d.seat, x === d.seat ? { t: "claim", role: d.tag.role } : { t: "accuse", target: x, role: d.tag.role }, e.n);
      if (d.tag?.stone) hear(d.seat, { t: "stone", target: x, has: d.tag.stone !== "NONE", which: d.tag.stone === "TUNGA" ? "TUNGA_STONE" : d.tag.stone === "BHADRA" ? "BHADRA_STONE" : undefined }, e.n);
    } else if (e.type === "heard") {
      const same = e.n - 1 === lastAnnounce, tag = same ? (events.find((a) => a.n === lastAnnounce)?.data as { tag?: { role?: string }; about?: number } | undefined) : undefined;
      for (const k of d.talks ?? []) {
        // "Raju is Kisaan" was picked: "Raju is with the village" from the word reader says less
        if (tag?.tag?.role && (k.t === "vouch" || k.t === "accuse") && k.target === tag.about) continue;
        hear(d.seat, k, same ? lastAnnounce : e.n);
      }
    }
  }
  const below: Record<number, Below> = {};
  // (owner 2026-12-11) BELOW = only the player's OWN claim, in 1-2 words: "Baba", "Was Baba, now Teacher", "Have Tunga Stone",
  // "Had Bhadra Stone". What anyone says about others is the bubble above the speaker (then the number, then their page).
  for (const [k, o] of Object.entries(own)) {
    const role = o.role ? (o.prev ? `Was ${o.prev}, now ${o.role}` : o.role) : o.was ? `Was ${o.was}` : o.village ? "Villager" : null;
    const stone = o.stone ? `Have ${o.stone}` : o.had ? `Had ${o.had}` : o.none ? "No Stone" : null;
    if (role || stone) below[Number(k)] = { own: role ?? stone, others: role && stone ? [stone] : [] };
  }
  // (owner 2026-12-11: "same system for everyone: accusation at the below, role claim in the bottom in different colour")
  // what OTHERS say about a player, in the same words as their own claims: the role named most ("Lootera", a Kundli's
  // "Sarpanch") and the Stone ("Have Tunga Stone" / "No Stone"); Seats shows these in the accusation colour. Taken back =
  // gone; after a Dal Badal on them the role words go.
  for (const [k, by] of Object.entries(said)) {
    const x = Number(k);
    if (out.has(x)) continue;
    const most = (pick: (w: { role?: Claim; stone?: Claim }) => string | undefined) => {
      const t: Record<string, number> = {};
      for (const [f, w] of Object.entries(by)) { const v = Number(f) === x ? undefined : pick(w); if (v) t[v] = (t[v] ?? 0) + 1; }
      const top = Object.entries(t).sort((a, b) => b[1] - a[1])[0];
      return top && (top[1] > 1 ? `${top[0]} ×${top[1]}` : top[0]); // (owner) "have ×2": how many say it
    };
    const role = most((w) => (w.role && !w.role.past ? (w.role.text === "thief" ? "Thief" : w.role.text === "villager" ? "Villager" : w.role.text) : undefined));
    const stone = most((w) => (w.stone ? (w.stone.text === "no Stone" ? "No Stone" : `Have ${w.stone.text}`) : undefined));
    // (owner 2026-12-11 "it should show up as Sarpanch (cream) and Sarpanch (red)") always shown, even when it matches
    // their own claim; Seats colours it by side: village role green, thief role red
    const lines = [role, stone].filter((l): l is string => Boolean(l));
    if (lines.length) (below[x] ??= { own: null, others: [] }).about = lines;
  }
  return { below, shown };
}
