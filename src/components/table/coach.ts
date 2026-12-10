// THE COACH (owner 2026-12-09 "build the coach now"; plan 2026-12-07 item 4): one gold line above your cards, tap = why.
// It reads ONLY what this phone knows (your hand, your role, your secret results, what was said and played out loud) —
// never anyone else's secrets. At a bot table it gives strategy; with real people at the table, rules only.
import type { TableView } from "@/server/game";
import { THIEVES, type Card } from "@/rules/game";
import { CARD } from "@/lib/cards";
import { notes } from "./knowledge";
import { seatClaims, stoneTakers } from "./WhisperPanel";

export interface Tip { key: string; text: string; why: string; kind: "rule" | "plan" }

const nm = (v: TableView, s: number) => (v.players[s]?.name ?? "").replace(/\s*🤖/u, "");
const cn = (c: Card) => CARD[c]?.name ?? c;
const isThiefRole = (r?: string) => Boolean(r && (THIEVES as readonly string[]).includes(r));

function nextAlive(v: TableView, seat: number, dir: 1 | -1 = 1) {
  const n = v.players.length;
  for (let i = 1; i <= n; i++) { const x = (seat + dir * i + n * n) % n; if (v.players[x]?.alive) return x; }
  return seat;
}

/** the one tip for this moment, or null. `plan` = strategy is allowed (a bot table). */
export function coachTip(v: TableView, plan: boolean): Tip | null {
  const me = v.players[v.you];
  if (!me?.alive || v.phase.kind === "over") return null;
  const hand = (me.hand ?? []) as Card[];
  const count = (c: Card) => hand.filter((x) => x === c).length;
  const pair = (c: Card) => count(c) >= 2;
  const thief = me.side === "T";
  const ph = v.phase;
  const step = (v.events.at(-1)?.n ?? 0);
  const tags = seatClaims(v);
  const known = notes(v.events as never, v.you);
  const others = v.players.filter((p) => p.alive && p.seat !== v.you).map((p) => p.seat);
  const st = (x: number) => tags[x]?.stone;
  const takers = stoneTakers(v);
  const tookTag = others.find((x) => takers[x] !== undefined);
  // took a Stone-holder's cards, then said "No Stone"
  const liar = others.find((x) => takers[x] !== undefined && st(x)?.now === "No Stone");
  const stoneTag = (x: number) => { const n = st(x)?.now; return n === "Tunga" || n === "Bhadra" || n === "Stone" ? n : undefined; };
  const last = v.round >= v.rounds;

  // ---- a vote is open and you haven't voted
  if (ph.kind === "vote" && !(String(v.you) in (ph.ballots as Record<string, unknown>))) {
    if (plan && liar !== undefined && !thief) return { key: `vote-liar:${ph.opened}`, kind: "plan", text: `${nm(v, liar)} took a Stone-holder's cards, then said "No Stone".`, why: "Hera Pheri takes both of a player's cards. If they said they held a Stone, it's now with the one who took it — so \"No Stone\" is likely a lie." };
    if (plan && tookTag !== undefined && !thief) return { key: `vote-took:${ph.opened}`, kind: "plan", text: `${nm(v, tookTag)} took a Stone-holder's cards.`, why: "A thief voted out with a Stone gives it to the village. A villager voted out with one gives it to the thieves." };
    const myKundli = others.find((x) => isThiefRole(known[x]?.role));
    if (plan && myKundli !== undefined && !thief) return { key: `vote-kundli:${ph.opened}`, kind: "plan", text: `Your Kundli showed ${nm(v, myKundli)} is ${known[myKundli]!.role}.`, why: "You saw it yourself. Say it out loud with Announce, then vote — the village follows evidence." };
    return { key: `vote:${ph.opened}`, kind: "rule", text: "Tap a seat to vote. A tie does nothing.", why: `${ph.final ? "The final vote" : "Faisla"}: the player with the most votes is out. If two are level, nobody goes.` };
  }
  // ---- you are shooting a Teer Kaman
  if (ph.kind === "aim" && ph.shooter === v.you) {
    const k = known[ph.target]?.role;
    if (plan && k) return { key: `aim-k:${step}`, kind: "plan", text: `Your Kundli said ${nm(v, ph.target)} is ${k}. Name that.`, why: "Teer Kaman hits only on the exact role. You already know it." };
    return { key: `aim:${ph.target}`, kind: "rule", text: "Name their exact role.", why: "Right role = they're out. Wrong = you're out." };
  }
  // ---- your Bhukamp pick
  if (ph.kind === "bhukamp" && ph.actor === v.you && !(String(v.you) in ph.picks)) {
    const side = ph.dir === -1 ? "right" : "left", to = nextAlive(v, v.you, ph.dir === -1 ? -1 : 1);
    return { key: `quake:${step}`, kind: "rule", text: `Pick 1 card for ${nm(v, to)}.`, why: `Bhukamp: your chosen card goes ${side}. Everyone else's ${side} card goes ${side} by itself.` };
  }
  // ---- your turn
  if (ph.kind === "turn" && ph.seat === v.you) {
    if (plan) {
      const found = others.find((x) => isThiefRole(known[x]?.role));
      if (!thief && found !== undefined && pair("TEER_KAMAN")) return { key: `turn-tk:${step}`, kind: "plan", text: `Teer Kaman ${nm(v, found)} as ${known[found]!.role}.`, why: "Your Kundli showed their exact role, so the shot can't miss." };
      if (!thief && found !== undefined) return { key: `turn-say:${found}`, kind: "plan", text: `Announce: ${nm(v, found)} is ${known[found]!.role}.`, why: "Only you saw it. Tap their seat → Announce, so the village can vote them out." };
      const target = others.find((x) => stoneTag(x) && !isThiefRole(known[x]?.role));
      if (thief && pair("HERA_PHERI") && target !== undefined) return { key: `turn-hp:${step}`, kind: "plan", text: `${nm(v, target)} said they have the ${stoneTag(target)} Stone. Hera Pheri them.`, why: "Hera Pheri takes both of their cards — a claimed Stone comes with them." };
      if (thief && count("DAL_BADAL") > 0) return { key: `turn-db:${v.round}`, kind: "plan", text: "Under suspicion? Dal Badal shuffles roles.", why: "It shows your thief card, then swaps role cards with others — the table can't be sure who is who any more." };
      if (!thief && pair("KUNDLI")) return { key: `turn-k:${step}`, kind: "plan", text: "Kundli the player you suspect most.", why: "You'll see their exact role. Then Announce it or shoot it." };
      if (!thief && last && hand.some((c) => c === "TUNGA_STONE" || c === "BHADRA_STONE")) return { key: `turn-stone:${v.round}`, kind: "plan", text: "Last round: keep your Stone with the village.", why: "At the end, Stones a villager holds count for the village. Don't pass it to a suspect." };
    }
    const pairs = (Object.keys(CARD) as Card[]).filter((c) => pair(c) && c !== "TUNGA_STONE" && c !== "BHADRA_STONE");
    if (pairs.length) return { key: `turn-pair:${step}`, kind: "rule", text: `You can play ${cn(pairs[0])} (you hold 2).`, why: `${CARD[pairs[0]].text}` };
    return { key: `turn-pass:${step}`, kind: "rule", text: `No pair? Pass 3 cards to ${nm(v, nextAlive(v, v.you))}.`, why: "Keep any 2 cards, pass 3 face down to the next player." };
  }
  // ---- choosing what to pass
  if (ph.kind === "pass" && ph.seat === v.you) {
    const to = nextAlive(v, v.you);
    if (plan && hand.some((c) => c === "TUNGA_STONE" || c === "BHADRA_STONE"))
      return { key: `pass-stone:${step}`, kind: "plan", text: thief ? `A Stone passed to ${nm(v, to)} is theirs now.` : `Pass your Stone only if you trust ${nm(v, to)}.`, why: "Stones count for the team holding them at the end." };
    return null;
  }
  // ---- someone else's moment: a lie you can see
  if (plan && liar !== undefined && !thief) return { key: `liar:${liar}`, kind: "plan", text: `${nm(v, liar)}: "Took" a Stone, then "No Stone".`, why: "Tap them to see both in their chat. Remember it for the vote." };
  return null;
}
