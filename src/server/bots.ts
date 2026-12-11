// THE BOTS AT A SERVER TABLE (2026-11-19, revamp step 1). The bot brain is src/rules/brain.ts; this file only drives it
// from a stored game. A server call has no memory between requests, so each call rebuilds every bot's brain from the
// game's own log: it reads the OLD events quietly (beliefs only, no talk), then the NEW ones out loud (it may answer).
// What a bot already said is read back from the log, so a rebuilt bot never says the same hunch twice.
import { Brain, decide, desperate, reconsider, voteEvidence, lastWord, beforeMove, SKILLS, talkPriority, worthSaying, sayBeats, saidJust, talkyOf, type SkillName } from "@/rules/brain";
import { next } from "@/rules/rng";
import { ask, canReact, canSpeak, move, tell, type Move, type State, type Talk } from "@/rules/game";

/** how many lines one bot may say in one go — nobody blabbers (SITUATIONS.md) */
const MAX_LINES = 2;

export { talkyOf } from "@/rules/brain"; // a bot's personality comes from its name, in the sims and on the server alike

export interface BotSeat { seat: number; name: string; skill: SkillName }

/** The brains for one server call. `from`: the first event this call is about (everything before it is old news). */
export class BotTable {
  private brains = new Map<number, Brain>();
  /** one random stream per call, fixed by the game and where it is — the same call replays the same way */
  r: { rng: number };

  constructor(private bots: BotSeat[], private from: number, s: State) {
    this.r = { rng: (s.rng ^ Math.imul(from + 1, 2654435761)) >>> 0 };
  }

  has(seat: number) { return this.bots.some((b) => b.seat === seat); }

  /** the bot's brain, caught up with `s` */
  brain(seat: number, s: State): Brain {
    let b = this.brains.get(seat);
    if (!b) {
      const bot = this.bots.find((x) => x.seat === seat);
      if (!bot) throw new Error(`seat ${seat} is not a bot`);
      b = rebuild(bot, s, this.from, notesFrom(s, seat));
      this.brains.set(seat, b);
    }
    b.read(s, this.r);
    return b;
  }

  /** verdicts the bots reached this call that a later rebuild can't redo (they needed the bot's hand at the time):
   *  kept in the game's log as server-only lines (`to: []` — no phone ever sees them) */
  flush(s: State): State {
    for (const [seat, b] of this.brains) {
      for (const [n, lie] of b.noted.splice(0)) {
        if (n < this.from || b.notes.has(n)) continue;
        b.notes.set(n, lie);
        s.events.push({ n: s.events.length, to: [], type: "bot_note", msg: "", data: { seat, n, lie } });
      }
    }
    return s;
  }

  /** a bot's move now */
  decide(seat: number, s: State): Move {
    return decide(this.brain(seat, s), s, this.r);
  }
  beforeMove(seat: number, s: State, m: Move): Talk | null { const b = this.brain(seat, s), t = beforeMove(b, s, m); return t && b.exact(s, t); }

