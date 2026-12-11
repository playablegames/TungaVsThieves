"use client";
// DEV ONLY: the table on the real rules engine. Not served in production.
//   ?n=6          players (4–12, default 6)
//   ?you=turn     you are on your turn holding a Kundli pair (default: you wait with 2 cards); ?pair=FAISLA another pair
//   ?open=KUNDLI  start with that card's screen open
//   ?vote=out|tie a Faisla result plays 1 s after opening (a made-up tally, to preview it)
//   ?vote=open    Faisla is played and the open vote is on, 3 players have voted (the vote screen)
//   ?phase=bhukamp  the player after you played Bhukamp: you pick 1 card to pass on
//   ?phase=gift     you were just put out: give your extra vote
//   ?phase=out      you are out, watching
//   ?phase=over     the end screen (a thief holds a Stone, one player is out); ?win=V for a village win
//   ?box=3        open seat 3's page (chat: Whisper / Announce)
//   ?ask=role     the player after you asks your role out loud (&priv=1 by whisper; ask=stone: your Stones)
//   ?chat=1       sample chat: whispers to you, a group, table talk (your own messages are added as you send)
//   ?phase=end      a whole bot game played out (&seed=5): the real end story (What happened)
//   ?coach=1      the coach on, at a bot table (strategy tips); set before load: localStorage tunga:coach=on
//   ?phase=lobby  the waiting room (n seated, you host) — preview only, nothing is sent
//   ?moment=tk|tkhit|dal  a Teer Kaman miss / hit, or a Dal Badal, 2.5 s after opening
//   ?argue=1      an argument is on: role and Stone claims above the players who said them (&who=all: everyone talks)
//   ?play=1       a whole bot game plays by itself, one move every 3.5 s (&seed=5, &from=20 starts at move 20 (&from=vote: just before the mandatory vote), &hold=1 stays there, &seat=0 whose eyes)
//   ?long=1       the longest names allowed (12 letters)
//   ?intro=1      the start of a game: Welcome film, who wins, roles in play (off by default in dev)
//   ?phone=1      show it inside a true 442×884 phone frame (headless Chrome can't make a window that narrow)
import { notFound, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Table } from "@/components/table/Table";
import { EndSheet } from "@/components/table/EndSheet";
import { move, newGame, tell, view, TABLE, type Card, type State } from "@/rules/game";
import { playGame, SKILLS } from "@/rules/brain";
import type { ClientState, TableView } from "@/server/game";
import { WaitingRoom } from "@/components/table/WaitingRoom";

const SHORT = ["Moon", "Pappu", "Babu Rao", "Shyam", "Raju", "Munna", "Neha", "Kabir", "Meera", "Arjun", "Zoya", "Dev"];
const NAMES = [...SHORT];
/** ?long=1: the longest names allowed (12), to see that every wording stays in its box */
const LONG = ["Satyanarayan", "Dnyaneshwari", "Mohammad Was", "Bhuvaneshwar", "Chandrashekh", "Maheshwari M", "Purushottama", "Gyaneshwar W", "Meenakshi Am", "Raghavendraa", "Venkateshwar", "Annapoornama"];

/** the first seed where the player on turn holds a Kundli pair; you are that player, or the one before them */
function opening(n: number, onTurn: boolean, card: Card = "KUNDLI"): { s: State; you: number } {
  const names = NAMES.slice(0, n);
  for (let seed = 1; seed < 2000; seed++) {
    const s = newGame(names, seed);
    if (s.phase.kind !== "turn") continue;
    const seat = s.phase.seat;
    if (s.players[seat].hand.filter((c) => c === card).length >= 2) return { s, you: onTurn ? seat : (seat + n - 1) % n };
  }
  return { s: newGame(names, 1), you: 0 };
}

