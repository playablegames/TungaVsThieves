// TEACH ME (owner 2026-12-12): the guided first game. A FIXED deal on the real rules engine, bots on a script, one
// teacher line at a time. Runs on the phone only — no server, no logs. The words are the ones the owner approved
// on 12 Dec (8 players, 3 rounds, 22 steps). No rule is changed: every move goes through move() in rules/game.
import { closeVoteNow, move, type Card, type Move, type State } from "@/rules/game";

export const YOU = 0;
export const NAMES = ["You", "Raju", "Moon", "Pappu", "Asha", "Shyam", "Munna", "Tinku"];
const ROLES: [string, "V" | "T"][] = [
  ["Kisaan", "V"], ["Chor", "T"], ["Sarpanch", "V"], ["Baba", "V"], ["Lootera", "T"], ["Teacher", "V"], ["Police", "V"], ["Gunda", "T"],
];
const F: Card = "FAISLA", TA: Card = "TALASHI", K: Card = "KUNDLI", H: Card = "HERA_PHERI", BK: Card = "BHUKAMP", TK: Card = "TEER_KAMAN";
const TUNGA: Card = "TUNGA_STONE", BHADRA: Card = "BHADRA_STONE", DB: Card = "DAL_BADAL";

/** the deal (2 cards each), the pile Raju picks up, and the cards drawn, in the order they are drawn */
const HANDS: Card[][] = [[H, K], [BHADRA, F], [TA, TA], [BK, F], [TK, DB], [TA, BK], [TK, F], [TA, TUNGA]];
const PILE: Card[] = [K, BK, H];
const DRAWS: Card[] = [H, TA, /* Pappu */ K, TA, /* Asha */ F, /* you */ F, F, /* Moon */ TK, TK];
/** the shuffle seed that makes Asha's Dal Badal give: Asha → Baba, Pappu → Lootera, Raju still Chor, Moon still Sarpanch */
export const DAL_SEED = 39;

export function lessonStart(rng = DAL_SEED): State {
  const players = NAMES.map((name, seat) => ({ seat, name, role: ROLES[seat][0], side: ROLES[seat][1], alive: true, hand: [...HANDS[seat]] }));
  const all: Card[] = (["FAISLA", "TALASHI", "KUNDLI", "HERA_PHERI", "BHUKAMP", "TEER_KAMAN"] as Card[]).flatMap((a) => Array<Card>(10).fill(a));
  for (const c of [...HANDS.flat(), ...PILE, ...DRAWS]) { const i = all.indexOf(c); if (i >= 0) all.splice(i, 1); }
  const deck = [...all, ...[...DRAWS].reverse()]; // pop() takes from the end
  const roles = ROLES.map((r) => r[0]);
  const s: State = {
    rng, players, deck, discard: [], pile: [], round: 1, rounds: 3, played: [1], extraVote: null, rolesInPlay: roles,
    phase: { kind: "turn", seat: 1 }, events: [],
  };
  const ev = (to: "all" | number[], type: string, msg: string, data?: Record<string, unknown>) => s.events.push({ n: s.events.length, to, type, msg, data });
  ev("all", "roles_in_play", `Roles in play: ${[...roles].sort().join(", ")} — 5 villagers, 3 thieves.`, { roles: [...roles].sort(), villagers: 5, thieves: 3 });
  for (const p of players) ev([p.seat], "role", `You are ${p.role} (${p.side === "V" ? "Team Tunga" : "Team Thieves"}).`, { role: p.role, side: p.side });
  players[1].hand.push(...PILE);
  ev("all", "turn", "Raju picks up the pile.", { seat: 1 });
  return s;
}

/** what you must do on your step (the one thing that glows; every other tap is locked) */
export type Want =
  | { kind: "play"; card: Card; target?: number }
  | { kind: "announce"; about: number }
  | { kind: "vote"; for: number; extra: true }
  | { kind: "keep"; cards: Card[] }   // tap the 2 to keep; the other 3 pass
  | { kind: "next" };                  // just Next

export interface Step {
  /** the teacher's line (2 short lines at most) */
  say: string;
  /** a heading over the line: START, ROUND 1 … */
  part?: string;
  /** bot moves made when this step opens (seat, move); "close" = the vote closes */
  bots?: ([number, Move] | "close")[];
  /** a bot pass: shows ~2 s then moves on by itself */
  auto?: boolean;
  /** your move; without it the step waits for Next */
  you?: Want;
  /** the box sits low (over your cards): a private result card is showing in the middle */
  low?: boolean;
  /** the seat the line is about (lit on the table) */
  spot?: number;
}

const give = (keep: Card[]) => ({ keep }) as const;
type Script = Step & { pass?: ReturnType<typeof give> };