  /** ONE VOICE AT A TIME (owner 2026-11-23: "every bot chats at once — too messy and off putting"): every bot reads what
   *  just happened, but after each move only ONE bot says ONE thing out loud, and at most one whisper goes. Who speaks:
   *  a bot answering a question or defending itself first, then whoever has the most to say; the rest stay quiet. */
  talk(s: State): State {
    type Line = { seat: number; talk: Talk; prio: number };
    const said: Line[] = [];
    const priv: (() => State)[] = [], urgent: (() => State)[] = [];
    const beats: { seat: number; talk: Talk; re: number }[] = [];
    for (const bot of this.bots) {
      if (s.phase.kind === "over") return s;
      const b = this.brain(bot.seat, s);
      beats.push(...b.beats.splice(0).map((x) => ({ seat: bot.seat, ...x })));
      b.hunch(s, this.r, bigMoment(s));
      b.scheme(s, this.r);
      const may = canSpeak(s, bot.seat);
      const asks = b.asks.splice(0), tells = b.tells.splice(0), out = b.out.splice(0);
      // (owner 2026-12-10) REACTIONS any time: answering an accusation, answering any action card
      // aimed at it. Accusing, announcing, whispering: only on its own turn
      const reacts = b.react.splice(0);
      // (owner 2026-12-11) every line goes through exact(): a role named, never "a thief" / "with the village"
      const add = (talk: Talk, prio: number) => { const t = b.exact(s, talk); if (t && !saidJust(s, bot.seat, t)) said.push({ seat: bot.seat, talk: t, prio }); };
      if (canReact(s, bot.seat)) {
        const owes = b.afterShuffle(s); // (owner 2026-12-10) the argument after a Dal Badal goes first
        if (owes) add(owes, 7);
        const mineIs = b.counter(s); // (owner 2026-12-10) someone claimed my role: "I am Sarpanch", then their name
        if (mineIs) add(mineIs, 6);
        for (const t of b.defend(s)) add(t, talkPriority(s, bot.seat, t) + 3); // answer an accusation first
        for (const t of reacts.filter((t) => worthSaying(s, bot.seat, t)).slice(0, MAX_LINES)) add(t, talkPriority(s, bot.seat, t) + 2);
      }
      if (!may) continue;
      const found = b.foundStone(s); // (owner 2026-12-10) "Chirag has the Tunga Stone": not held back by one line a round
      if (found) add(found, 5);
      for (const t of out.filter((t) => worthSaying(s, bot.seat, t)).slice(0, MAX_LINES)) add(t, talkPriority(s, bot.seat, t));
      for (const a of asks) { priv.push(() => ask(s, bot.seat, a.to, a.card)); }
      for (const w of tells) { const wt = b.exact(s, w.talk); if (wt) (desperate(s, bot.seat) ? urgent : priv).push(() => tell(s, bot.seat, w.to, wt)); }
    }
    // (owner 2026-12-11) reactions to the card first, each its own beat
    { const at = s; s = sayBeats(s, beats, (seat, t) => this.brain(seat, at).exact(at, t)); }
    if (priv.length && s.phase.kind !== "over") {
      const pick = priv[Math.floor(next(this.r) * priv.length)];
      try { s = pick(); } catch { /* the seats moved since: skip it */ }
    }
    // (owner 2026-12-08) a bot about to lose whispers too, on top of the one whisper per move (at most 2 more)
    for (const w of urgent.slice(0, 2)) { if (s.phase.kind === "over") break; try { s = w(); } catch { /* seats moved */ } }
    if (said.length && s.phase.kind !== "over") {
      const top = Math.max(...said.map((l) => l.prio));
      const best = said.filter((l) => l.prio === top);
      const l = best[Math.floor(next(this.r) * best.length)];
      s = move(s, l.seat, { kind: "say", talk: l.talk });
    }
    return s;
  }

  /** (owner 2026-12-09) a vote is open: a bot that hasn't voted yet says its hard evidence FIRST (at most 2 lines);
   *  (owner 2026-12-10) at the FINAL vote every living bot has its last word */
  evidence(s: State): State {
    const ph = s.phase;
    if (ph.kind !== "vote") return s;
    let lines = 0;
    for (const bot of this.bots) {
      if (s.phase.kind !== "vote" || (lines >= 2 && !s.phase.final)) break;
      if (bot.seat in (s.phase.ballots as Record<number, unknown>) || !canSpeak(s, bot.seat)) continue;
      const b = this.brain(bot.seat, s), t = s.phase.final ? lastWord(b, s) : voteEvidence(b, s);
      const te = t && b.exact(s, t); if (te) { s = move(s, bot.seat, { kind: "say", talk: te }); lines++; }
    }
    return s;
  }

  /** THE OPEN VOTE (owner 2026-11-22): bots that already voted look at the live count and may swing (reconsider) */
  revote(s: State): State {
    for (let look = 0; look < 3 && s.phase.kind === "vote"; look++) {
      let moved = false;
      for (const bot of this.bots) {
        if (s.phase.kind !== "vote") return s;
        const m = reconsider(this.brain(bot.seat, s), s);
        if (m) { s = move(s, bot.seat, m); moved = true; }
      }
      if (!moved) break;
    }
    return s;
  }