export default function DevTable() {
  if (process.env.NODE_ENV === "production") notFound();
  const q = useSearchParams();
  NAMES.splice(0, 12, ...(q.get("long") ? LONG : SHORT)); // set on every render: the server keeps this module between pages
  const n = Math.min(12, Math.max(4, Number(q.get("n")) || 6));
  const onTurn = q.get("you") === "turn";
  const open = (q.get("open") as Card | null) ?? null;
  const voting = q.get("vote") === "open";
  const phase = q.get("phase");
  const start = useMemo(() => {
    if (q.get("seat")) return { s: opening(n, false).s, you: Number(q.get("seat")) }; // with ?play=1: whose eyes
    if (phase === "bhukamp") {
      const o = opening(n, false, "BHUKAMP");
      return { s: move(o.s, (o.you + 1) % n, { kind: "play", card: "BHUKAMP" }), you: o.you };
    }
    if (phase === "gift" || phase === "out") {
      const o = opening(n, false);
      const s = structuredClone(o.s);
      s.players[o.you].alive = false; s.players[o.you].hand = [];
      if (phase === "gift") s.phase = { kind: "gift", seat: o.you, next: { kind: "count" } };
      return { s, you: o.you };
    }
    if (phase === "over") {
      const o = opening(n, false);
      const s = structuredClone(o.s);
      const village = q.get("win") === "V";
      const thief = s.players.find((p) => p.side === "T")!;
      const keeper = village ? s.players.find((p) => p.side === "V")! : thief;
      for (const p of s.players) p.hand = p.hand.filter((c) => c !== "TUNGA_STONE" && c !== "BHADRA_STONE");
      keeper.hand = village ? ["TUNGA_STONE", "BHADRA_STONE"] : ["BHADRA_STONE", "FAISLA"];
      s.players[(o.you + 2) % n].alive = false; s.players[(o.you + 2) % n].hand = [];
      s.phase = { kind: "over", winner: village ? "V" : "T", reason: village ? "Villagers protected the Stones." : `${thief.role} got away with the Bhadra Stone.` };
      return { s, you: o.you };
    }
    if (phase === "end") { // (2026-12-09) a whole bot game played out: the real end story
      let end: State | null = null;
      playGame(n, Number(q.get("seed")) || 5, SKILLS.average, undefined, (x) => { end = x; });
      if (end) return { s: end as State, you: 0 };
    }
    if (phase === "played") {
      // ?phase=played: bots play real turns; you are the first player whose turn comes with a pair after 3+ plays this round
      let found: { s: State; you: number } | null = null;
      for (let seed = 1; !found && seed < 60; seed++) playGame(n, seed, SKILLS.average, (s) => {
        if (found || s.phase.kind !== "turn") return;
        const seat = s.phase.seat, at = s.events.findLastIndex((e) => e.type === "round");
        const plays = s.events.slice(at + 1).filter((e) => e.type === "play" || e.type === "teer_kaman").length;
        const hand = s.players[seat].hand;
        if (plays >= 3 && hand.some((c, i) => !c.endsWith("STONE") && c !== "DAL_BADAL" && hand.indexOf(c) !== i)) found = { s: structuredClone(s), you: seat };
      });
      if (found) { const f = found as { s: State; you: number }; f.s.players.forEach((p, i) => { p.name = NAMES[i]; }); return f; } // real names, as players see them
    }
    if (!voting) return opening(n, onTurn, (q.get("pair") as Card | null) ?? "KUNDLI");
    // the player before you plays Faisla; three others vote, one of them for you
    const o = opening(n, false, "FAISLA");
    const caller = (o.you + 1) % n;
    let s = move(o.s, caller, { kind: "play", card: "FAISLA" });
    const [a, b, c] = [caller, (o.you + 2) % n, (o.you + 3) % n];
    s = move(s, a, { kind: "vote", for: b });
    s = move(s, b, { kind: "vote", for: o.you });
    s = move(s, c, { kind: "vote", for: b });
    return { s, you: o.you };
  }, [n, onTurn, voting, q, phase]);
  // ?ask=role|stone (&priv=1): the player beside you asks you, out loud or by whisper (the answer panel)
  const askQ = q.get("ask") as "role" | "stone" | null, askPriv = q.get("priv") === "1";
  const [openAt, setOpenAt] = useState(0);
  const [s, setS] = useState(() => {
    if (!askQ) return start.s;
    const from = (start.you + 1) % n;
    return askPriv ? tell(start.s, from, start.you, { t: "ask", target: start.you, what: askQ }) : move(start.s, from, { kind: "say", talk: { t: "ask", target: start.you, what: askQ } });
  });
  const playing = q.get("play");
  useEffect(() => {
    if (!playing) return;
    const frames: State[] = [];
    playGame(n, Number(q.get("seed")) || 5, SKILLS.sharp, (x) => { frames.push(structuredClone(x)); }, (x) => { frames.push(structuredClone(x)); });
    for (const f of frames) {
      const old = f.players.map((p) => p.name); // real names, as players see them
      f.players.forEach((p, i) => { p.name = NAMES[i]; });
      for (const e of f.events) old.forEach((o, i) => { e.msg = e.msg.split(o).join(NAMES[i]); });
    }
    // &from=vote: one move before the mandatory vote opens (its banner plays)
    let i = q.get("from") === "vote" ? Math.max(0, frames.findIndex((f) => f.phase.kind === "vote" && f.phase.final) - 1) : Number(q.get("from")) || 0;
    // &at=TALASHI|HERA_PHERI|KUNDLI|DAL_BADAL|HIT (2026-12-11): the first such card and its reactions, as the server sends
    // them (one batch), then it holds — for checking the beats
    const at = q.get("at");
    if (at) {
      const isCard = (e: State["events"][number]) => at === "HIT" ? e.type === "teer_kaman" && Boolean((e.data as { hit?: boolean }).hit)
        : at === "DAL_BADAL" ? e.type === "dal_badal" : e.type === "play" && (e.data as { card?: string }).card === at;
      const skip = Number(q.get("nth")) || 0;
      const cards = frames.at(-1)!.events.filter(isCard), card = cards[Math.min(skip, cards.length - 1)];
      if (card) {
        const c = frames.findIndex((f) => f.events.some((e) => e.n === card.n));
        const reN = frames.at(-1)!.events.filter((e) => e.type === "say" && (e.data as { re?: number }).re === card.n).map((e) => e.n);
        const r = Math.max(c, ...reN.map((n) => frames.findIndex((f) => f.events.some((e) => e.n === n))));
        // the table opens fresh on the move before (so the past stays quiet), then the card and its reactions arrive
        const t1 = setTimeout(() => { setS(frames[c - 1]); setOpenAt((k) => k + 1); }, 0), t2 = setTimeout(() => setS(frames[r]), 1500);
        return () => { clearTimeout(t1); clearTimeout(t2); };
      }
    }
    const step = () => { if (frames[i]) setS(frames[i++]); };
    const first = setTimeout(step, 0), id = q.get("hold") ? undefined : setInterval(step, 3500);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [playing, n, q]);
  const [deadline] = useState(() => Date.now() + 14000);
  const now = useCallback(() => Date.now(), []);
  const demo = q.get("vote");
  const [tally, setTally] = useState<TableView["events"][number] | null>(null);
  useEffect(() => {
    if (demo !== "out" && demo !== "tie" && demo !== "me") return;
    const id = setTimeout(() => {
      // everyone votes; "out": most go to the seat after you; "tie": split two ways
      const ballots: Record<number, { for: number }> = {}, count: Record<number, number> = {};
      const A = demo === "me" ? start.you : (start.you + 1) % n, B = (start.you + 3) % n; // ?vote=me: you are voted out
      let k = 0;
      for (let v = 0; v < n; v++) {
        const to = v === A ? (demo !== "tie" ? (A + 1) % n : B) : v === B ? A : demo !== "tie" ? A : k++ % 2 === 0 ? A : B;
        ballots[v] = { for: to }; count[to] = (count[to] ?? 0) + 1;
      }
      setTally({ n: 100000, to: "all", type: "tally", msg: "The votes are in.", data: { tally: count, ballots } });
    }, 1000);
    return () => clearTimeout(id);
  }, [demo, n, start.you]);
  // (2026-12-05) chat preview: what you send is added here (the real server does it online)
  const [said, setSaid] = useState<TableView["events"]>(() => {
    // ?map=1: the most text a seat can hold: a claim with a Stone, and two lines from others (&past=1: after a Dal Badal)
    if (q.get("map")) {
      const at = (k: number) => (start.you + k) % n, roles = ["Sarpanch", "Teacher", "Kisaan", "Baba"];
      const ev = (i: number, seat: number, talk: object) => ({ n: 80000 + i, to: "all", type: "say", msg: "", data: { seat, talk } });
      const all = Array.from({ length: n }, (_, k) => [
        ev(k * 10, at(k), { t: "claim", role: roles[k % 4] }), ev(k * 10 + 1, at(k), { t: "stone", target: at(k), has: k % 3 === 0, which: "BHADRA_STONE" }),
        ev(k * 10 + 2, at(k + 1), { t: "accuse", target: at(k), role: "Lootera" }), ev(k * 10 + 3, at(k + 2), { t: "accuse", target: at(k), role: "Lootera" }),
        ev(k * 10 + 4, at(k + 3), { t: "stone", target: at(k), has: true, which: "TUNGA_STONE" }),
        { n: 80500 + k, to: "all", type: "pass", msg: "", data: { seat: at(k), n: 3 } },
      ]).flat();
      for (let k = 0; k < n; k++) all.unshift({ n: 79000 + k, to: "all", type: "turn", msg: "", data: { seat: at(k) } } as never);
      if (q.get("past")) all.push({ n: 80900, to: "all", type: "dal_badal", msg: "", data: { seat: at(1), role: "Daku", targets: [at(2), at(3), at(0)] } } as never);
      return all as unknown as TableView["events"];
    }
    if (!q.get("chat")) return [];
    const A = (start.you + 1) % n, B = (start.you + 3) % n, C = (start.you + 5) % n, nm = (x: number) => start.s.players[x].name;
    return [
      { n: 90001, to: "all", type: "say", msg: `${nm(B)}: I have the Bhadra Stone.`, data: { seat: B } },
      { n: 90002, to: "all", type: "whisper", msg: "do you have a Stone?", data: { seat: A, to: start.you } },
      { n: 90003, to: "all", type: "whisper", msg: "vote Golu, he has Teer Kaman", data: { seat: C, group: [start.you, A, C].sort((x, y) => x - y) } },
      // (2026-12-06) table moments between the messages: grey lines in every chat
      { n: 90004, to: "all", type: "play", msg: `${nm(C)} plays TALASHI on ${nm(B)}.`, data: { seat: C, target: B, card: "TALASHI" } },
      { n: 90005, to: "all", type: "whisper", msg: `I found a Stone on ${nm(B)}`, data: { seat: C, group: [start.you, A, C].sort((x, y) => x - y) } },
      { n: 90006, to: "all", type: "pass", msg: `${nm(C)} passes 3 cards face down.`, data: { seat: C } },
      { n: 90007, to: "all", type: "whisper", msg: "I am Kisaan.", data: { seat: A, to: start.you } },
      { n: 90008, to: "all", type: "play", msg: `${nm(A)} plays KUNDLI on ${nm(B)}.`, data: { seat: A, target: B, card: "KUNDLI" } },
      { n: 90009, to: "all", type: "say", msg: `${nm(C)}: ${nm(A)} is a thief!`, data: { seat: C } },
      // (2026-12-07) announcements about a player land in their chat (and the speaker's)
      { n: 90010, to: "all", type: "announce", msg: `${nm(A)} is Daku`, data: { seat: B, about: A, tag: { role: "Daku" } } },
      { n: 90011, to: "all", type: "announce", msg: `${nm(B)} is lying`, data: { seat: A, about: A } },
      { n: 90012, to: "all", type: "whisper_seen", msg: `${nm(A)} whispers to ${nm(C)}.`, data: { seat: A, to: C } },
    ];
  });
  // ?argue=1: the argument starts 2 s after opening, as live words (then they turn into numbers)
  useEffect(() => {
    if (!q.get("argue")) return;
    const id = setTimeout(() => {
        const at = (k: number) => (start.you + k) % n, nm = (k: number) => start.s.players[at(k)].name;
        const a = (i: number, k: number, msg: string) => ({ n: 90001 + i, to: "all", type: "announce", msg, data: { seat: at(k), about: at(k) } }) as TableView["events"][number];
        const lines = [a(0, 1, `${nm(n - 1)} is Daku. ${nm(n - 1)} has the Tunga Stone`), a(1, n - 1, `I am Baba. ${nm(1)} has the Bhadra Stone`), a(2, 0, "I am Kisaan. I have no Stone")];
        if (q.get("who") === "all") for (let k = 2; k < n - 1; k++) lines.push(a(10 + k, k, `I am Sarpanch. ${nm(1)} has the Tunga Stone`));
      setSaid((x) => [...x, ...lines]);
    }, 2000);
    return () => clearTimeout(id);
  }, [q, n, start]);
  const add = (e: Omit<TableView["events"][number], "n">) => { setSaid((x) => [...x, { ...e, n: 90100 + x.length } as TableView["events"][number]]); return Promise.resolve(true); };
  const withChat = (v: TableView): TableView => ({ ...v, events: [...v.events, ...said] });
  // (2026-12-06) ?spot=1: a Talashi is played 2 s after the table opens, to see the spotlight
  const spotDemo = q.get("spot");
  useEffect(() => {
    if (!spotDemo) return;
    const A = (start.you + 2) % n, B = (start.you + 6) % n, nm = (x: number) => start.s.players[x].name;
    const id = setTimeout(() => setSaid((x) => [...x, { n: 95000, to: "all", type: "play", msg: `${nm(A)} plays TALASHI on ${nm(B)}.`, data: { seat: A, target: B, card: "TALASHI" } } as TableView["events"][number]]), 4000);
    return () => clearTimeout(id);
  }, [spotDemo, n, start]);
  // (2026-12-08) ?say=1: two players say something out loud 2 s after the table opens, to see the seat bubbles
  const sayDemo = q.get("say");
  useEffect(() => {
    if (!sayDemo) return;
    const A = (start.you + 2) % n, B = (start.you + 6) % n, nm = (x: number) => start.s.players[x].name;
    const id = setTimeout(() => setSaid((x) => [...x,
      { n: 95099, to: "all", type: "play", msg: `${nm(A)} plays KUNDLI on ${nm(B)}.`, data: { seat: A, target: B, card: "KUNDLI" } },
      { n: 95100, to: "all", type: "announce", msg: "I am Kisaan", data: { seat: A, about: A, tag: { role: "Kisaan" } } },
      { n: 95101, to: "all", type: "say", msg: `${nm(B)}: ${nm(A)} is lying`, data: { seat: B } },
      // your own Kundli on the player across: their card opens
      { n: 95102, to: [start.you], type: "kundli", msg: "", data: { target: (start.you + 4) % n, role: "Daku" } },
    ] as TableView["events"]), 2000);
    return () => clearTimeout(id);
  }, [sayDemo, n, start]);
  // (2026-12-09) ?news=1: updates on players — gold dots, and red numbers for what touches you
  const newsDemo = q.get("news");
  useEffect(() => {
    if (!newsDemo) return;
    const A = (start.you + 2) % n, B = (start.you + 3) % n, C = (start.you + 5) % n, D = (start.you + 6) % n, nm = (x: number) => start.s.players[x].name;
    const id = setTimeout(() => setSaid((x) => [...x,
      { n: 95300, to: "all", type: "pass", msg: `${nm(A)} passes 3 cards face down.`, data: { seat: A } },
      { n: 95301, to: "all", type: "play", msg: `${nm(A)} plays KUNDLI on ${nm(C)}.`, data: { seat: A, target: C, card: "KUNDLI" } },
      { n: 95302, to: "all", type: "play", msg: `${nm(A)} plays TALASHI on ${nm(start.you)}.`, data: { seat: A, target: start.you, card: "TALASHI" } },
      { n: 95303, to: "all", type: "say", msg: `${nm(A)}: ${nm(start.you)} is a thief!`, data: { seat: A, talk: { t: "accuse", target: start.you } } },
      { n: 95304, to: "all", type: "whisper_seen", msg: `${nm(A)} whispers to ${nm(B)}.`, data: { seat: A, to: B } },
      { n: 95305, to: "all", type: "pass", msg: `${nm(B)} passes 3 cards face down.`, data: { seat: B } },
      { n: 95306, to: "all", type: "play", msg: `${nm(D)} plays HERA PHERI on ${nm(C)}.`, data: { seat: D, target: C, card: "HERA_PHERI" } },
      { n: 95307, to: "all", type: "announce", msg: "I am Baba. I have the Tunga Stone", data: { seat: start.you, about: start.you, tag: { role: "Baba", stone: "TUNGA" } } },
      { n: 95308, to: "all", type: "play", msg: `${nm(B)} plays TEER KAMAN on ${nm(D)}.`, data: { seat: B, target: D, card: "TEER_KAMAN" } },
      { n: 95309, to: "all", type: "teer_kaman", msg: `${nm(B)} shoots at ${nm(D)} as Chor or Daku: MISS.`, data: { seat: B, target: D, hit: false, roles: ["Chor", "Daku"] } },
      { n: 95310, to: "all", type: "teer_kaman", msg: `${nm(D)} shoots at ${nm(C)} as Kisaan: HIT.`, data: { seat: D, target: C, hit: true, roles: ["Kisaan"] } },
    ] as TableView["events"]), 1500);
    return () => clearTimeout(id);
  }, [newsDemo, n, start]);
  // (2026-12-09) ?moment=tk|tkhit|dal: a Teer Kaman miss / hit or a Dal Badal lands 2.5 s after the table opens
  const momentDemo = q.get("moment");
  useEffect(() => {
    if (!momentDemo) return;
    const A = (start.you + 2) % n, B = (start.you + 5) % n, C = (start.you + 6) % n, nm = (x: number) => start.s.players[x].name;
    const hit = momentDemo === "tkhit";
    const evs = (momentDemo === "dal"
      ? [{ n: 95200, to: "all", type: "dal_badal", msg: `${nm(A)} plays Dal Badal — ${nm(A)} is Daku! Roles shuffle.`, data: { seat: A, role: "Daku", targets: [B, C, start.you] } },
         { n: 95201, to: [start.you], type: "role", msg: "Your role card is now Chor (Team Thieves).", data: { role: "Chor", side: "T" } }]
      : [{ n: 95200, to: "all", type: "play", msg: `${nm(A)} plays TEER KAMAN on ${nm(B)}.`, data: { seat: A, target: B, card: "TEER_KAMAN" } },
         { n: 95201, to: "all", type: "teer_kaman", msg: `${nm(A)} shoots at ${nm(B)} as ${n > 6 ? "Chor or Daku" : "Chor"}: ${hit ? "HIT" : "MISS"}.`, data: { seat: A, target: B, hit, roles: n > 6 ? ["Chor", "Daku"] : ["Chor"] } },
         { n: 95202, to: "all", type: "out", msg: `${nm(hit ? B : A)} is out.`, data: { seat: hit ? B : A } }]) as TableView["events"];
    const id = setTimeout(() => setSaid((x) => [...x, ...evs]), 2500);
    return () => clearTimeout(id);
  }, [momentDemo, n, start]);
  if (q.get("phone")) {
    const inner = new URLSearchParams(q); inner.delete("phone");
    return <iframe src={`/dev/table?${inner}`} width={442} height={884} className="fixed left-0 top-0 border-0" title="table" />;
  }
  // (2026-12-08) ?phase=lobby: the waiting room with n seated (you = the host, seat 0); nothing is sent anywhere
  if (q.get("phase") === "lobby") {
    const names = NAMES.slice(0, n);
    const fake = { code: "ABCDE", version: 1, status: "lobby", you: { seat: 0, name: names[0], host: true, away: false, alerts: false, ready: false },
      lobby: { names, bots: names.map((_, i) => i > 0), table: TABLE, min: 4, max: 12 }, view: null, deadline: null, serverNow: 0,
      messages: [], timers: {}, voice: "mesh", host: 0, away: [], bots: [], muted: [], next: null } as unknown as ClientState;
    return <WaitingRoom state={fake} token="dev" onStarted={() => {}} voice={null} />;
  }
  // the end = the same table, roles face up, with Play again · Share · Home where your cards were (owner 2026-11-23)
  const end = s.phase.kind === "over" ? <EndSheet view={view(s, start.you) as TableView} host hostName="" next={null} busy={false} error={null} onAgain={() => {}} onFollow={() => {}} /> : null;
  return (
    <>
    <Table key={openAt} bots={q.get("coach") ? start.s.players.map((p) => p.seat).filter((x) => x !== start.you) : []} intro={q.get("intro") === "1"} view={withChat(tally ? { ...(view(s, start.you) as TableView), events: [...(view(s, start.you) as TableView).events, tally] } : view(s, start.you) as TableView)} deadline={deadline} now={now} initialOpen={open} initialBox={q.get("box") ? Number(q.get("box")) : null}
      onWhisper={(to, text) => add({ to: "all", type: "whisper", msg: text, data: Array.isArray(to) ? { seat: start.you, group: [start.you, ...to].sort((x, y) => x - y) } : { seat: start.you, to } })}
      onAnnounce={async (about, text) => add({ to: "all", type: "announce", msg: text, data: { seat: start.you, about } })} onChat={(text) => add({ to: "all", type: "say", msg: `${start.s.players[start.you].name}: ${text}`, data: { seat: start.you } })} onTell={async (to, talk) => { try { setS((x) => tell(x, start.you, to, talk)); } catch (e) { alert((e as Error).message); } return true; }}
      onMove={(m) => { try { setS(move(s, start.you, m)); } catch (e) { alert((e as Error).message); } }} />
    {end}
    </>
  );
}