/** a bot pass by keep-list: the engine wants the 3 given */
function passMove(s: State, seat: number, keep: Card[]): Move {
  const hand = [...s.players[seat].hand];
  for (const c of keep) { const i = hand.indexOf(c); if (i < 0) throw new Error(`${NAMES[seat]} does not hold ${c} (holds ${s.players[seat].hand.join(",")})`); hand.splice(i, 1); }
  return { kind: "give", cards: hand };
}

const WHY = (he: "He" | "She") => `Why pass? ${he} is holding a Stone, or had no pair to play.`;

/** the 22 steps, as approved (owner 2026-12-12). `pass` steps are bot passes (keep these 2). */
export const SCRIPT: (Script & { seat?: number })[] = [
  { part: "START", say: "Two Stones. Villagers win if they hold BOTH at the end.\nThieves win if a thief holds EITHER one." },
  { part: "START", say: "You are Kisaan, a villager. Keep it secret.\nIn play: 5 villagers, 3 thieves. Thieves don't know each other." },
  { part: "START", say: "Everyone holds 2. On your turn 3 cards come to you.\nONE choice: play a pair, or pass." },
  // ROUND 1
  { part: "ROUND 1", seat: 1, pass: give([BHADRA, F]), auto: true, say: `Raju passes: kept 2, passed 3 face down to Moon.\n${WHY("He")}` },
  { part: "ROUND 1", seat: 2, bots: [[2, { kind: "play", card: "TALASHI", target: 7 }], [2, { kind: "say", talk: { t: "stone", target: 7, has: true, which: "TUNGA_STONE" } }]],
    say: "Moon plays TALASHI on Tinku: only Moon sees his 2 cards.\nMoon says: \"Tinku has the Tunga Stone.\" Maybe true, maybe a lie." },
  { part: "ROUND 1", seat: 3, bots: [[3, { kind: "play", card: "BHUKAMP", dir: 1 }], [3, { kind: "bhukamp", card: H }]],
    say: "Pappu plays BHUKAMP, picks LEFT: everyone's left card moves one\nseat left by itself. Pappu chooses which card he gives." },
  { part: "ROUND 1", seat: 4, bots: [[4, { kind: "dal_badal", targets: [1, 2, 3], keep: H }]],
    say: "Asha plays DAL BADAL: thieves only, one card. She shows Lootera,\nshuffles her role card with Raju, Moon, Pappu. Any of the 4 may now be on the other side." },
  { part: "ROUND 1", seat: 5, pass: give([TK, F]), auto: true, say: `Shyam passes.\n${WHY("He")}` },
  { part: "ROUND 1", seat: 6, pass: give([F, TA]), auto: true, say: `Munna passes.\n${WHY("He")}` },
  { part: "ROUND 1", seat: 7, pass: give([TUNGA, TK]), auto: true, say: `Tinku passes.\n${WHY("He")}` },
  { part: "ROUND 1", you: { kind: "play", card: "KUNDLI", target: 1 }, say: "YOUR TURN: you hold 2 Kundli. Tap Kundli, tap Raju." },
  { part: "ROUND 1", low: true, say: "Raju is Chor. Raju sees you are Kisaan.\nA pair sends your other 3 cards on, Stones too. You draw 2." },
  { part: "ROUND 1", you: { kind: "announce", about: 1 }, spot: 1, say: "Only you saw it. Tap Raju → Announce \"Raju is Chor\"." },
  // ROUND 2
  { part: "ROUND 2", seat: 1, bots: [[1, { kind: "play", card: "HERA_PHERI", target: 2 }]],
    say: "Raju plays HERA PHERI on Moon: takes both her cards, Bhadra Stone\ntoo. Moon draws 2. A thief holds a Stone now." },
  { part: "ROUND 2", seat: 2, bots: [[2, { kind: "teer_kaman", target: 4 }], [2, { kind: "shoot", roles: ["Lootera", "Chor"] }], [2, { kind: "gift", to: 0 }]],
    say: "Moon plays TEER KAMAN on Asha: names 2 roles, \"Lootera or Chor\".\nMISS! After Dal Badal, Asha isn't a thief any more. Miss = shooter out. Moon gives her extra vote to you." },
  { part: "ROUND 2", seat: 3, pass: give([K, TA]), auto: true, say: `Pappu passes.\n${WHY("He")}` },
  { part: "ROUND 2", seat: 4, pass: give([F, F]), auto: true, say: `Asha passes.\n${WHY("She")}` },
  { part: "ROUND 2", seat: 5, pass: give([TK, F]), auto: true, say: `Shyam passes.\n${WHY("He")}` },
  { part: "ROUND 2", seat: 6, pass: give([F, TA]), auto: true, say: `Munna passes.\n${WHY("He")}` },
  { part: "ROUND 2", seat: 7, pass: give([TUNGA, TK]), auto: true, say: `Tinku passes.\n${WHY("He")}` },
  { part: "ROUND 2", you: { kind: "play", card: "FAISLA" }, say: "YOUR TURN: you hold 2 Faisla. Tap Faisla. Everyone votes." },
  { part: "ROUND 2", you: { kind: "vote", for: 1, extra: true },
    bots: [[1, { kind: "vote", for: 5 }], [3, { kind: "vote", for: 4 }], [4, { kind: "vote", for: 1 }], [5, { kind: "vote", for: 1 }], [6, { kind: "vote", for: 4 }], [7, { kind: "vote", for: 4 }]],
    say: "Tap Raju. Tick \"use my extra vote\": counts 2." },
  { part: "ROUND 2", bots: ["close", [1, { kind: "gift", to: 4 }]], spot: 1,
    say: "Raju is out. Out by Faisla = his cards come to you: the Bhadra Stone.\nYour own 3 pass on." },
  // ROUND 3
  { part: "ROUND 3", seat: 3, pass: give([K, TA]), auto: true, say: `Pappu passes.\n${WHY("He")}` },
  { part: "ROUND 3", seat: 4, pass: give([F, H]), auto: true, say: `Asha passes.\n${WHY("She")}` },
  { part: "ROUND 3", seat: 5, pass: give([F, TA]), auto: true, say: `Shyam passes.\n${WHY("He")}` },
  { part: "ROUND 3", seat: 6, pass: give([F, TA]), auto: true, say: `Munna passes.\n${WHY("He")}` },
  { part: "ROUND 3", seat: 7, bots: [[7, { kind: "teer_kaman", target: 5 }], [7, { kind: "shoot", roles: ["Police", "Teacher"] }], [5, { kind: "gift", to: 0 }]],
    say: "Tinku plays TEER KAMAN on Shyam: \"Police or Teacher\". HIT!\nShyam is out. Only Tinku knows which role it was. Tinku takes Shyam's 2 cards. His own 3 come to you, the Tunga Stone with them." },
  { part: "ROUND 3", you: { kind: "keep", cards: [TUNGA, BHADRA] }, say: "YOUR TURN: you hold BOTH Stones, no pair.\nTap Pass 3 cards, then the 3 that aren't Stones. You keep both." },
  // END
  { part: "END", you: { kind: "vote", for: 7, extra: true },
    bots: [[3, { kind: "vote", for: 4 }], [4, { kind: "vote", for: 7 }], [6, { kind: "vote", for: 7 }], [7, { kind: "vote", for: 4 }]],
    say: "FINAL VOTE: everyone votes one out. Thief out with a Stone = it goes to the village. Villager out with a Stone = it goes to the thieves. A tie: nothing.\nVote Tinku: he shot a villager." },
  { part: "END", bots: ["close"], spot: 7, say: "Tinku is out: a thief with no Stone, nothing moves." },
  { part: "END", say: "Roles shown: Pappu became Lootera in Dal Badal, holds no Stone.\nYou hold both Stones. The village wins. YOU WIN.\nNow play a real game." },
];