  /** the start of the game: some bots say who they are (a thief lies), as in playGame */
  opening(s: State): State {
    for (const bot of this.bots) {
      const b = this.brain(bot.seat, s);
      if (next(this.r) < 0.3 && canSpeak(s, bot.seat)) s = move(s, bot.seat, { kind: "say", talk: claimFor(b, s) });
    }
    return s;
  }

  /** a Teer Kaman is aimed at a bot: it usually says who it is before the shot (once per aim) */
  aimed(s: State): State {
    const ph = s.phase;
    if (ph.kind !== "aim" || !this.has(ph.target)) return s;
    const since = lastIndex(s, (e) => e.type === "play" && (e.data as { card?: string })?.card === "TEER_KAMAN");
    if (s.events.slice(since).some((e) => e.type === "say" && (e.data as { seat?: number })?.seat === ph.target)) return s;
    const b = this.brain(ph.target, s);
    if (next(this.r) < 0.7) s = move(s, ph.target, { kind: "say", talk: claimFor(b, s) });
    return s;
  }
}

/** a bot's brain from the log: everything before `from` read quietly (beliefs only, no talk), then what it already said */
export function rebuild(bot: BotSeat, s: State, from: number, notes: Map<number, boolean>): Brain {
  const b = new Brain(bot.seat, SKILLS[bot.skill] ?? SKILLS.average, talkyOf(bot.name), s);
  b.notes = notes;
  // the random stream used here is thrown away, and so is any talk it would have made
  b.read({ ...s, events: s.events.slice(0, Math.min(from, s.events.length)) }, { rng: 1 });
  b.out = []; b.react = []; b.beats = []; b.noted = []; b.askedMe = []; b.tells = []; b.asks = [];
  remember(b, s);
  return b;
}

function notesFrom(s: State, seat: number): Map<number, boolean> {
  const m = new Map<number, boolean>();
  for (const e of s.events) if (e.type === "bot_note" && e.data?.seat === seat) m.set(e.data.n as number, Boolean(e.data.lie));
  return m;
}

// (owner 2026-11-22) speaking for itself a bot says its side only — never a role (see Brain.selfLine)
const claimFor = (b: Brain, s: State): Talk => b.selfLine(s);

function lastIndex(s: State, f: (e: State["events"][number]) => boolean): number {
  for (let i = s.events.length - 1; i >= 0; i--) if (f(s.events[i])) return i;
  return 0;
}

/** a big moment is open (a vote, a Teer Kaman aim): the event it opened with, so a hunch resurfaces once per moment */
function bigMoment(s: State): number | null {
  const k = s.phase.kind;
  if (k === "vote") return lastIndex(s, (e) => e.type === "vote");
  if (k === "aim") return lastIndex(s, (e) => e.type === "play" && (e.data as { card?: string })?.card === "TEER_KAMAN");
  return null;
}

/** what this bot already said, read back from the log: hunches said, accusers answered, the moment last resurfaced at */
function remember(b: Brain, s: State) {
  b.hunched.clear(); b.answered.clear(); b.resurfaced = -1; b.hunchRound = 0;
  let round = 1, moment = -1;
  for (const e of s.events) {
    // (owner 2026-12-10) a Dal Badal: hunches about the shuffled players were about their old cards
    if (e.type === "dal_badal") { const d = e.data as { seat: number; targets: number[] }; for (const x of [d.seat, ...d.targets]) { b.hunched.delete(x); b.answered.delete(x); } }
    if (e.type === "round") round = (e.data as { round: number }).round;
    if (e.type === "vote" || (e.type === "play" && (e.data as { card?: string })?.card === "TEER_KAMAN")) moment = e.n;
    if (e.type !== "say" || (e.data as { seat?: number })?.seat !== b.seat) continue;
    const t = (e.data as { talk: Talk }).talk;
    if (t.t !== "accuse") continue;
    if (b.hunched.size < 2) b.hunched.add(t.target);
    b.answered.add(t.target);
    b.hunchRound = round;
    if (moment >= 0) b.resurfaced = moment;
  }
}