/** the moves a step makes on open (bots), in order */
export function botMoves(s: State, st: (typeof SCRIPT)[number]): State {
  if (st.pass && st.seat !== undefined) return move(s, st.seat, passMove(s, st.seat, st.pass.keep.length ? st.pass.keep : autoKeep(s, st.seat)));
  for (const b of st.bots ?? []) s = b === "close" ? closeVoteNow(s) : move(s, b[0], b[1]);
  return s;
}

/** a bot with nothing scripted keeps its 2 "best" cards: Stones first, then a card it holds twice, then the first two */
function autoKeep(s: State, seat: number): Card[] {
  const h = s.players[seat].hand;
  const stones = h.filter((c) => c === TUNGA || c === BHADRA);
  const rest = h.filter((c) => c !== TUNGA && c !== BHADRA);
  return [...stones, ...rest].slice(0, 2);
}

/** your move for a step, as the engine takes it */
export function yourMove(s: State, w: Want): Move | null {
  switch (w.kind) {
    case "play": return w.card === "TEER_KAMAN" ? null : { kind: "play", card: w.card as Exclude<Move & { kind: "play" }, never>["card"], target: w.target };
    case "vote": return { kind: "vote", for: w.for, extra: s.extraVote === YOU };
    case "keep": return s.phase.kind === "turn" ? passMove(s, YOU, w.cards) : null;
    default: return null;
  }
}
