// THE BOT BRAIN on the new rules (2026-11-17). Moved from src/server/deduce.ts (exact deduction, DeepRole-style) and
// docs/BOT_LOGIC.md (approved 2026-10-14: bots reason like players; nothing here exists to balance the game), plus the
// owner's 2026-11-17 points (docs/SITUATIONS.md): memory fades turn by turn, big moments fade slower, impressions stay,
// a hunch is said once and RESURFACES at big moments, nobody blabbers, out players keep talking.
//
// A bot holds every placement of the thieves round the table and its weight:
//   · facts DELETE placements (my role, my Kundli read, a role card shown to me, a Dal Badal thief's reveal, "the game
//     isn't over")
//   · everything else WEIGHS them (claims, accusations, ballots, Teer Kaman aims, Stone thefts), and that evidence fades
// A bot reads ONLY what its seat may see: public events, events sent to it, its own hand and role card.
import { next } from "./rng";
import { canReact, canSpeak,
  type Action, type Ballot, type Card, canDalBadal, closeVoteNow, isStone, living, type Move, move, newGame, nextLiving, type Side,
  type State, type Talk, tkRoles, waitingOn, ask, tell, prevLiving, type Dir, findOf, type Find,
} from "./game";

const THIEF_ROLES = ["Chor", "Lootera", "Gunda", "Daku"];
const sideOf = (role: string): Side => (THIEF_ROLES.includes(role) ? "T" : "V");
type R = { rng: number };

export type SkillName = "casual" | "average" | "sharp";
/** HUMAN HABITS (owner 2026-11-23, research in chat: Asch, cascades, babble, Bond & DePaulo, Mafia/Werewolf/Clocktower
 *  community tells). casual = a beginner, sharp = a skilled player. Each number is a chance (0-1) unless said. A bot's
 *  personality (from its name) scales each habit 0.6-1.4x, so the same name plays the same way every game. */
export interface Habits {
  herd: number; anchor: number; switchy: number; revenge: number; gut: number; bus: number; middle: number; liar: number;
  defensive: number; loud: number; truth: number; tunnel: number; evidence: number; counter: number; fight: number;
  flail: number; lurk: number; buddy: number; revouch: number; dupClaim: number; slip: number; emoji: number;
  pairAct: number; tkGut: number; blurt: number; faislaEarly: number; tkWrong: number; sit: number; careless: number;
  confirm: number; stoneSlip: number; dbMiss: number; stoneBait: number; hold: number; target: number; outTell: number;
  lastClaim: number; lieCatch: number;
}
export interface Skill extends Habits {
  name: SkillName;
  /** how much a turn-old SMALL piece of evidence still counts (claims, ballots) */
  memory: number;
  /** big moments (Kundli, Teer Kaman, a Stone stolen, a Dal Badal, a Faisla) fade this much slower */
  bigSlower: number;
  /** chance of pinning a remembered accusation on the wrong player (a neighbour) */
  mixUp: number;
  /** chance a thief bot tells a lie where it could (else silent) */
  lies: number;
}
// VOTING   herd: joins the leader (Asch/cascades) · anchor: the first ballot's weight (x) · switchy: last-second switch ·
//          revenge: votes its accuser · gut: votes on a feeling · bus: thief votes out a doomed partner (a common
//          MISTAKE, so beginners more) · middle: thief joins a pile-on in the middle, never first · liar: votes a caught liar
// READING  lieCatch: catches a provable lie (Bond & DePaulo 54%) · defensive: "defending = guilty" (wrong) · loud: follows
//          the most talkative (babble) · truth: believes claims (truth bias) · tunnel: locks on its first suspect ·
//          evidence: weighs accusations by what's behind them, reads "busy, never names", words vs votes, whisper pairs,
//          "jumps on a panicking player" (flailing data 35% vs 26%), a cheer at the wrong moment
// TALK     counter: accused -> accuses back · fight: speaks up for a trusted player on the block · flail: panics when
//          the vote is on it · lurk: thief talks without naming · buddy: thief befriends one villager · revouch: speaks
//          for trusted players again (goldfish memory) · dupClaim: thief claims a villager's role · slip: thief tells
//          two stories · emoji: thief cheers at a villager's fall
// CARDS    pairAct: plays a pair just to act · tkGut: Teer Kaman on a hunch · blurt: says a Talashi at once · faislaEarly ·
//          tkWrong: right side, wrong role · sit: never fires a weapon pair · careless: passes without a plan · confirm:
//          holding a result, says it again at the vote · stoneSlip: plays a pair and passes its Stone · dbMiss: Dal
//          Badal never/too early · stoneBait: thief fakes "I have the Stone" · hold: keeps a Kundli for a trusted
//          neighbour · target: thief aims at the obvious villager, the persuader, the hunter, the quiet one ·
//          outTell: out, tells all · lastClaim: last round, villagers claim the truth
export const SKILLS: Record<SkillName, Skill> = {
  casual: { name: "casual", memory: 0.8, bigSlower: 0.4, mixUp: 0.06, lies: 0.5, lieCatch: 0.55,
    herd: 0.7, anchor: 2, switchy: 0.4, revenge: 0.35, gut: 0.3, bus: 0.25, middle: 0, liar: 0.5,
    defensive: 0.6, loud: 0.5, truth: 0.6, tunnel: 0.5, evidence: 0, counter: 0.9, fight: 0.6, flail: 0.6, lurk: 0,
    buddy: 0, revouch: 0.3, dupClaim: 0, slip: 0.3, emoji: 0.3, pairAct: 0.4, tkGut: 0.3, blurt: 0.7, faislaEarly: 0.3,
    tkWrong: 0.4, sit: 0.25, careless: 0.5, confirm: 0.8, stoneSlip: 0.15, dbMiss: 0.3, stoneBait: 0, hold: 0.1,
    target: 0, outTell: 0.7, lastClaim: 0.5 },
  average: { name: "average", memory: 0.9, bigSlower: 0.4, mixUp: 0.03, lies: 0.75, lieCatch: 0.75,
    herd: 0.55, anchor: 1.5, switchy: 0.25, revenge: 0.2, gut: 0.18, bus: 0.17, middle: 0.3, liar: 0.65,
    defensive: 0.3, loud: 0.35, truth: 0.5, tunnel: 0.3, evidence: 0.5, counter: 0.75, fight: 0.65, flail: 0.45, lurk: 0.25,
    buddy: 0.2, revouch: 0.5, dupClaim: 0.15, slip: 0.15, emoji: 0.15, pairAct: 0.25, tkGut: 0.15, blurt: 0.5,
    faislaEarly: 0.15, tkWrong: 0.25, sit: 0.15, careless: 0.25, confirm: 0.55, stoneSlip: 0.08, dbMiss: 0.15,
    stoneBait: 0.15, hold: 0.25, target: 0.3, outTell: 0.6, lastClaim: 0.65 },
  sharp: { name: "sharp", memory: 0.97, bigSlower: 0.3, mixUp: 0, lies: 0.95, lieCatch: 0.95,
    herd: 0.4, anchor: 1, switchy: 0.15, revenge: 0.1, gut: 0.08, bus: 0.1, middle: 0.6, liar: 0.8,
    defensive: 0.1, loud: 0.2, truth: 0.4, tunnel: 0.1, evidence: 1, counter: 0.6, fight: 0.7, flail: 0.3, lurk: 0.5,
    buddy: 0.4, revouch: 0.7, dupClaim: 0.3, slip: 0.05, emoji: 0.05, pairAct: 0.1, tkGut: 0.05, blurt: 0.25,
    faislaEarly: 0.05, tkWrong: 0.1, sit: 0.05, careless: 0.05, confirm: 0.3, stoneSlip: 0.02, dbMiss: 0.05,
    stoneBait: 0.3, hold: 0.4, target: 0.6, outTell: 0.5, lastClaim: 0.8 },
};
/** BRAIN_HABITS=0 switches every habit off (the clean bots of 2026-11-22), for an A/B */
const HABITS_ON = ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.BRAIN_HABITS ?? "1") !== "0";
/** BRAIN_OFF=herd,gut,... switches single habits off, for an A/B */
const OFF = (((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.BRAIN_OFF) ?? "").split(",");
const frac = (x: number) => x - Math.floor(x);
function hashStr(str: string) { let h = 2166136261; for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h; }
/** a small stable number per name: how talkative that bot is (0.45-0.9) — and, through rate(), its whole personality */
export function talkyOf(name: string): number { return 0.45 + (hashStr(name) % 1000) / 1000 * 0.45; }

/** behaviour model (from deduce.ts MODEL) */
// feature switches for scripts/ab-brain.mts: K Kundli always spoken · S scheme (leverage + trust) · T Teer Kaman fired ·
// V live vote · P pressure · C passing on purpose · A asking for cards (owner 2026-11-21/22)
// L last pile safe · F final vote weighs Stones
// H hold the Stone (no pair play that would pass it on) · Q read the quiet-pass tell · X villagers hunt a quiet suspect
// W follow the Stones as cards move (owner 2026-11-24) · D after a Dal Badal: old talk forgotten, new roles argued (2026-12-10)
// (owner 2026-12-10, game LKTGJ) 1 counter-claim as a reaction · 2 villagers never lie about their role · 3 a Stone found by
// Talashi is remembered and told · 4 a villager holds its vote on a suspect about to go out
// 5 the last word: at the final vote every living bot makes its case before it votes
const EXP = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.BRAIN_EXP ?? "KSTVPCALFHQXWD123456";
const ENV = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const TRY = ENV.BRAIN_TRY ?? "";
const M = { honest: 0.9, hunch: 1.6, ballot: 1.4, aim: 0.7, liar: 0.6, steal: 1.5 };
const BIG = new Set(["kundli", "teer_kaman", "robbed", "dal_badal", "tally"]);

/** one key per secret (who it is about + what) so each is told to each friend once */
function tellKey(k: Talk): string {
  return k.t === "claim" ? `me:${k.role}` : "target" in k ? `${k.t}:${k.target}:${"role" in k ? k.role : ""}` : k.t;
}

function placements(n: number, k: number): number[] {
  const out: number[] = [];
  const go = (start: number, left: number, mask: number) => {
    if (!left) { out.push(mask); return; }
    for (let i = start; i <= n - left; i++) go(i + 1, left - 1, mask | (1 << i));
  };
  go(0, k, 0);
  return out;
}
function permutations(n: number): number[][] {
  if (n <= 1) return [[0]];
  return permutations(n - 1).flatMap((p) => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)]));
}

export class Brain {
  H: number[]; index: Map<number, number>;
  /** facts: 1 = possible, 0 = ruled out (never fades) */
  fact: Float64Array;
  /** fading evidence, as log-weights: small fades by memory per turn, big by memory^bigSlower */
  small: Float64Array; big: Float64Array;
  seen = 0; turns = 0;
  /** my facts about roles */
  known: Record<number, string> = {};
  stone: Record<number, number> = {};
  /** (owner 2026-11-24: "bots find the last Stone") W: a Stone moves with the cards — the chance the face-down pile holds
   *  one, what a player keeps after a forced pass (the 2 they took), and whether this turn's player played Dal Badal */
  pileStone = 0; keepStone: Record<number, number> = {}; dbBy = -1;
  claims: Record<number, string> = {};
  /** the role each player last claimed OUT LOUD (claims also holds what was whispered to me) */
  loudClaims: Record<number, string> = {};
  /** a Stone my Talashi saw: seat -> which */
  sawStone: Record<number, Card> = {};
  /** (owner 2026-11-21: "why can't bots pass info to bots they trust") roles OTHERS say they saw (Kundli): seat → { role, from } */
  told: Record<number, { role: string; from: number }> = {};
  accusedMe: Record<number, number> = {};
  /** (owner 2026-11-22: "whoever loses the Stone knows where it is — leverage") Stones I passed or lost: seat → which */
  stoneWent: Record<number, Card[]> = {};
  /** (owner 2026-12-09) the Stone TAGS on the table, as a player reads them: who said they / someone holds a Stone, and
   *  who then took that player's cards with Hera Pheri — the tag travels with the cards */
  claimed: Record<number, Card | "STONE"> = {};
  /** (owner 2026-12-09 "bots should defend the accusations too") accusations against me not yet answered: kept until
   *  I may speak (my turn, a vote), then answered — before, an answer off my turn was dropped */
  owed = new Map<number, "role" | "stone">();
  /** the accuser I still name back after my own answer went out (defend) */
  backAt: number | null = null;
  private iAccused = new Set<number>();
  took: Record<number, { from: number; which: Card | "STONE" }> = {};
  /** the big plays I have already made with what I know (said once each) */
  played = new Set<string>();
  /** the round the log has reached as I read it */
  atRound = 1;
  /** whose turn it is, did they play, and how often each player has passed without playing (the Stone tell) */
  turnOf = -1; turnPlayed = false; quiet: Record<number, number> = {};
  /** questions put to ME (owner 2026-11-22): who asked, what, and whether by whisper — I choose whether and how to answer */
  askedMe: { from: number; what: "role" | "stone"; priv: boolean; n?: number }[] = [];
  /** (2026-12-03) the log number of my last role / Stone answer — rebuilt from the log, so a re-made bot never repeats */
  answeredAt: Record<string, number> = {};
  private hearingPrivate = false;
  /** secrets I want to tell this call, each to ONE player I trust (a whisper) */
  tells: { to: number; talk: Talk }[] = [];
  /** cards I want to ask for this call: whispered to the player who passes to me */
  asks: { to: number; card: Card }[] = [];
  /** who asked ME for a card (the latest ask from each player) */
  askedBy: Record<number, Card> = {};
  /** hunches already said (so nobody blabbers) and the big moment they last resurfaced at */
  hunched = new Set<number>(); resurfaced = -1; hunchRound = 0;
  /** accusers I already answered (nobody blabbers: one answer per accuser) */
  answered = new Set<number>();
  /** how many times the table has pointed at each player (accusations, "I saw a thief role") — the table's mood */
  pointed: Record<number, number> = {};
  private pCache: { at: number; alive: number; p: number[] } | null = null;
  out: Talk[] = [];
  /** REACTIONS (owner 2026-12-10): what it says back to any action card aimed at it — these go out
   *  any time (canReact), like a defence; everything else it says (out) waits for its own turn (canSpeak) */
  react: Talk[] = [];
  /** (owner 2026-12-11) REACTIONS to a card, said straight after it, each its own beat: re = the card's event */
  beats: { talk: Talk; re: number }[] = [];
  private cardAt = -1; private quake = false; private tkHit = false;
  private beat(t: Talk) { if (this.beats.filter((x) => x.re === this.cardAt).length < 2) this.beats.push({ talk: t, re: this.cardAt }); }
  /** verdicts that needed my hand at the time (a Talashi claim about me), by event number: given (a rebuilt bot) and made */
  notes = new Map<number, boolean>();
  noted: [number, boolean][] = [];
  n: number; K: number;
  /** habits' memory (all rebuilt the same from the log): how much each player talked / named someone, who accused whom,
   *  caught liars, whispers between two players, who voted for me or a known partner, how often a player was vouched */
  said: Record<number, number> = {}; named: Record<number, number> = {}; accusedBy: Record<number, Set<number>> = {};
  liars = new Set<number>(); wp: Record<string, number> = {}; hunter: Record<number, number> = {}; vouched: Record<number, number> = {};
  firstHunch: number | null = null; myClaim: string | null = null; lastOut: number | null = null; outAt = -1; gone = new Set<number>();
  /** AFTER A DAL BADAL (owner 2026-12-10 "everyone had to logically reveal their new roles to win"): the last one — its event,
   *  the 4 seats it shuffled, my side before it, and whether someone has asked for my role since */
  db: { at: number; seats: number[]; was: Side; asked: boolean } | null = null;
  private salt: number;

  constructor(public seat: number, public skill: Skill, public talky: number, s: State) {
    this.salt = hashStr(s.players.map((q) => q.name).join("|") + s.rolesInPlay.join(","));
    this.n = s.players.length;
    this.K = s.rolesInPlay.filter((r) => sideOf(r) === "T").length; // [1.4c] the count is public
    this.H = placements(this.n, this.K);
    this.index = new Map(this.H.map((h, i) => [h, i]));
    this.fact = new Float64Array(this.H.length).fill(1);
    this.small = new Float64Array(this.H.length);
    this.big = new Float64Array(this.H.length);
  }
  isT(h: number, x: number) { return (h >> x) & 1; }
  /** a habit's chance for THIS bot: its skill's rate x its personality (0.6-1.4, fixed by its talkiness = its name) */
  rate(k: keyof Habits): number {
    if (!HABITS_ON) return k === "lieCatch" || k === "anchor" ? 1 : k === "counter" || k === "blurt" ? this.talky * 0.7 : 0;
    const v = OFF.includes(k) ? (k === "anchor" || k === "lieCatch" ? 1 : 0) : this.skill[k];
    if (k === "anchor" || k === "lieCatch") return v;
    return Math.max(0, Math.min(1, v * (0.6 + 0.8 * frac(Math.sin(this.talky * 10007 + (hashStr(k) % 997)) * 43758.5453))));
  }
  /** a fixed coin for one decision (the same on every server rebuild of this bot in this game) */
  roll(key: string): number { return frac(Math.sin((this.salt % 100003) + (this.seat + 1) * 7919 + (hashStr(key) % 100019)) * 43758.5453); }
  /** did I already say something since event n (matching f)? (once-per-vote / once-per-round talk, kept in the log) */
  saidSince(s: State, n: number, f: (k: Talk) => boolean = () => true): boolean {
    for (let i = Math.max(0, n); i < s.events.length; i++) {
      const e = s.events[i]; const d = e.data as { seat?: number; talk?: Talk } | undefined;
      if (e.type === "say" && d?.seat === this.seat && d.talk && f(d.talk)) return true;
    }
    return false;
  }
  roundStart(s: State): number { for (let i = s.events.length - 1; i >= 0; i--) if (s.events[i].type === "round") return i; return 0; }
  /** someone I trust: known to be on my side, or (a villager) clearly less suspect than an unknown seat */
  /** (owner 2026-12-09) my answer to the accusations against me, said when I may speak: who I am / "I have no Stone",
   *  and the accuser named back (a villager names back one it doesn't trust; a thief any non-partner). At most 2 lines. */
  defend(s: State): Talk[] {
    const me = this.me(s);
    if (!me.alive) return [];
    // (owner 2026-12-11, game VXPSY) my own line went out: now the accuser, named back with a thief role
    if (!this.owed.size) {
      const x = this.backAt;
      if (x === null || !s.players[x]?.alive || this.iAccused.has(x)) return [];
      const partner = this.known[x] !== undefined && sideOf(this.known[x]) === "T";
      return (this.side(s) === "V" ? !this.trusts(s, x) : !partner) ? [{ t: "accuse", target: x }] : [];
    }
    const mine = this.side(s), holds = me.hand.some(isStone);
    for (const [x, kind] of this.owed) {
      if (!s.players[x]?.alive) continue;
      return [kind === "stone" && (mine === "T" || !holds) ? { t: "stone", target: this.seat, has: false } : this.selfLine(s)];
    }
    return [];
  }
  trusts(s: State, x: number): boolean { return this.known[x] ? sideOf(this.known[x]) === this.side(s) : this.side(s) === "V" && this.p(s)[x] < this.trust(0.15); }
  /** (kept 2026-11-23, off with BRAIN_TRY=-R) "below x is someone I trust" was tuned at 5 players (an unknown seat = 25% thief). At 12 players an
   *  unknown seat is 45% thief, so nobody ever got under 0.2 and villagers never trusted, told or traded. Scale the bar. */
  trust(x: number) { const prior = this.K / Math.max(1, this.n - 1); return !TRY.includes("-R") ? Math.min(x * prior / 0.25, prior * 0.9) : x; }
  me(s: State) { return s.players[this.seat]; }
  side(s: State) { return this.me(s).side; }
  /** my side as far as the events read so far go — what a weight must use, so reading the log later gives the same */
  sideThen(s: State): Side { const r = this.known[this.seat]; return r ? sideOf(r) : this.side(s); }

  private setFact(x: number, side: Side) {
    this.pCache = null; for (let i = 0; i < this.H.length; i++) if ((this.isT(this.H[i], x) === 1) !== (side === "T")) this.fact[i] = 0; }
  private weigh(type: string, f: (h: number) => number) {
    this.pCache = null;
    const L = BIG.has(type) ? this.big : this.small;
    for (let i = 0; i < this.H.length; i++) { const v = f(this.H[i]); L[i] += Math.log(Math.max(v, 1e-6)); }
  }
  /** one turn passes: evidence fades (impressions stay — the log-weights shrink toward even, they don't vanish) */
  private fade() {
    this.pCache = null;
    // memory is per ROUND (a round is n turns): people remember the last round well, earlier rounds less
    const a = Math.pow(this.skill.memory, 1 / this.n), b = Math.pow(a, this.skill.bigSlower);
    for (let i = 0; i < this.H.length; i++) { this.small[i] *= a; this.big[i] *= b; }
  }

  /** P(thief) for every seat */
  p(s: State): number[] {
    const alive = s.players.reduce((a, q) => (q.alive ? a | (1 << q.seat) : a), 0);
    if (this.pCache && this.pCache.at === this.seen && this.pCache.alive === alive) return this.pCache.p;
    const res = this.pRaw(alive);
    this.pCache = { at: this.seen, alive, p: res };
    return res;
  }
  private pRaw(alive: number): number[] {
    const w = this.H.map((h, i) => (this.fact[i] && (h & alive) ? Math.exp(this.small[i] + this.big[i]) : 0));
    let t = w.reduce((a, b) => a + b, 0);
    if (!t) { w.fill(1); t = w.length; }
    const out = Array<number>(this.n).fill(0);
    this.H.forEach((h, i) => { for (let x = 0; x < this.n; x++) if (this.isT(h, x)) out[x] += w[i] / t; });
    return out;
  }

  /** a deterministic little coin per (bot, event) — for mix-ups */
  private coin(n: number) { const x = Math.sin((this.seat + 1) * 9301 + n * 49297) * 233280; return x - Math.floor(x); }

  /** W — FOLLOW THE STONES (owner 2026-11-24): a Stone can't be played, so it travels only with passed cards. Every
   *  public move tells me where a Stone I believed in has gone: a forced pass (after a pair) sends ALL of it to the pile,
   *  a chosen pass sends some, the next player picks the pile up, Hera Pheri / a hit / a Faisla-out hand the 2 taken cards
   *  to the player who took them, an out player holds nothing. Once I know where both Stones are, nobody else has one. */
  private follow(type: string, d: Record<string, unknown>, actor: number | undefined, myStones: number) {
    const me = this.seat, st = this.stone;
    const or = (a: number, b: number) => 1 - (1 - a) * (1 - b);
    switch (type) {
      case "turn":
        if (actor !== undefined && actor !== me) st[actor] = or(st[actor] ?? 0, this.pileStone);
        this.pileStone = 0; this.dbBy = -1;
        break;
      case "dal_badal": if (actor === this.turnOf) this.dbBy = actor; break;
      case "play":
        if (d.card === "HERA_PHERI" && actor !== undefined && typeof d.target === "number" && actor !== me) {
          this.keepStone[actor] = d.target === me ? 0 : st[d.target] ?? 0; // what I lost, the "robbed" event tells me
          if (d.target !== me) st[d.target] = 0; // they draw 2 fresh cards — no Stone is in the deck
        }
        break;
      case "out": {
        const v = d.seat as number | undefined;
        if (v === undefined || v === me) break;
        if (v === this.turnOf) this.pileStone = or(this.pileStone, st[v] ?? 0); // a missed shot / a caller out: their 3 are the pile
        else if (this.turnOf !== me && this.keepStone[this.turnOf] === undefined) this.keepStone[this.turnOf] = st[v] ?? 0; // hit / Faisla-out: the 2 go to the taker
        st[v] = 0;
        break;
      }
      case "pass": {
        if (actor === undefined || actor === me) { this.pileStone = 0; delete this.keepStone[me]; break; } // mine: "gave" says
        const had = st[actor] ?? 0;
        const share = !d.auto ? 0.35 : this.dbBy === actor ? 0.75 : 1;
        this.pileStone = had * share;
        st[actor] = this.keepStone[actor] !== undefined ? this.keepStone[actor] : had * (1 - share);
        delete this.keepStone[actor];
        break;
      }
    }
    // both Stones found (in my hand or known for sure): nobody else holds one
    const sure = Object.entries(st).filter(([x, v]) => Number(x) !== me && v >= 0.99).map(([x]) => Number(x));
    if (myStones + sure.length >= 2) {
      for (const x of Object.keys(st)) if (!sure.includes(Number(x)) && Number(x) !== me) st[Number(x)] = 0;
      this.pileStone = 0;
    }
  }

  read(s: State, r: R) {
    // what it says while reading a card aimed at it is a REACTION (moved from out to react after that event)
    let from = this.out.length, aimed = false;
    for (; this.seen < s.events.length; this.seen++) {
      if (aimed) this.react.push(...this.out.splice(from));
      from = this.out.length; aimed = false;
      const e = s.events[this.seen];
      if (e.to !== "all" && !e.to.includes(this.seat)) continue;
      const d = (e.data ?? {}) as Record<string, unknown>;
      aimed = aimedAt(e.type, d, this.seat);
      const actor = d.seat as number | undefined;
      let target = d.target as number | undefined;
      if ((e.type === "play" || e.type === "dal_badal") && actor === this.turnOf) this.turnPlayed = true;
      if (e.to === "all" && ["play", "teer_kaman", "dal_badal", "tally", "out"].includes(e.type)) this.cardAt = e.n;
      if (e.type === "play" && d.card === "BHUKAMP") this.quake = true;
      if (e.type === "teer_kaman") this.tkHit = Boolean(d.hit);
      if (EXP.includes("W") && e.to === "all") this.follow(e.type, d, actor, (s.players[this.seat]?.hand ?? []).filter(isStone).length);
      switch (e.type) {
        case "turn": this.turns++; this.fade(); this.turnOf = actor ?? -1; this.turnPlayed = false; break;
        case "role": this.known[this.seat] = d.role as string; this.setFact(this.seat, d.side as Side);
          // (owner 2026-12-11) shuffled by a Dal Badal: "Now Teacher." / "Still Baba." at once
          if (this.db && e.n > this.db.at && this.db.seats.includes(this.seat) && s.players[this.seat]?.alive) this.beat(this.selfLine(s));
          break;
        case "kundli": case "teer_kaman_shown": {
          const role = d.role as string;
          this.known[target!] = role;
          this.setFact(target!, sideOf(role));
          // (owner 2026-11-21, game NRMFZ: two villagers did a Kundli and neither said a word) a Kundli ALWAYS gets a word
          if (e.type === "kundli" && (EXP.includes("K") || next(r) < this.talky)) {
            // (owner 2026-12-11) the first word about it is a REACTION: said at once, its own beat
            const k0 = this.out.length;
            this.speakAboutRole(s, target!, role, r);
            if (this.out.length > k0) { const [t] = this.out.splice(k0, 1); this.beat(t); }
          }
          // (owner 2026-12-11) the shooter says what the card showed: a hit is public anyway; a missed thief may frame
          if (e.type === "teer_kaman_shown") {
            const lie = !this.tkHit && this.side(s) === "T" && sideOf(role) === "V" && next(r) < this.skill.lies ? this.thiefGuess(s, target!) : null;
            this.beat({ t: "saw_role", target: target!, role: lie ?? role });
          }
          break;
        }
        case "talashi": {
          const cards = d.cards as Card[];
          this.stone[target!] = cards.some(isStone) ? 1 : 0;
          if (cards.some(isStone)) this.sawStone[target!] = cards.find(isStone)!; else delete this.sawStone[target!];
          // (owner 2026-12-11 "after Talashi the bot should say it found a Stone, nothing, or Dal Badal") always, at once:
          // a villager says the truth; a thief hides a Stone it wants (or a Dal Badal), now and then frames a villager
          this.beat({ t: "found", target: target!, what: this.cover(s, findOf(cards), r, target!) });
          break;
        }
        case "play": {
          // a Hera Pheri on a player is a choice of whom to rob: a thief robs villagers it thinks have a Stone, a villager robs suspects
          if (d.card === "HERA_PHERI" && actor !== undefined && target !== undefined && actor !== this.seat)
            this.weigh("robbed", (h) => (this.isT(h, actor) !== this.isT(h, target!) ? M.steal : 1) / M.steal);
          // (owner 2026-12-09) the Stone tag moves with the cards: robbing a player who said they hold a Stone
          if (d.card === "HERA_PHERI" && actor !== undefined && target !== undefined && this.claimed[target] !== undefined) {
            const which = this.claimed[target];
            delete this.claimed[target]; this.claimed[actor] = which;
            this.took[actor] = { from: target, which };
            delete this.took[target];
            if (actor !== this.seat && target !== this.seat && this.sideThen(s) === "V") this.weigh("robbed", (h) => (this.isT(h, actor) ? 1.5 : 1));
          }
          break;
        }
        case "robbed": {
          const lost = (d.cards as Card[]).some(isStone);
          const stealer = [...s.events].slice(0, e.n).reverse().find((x) => x.type === "play" && (x.data as { card?: string })?.card === "HERA_PHERI");
          const by = (stealer?.data as { seat?: number })?.seat;
          if (by !== undefined) {
            // W: the 2 taken stay with them, their own 3 go on — so it's the 2 they KEEP that hold my Stone
            if (EXP.includes("W")) this.keepStone[by] = lost ? 1 : 0;
            else this.stone[by] = lost ? 1 : this.stone[by] ?? 0;
            if (lost) this.stoneWent[by] = (d.cards as Card[]).filter(isStone);
            // I'm a villager robbed of a Stone: the robber is more likely a thief (big moment)
            if (lost && this.sideThen(s) === "V") this.weigh("robbed", (h) => (this.isT(h, by) ? 2 : 1));
            // (owner 2026-12-10) the game tags nothing on a Hera Pheri: a robbed villager marks it, as a player would —
            // "X has the Tunga Stone", "I have no Stone"
            // (owner 2026-12-11) at once, its own beat: "My Tunga Stone!" then the robber's role
            const which = (d.cards as Card[]).find(isStone) as "TUNGA_STONE" | "BHADRA_STONE" | undefined;
            if (lost && (this.sideThen(s) === "V" || next(r) < this.talky)) {
              this.beat({ t: "lost", target: by, which, how: "robbed" });
              if (this.p(s)[by] > 0.2 || this.side(s) === "V") this.beat({ t: "accuse", target: by });
            }
          }
          break;
        }
        case "whisper": { // an ask for a card, to me
          if (d.ask && d.to === this.seat && typeof actor === "number") this.askedBy[actor] = d.ask as Card;
          if (actor === this.seat && d.ask) this.played.add(`ask:${this.atRound}`);
          // a TOLD secret (a role, a Kundli seen): mine already sent, or one to me — heard like talk, from someone who chose me
          if (d.talk && actor === this.seat) {
            this.noteAnswer(d.talk as Talk, e.n);
            this.played.add(`tell:${d.to}:${tellKey(d.talk as Talk)}`); if ((d.talk as Talk).t === "claim") this.played.add(`tell:${d.to}:fake`);
            // (2026-12-01 fix) a question I WHISPERED counts as asked, same as out loud — before, a rebuilt bot asked it again every move
            const k = d.talk as Talk;
            if (k.t === "ask") { this.played.add(`asked:${k.what}:${k.target}`); this.played.add(`askq:${this.atRound}`); }
          }
          // (owner 2026-12-05) a GROUP chat I'm in is heard like a whisper to me; a question there I answer privately
          else if ((d.talk || d.talks) && (d.to === this.seat || (Array.isArray(d.group) && (d.group as number[]).includes(this.seat))) && typeof actor === "number") {
            // (2026-12-03) a typed whisper arrives as `talks` (what src/rules/words.ts understood), a ready-made one as `talk`
            this.hearingPrivate = true;
            for (const k of (d.talks as Talk[] | undefined) ?? [d.talk as Talk]) {
            this.hear(s, actor, k, "target" in k ? k.target : undefined, e.n, r);
            if (k.t === "stone" && k.has && k.target === actor && this.side(s) === "V" && !TRY.includes("s")) {
              const trusted = this.known[actor] ? sideOf(this.known[actor]) === "V" : this.p(s)[actor] < this.trust(0.25);
              if (trusted && !this.played.has(`cover:${actor}`)) { this.played.add(`cover:${actor}`); this.out.push({ t: "vouch", target: actor }); }
            }
            // experiment v: a villager told a neighbour's role in a whisper speaks for that neighbour out loud ("with the
            // village") when it trusts them — trust spreads round a big table instead of staying between two seats
            if (TRY.includes("v") && k.t === "claim" && sideOf(k.role) === "V" && this.side(s) === "V" && !this.played.has(`cover:${actor}`)) {
              const trusted = this.known[actor] ? sideOf(this.known[actor]) === "V" : this.p(s)[actor] < this.trust(0.3);
              if (trusted) { this.played.add(`cover:${actor}`); this.out.push({ t: "vouch", target: actor }); }
            }
            }
            this.hearingPrivate = false;
          }
          break;
        }
        case "pass": { // (owner 2026-11-22) passing without playing is a TELL: maybe sitting on a Stone (or Dal Badal)
          if (EXP.includes("Q") && actor !== undefined && actor === this.turnOf && !this.turnPlayed && actor !== this.seat) {
            this.quiet[actor] = (this.quiet[actor] ?? 0) + 1;
            const q = this.quiet[actor];
            if ((this.stone[actor] ?? 0) < 0.6) this.stone[actor] = Math.min(0.6, Math.max(this.stone[actor] ?? 0, 0.12 * q));
          }
          break;
        }
        case "bhukamp_done": this.sawStone = {}; this.quake = false; break; // everyone passed a card: what I saw may have moved
        case "gave": { // only I know what I passed; a Stone in it = I know where it is
          const st = (d.cards as Card[]).filter(isStone);
          if (st.length && typeof d.to === "number") { this.stoneWent[d.to] = st; this.stone[d.to] = 1; }
          // (owner 2026-12-11) a Bhukamp took my Stone: a villager says where it went
          if (st.length && this.quake && typeof d.to === "number" && this.side(s) === "V") this.beat({ t: "lost", target: d.to, which: st[0] as "TUNGA_STONE", how: "gone" });
          break;
        }
        case "stole": case "took": { // (owner 2026-12-11) the 2 cards I took: "Got Tunga Stone!" / "Got nothing."
          const from = (e.type === "stole" ? d.target : d.from) as number;
          const what = findOf(d.cards as Card[]);
          this.beat({ t: "got", target: from, what: this.side(s) === "T" ? (what === "DAL_BADAL" || (what !== "NOTHING" && next(r) < this.skill.lies) ? "NOTHING" : what) : what });
          break;
        }
        case "dal_badal": {
          // the thief showed its role card, then 4 role cards were shuffled: spread every placement over every deal
          const seats = [actor!, ...(d.targets as number[])];
          if (EXP.includes("D")) {
            this.db = { at: e.n, seats, was: this.known[this.seat] ? sideOf(this.known[this.seat]) : this.side(s), asked: false };
            this.forget(seats);
            // my own old card too: the "role" line that follows tells me the new one (both as facts = no placement left)
            if (seats.includes(this.seat)) delete this.known[this.seat];
          }
          this.setFact(actor!, "T");
          for (const x of seats) { if (x !== this.seat) delete this.known[x]; delete this.told[x]; }
          const perms = permutations(seats.length);
          const spread = (src: Float64Array, logs: boolean) => {
            const out = new Float64Array(this.H.length);
            for (let i = 0; i < this.H.length; i++) {
              const bits = seats.map((x) => this.isT(this.H[i], x));
              const v = logs ? Math.exp(src[i]) : src[i];
              for (const pm of perms) {
                let h = this.H[i];
                seats.forEach((x, j) => { h = bits[pm[j]] ? h | (1 << x) : h & ~(1 << x); });
                out[this.index.get(h)!] += v / perms.length;
              }
            }
            return logs ? out.map((x) => Math.log(Math.max(x, 1e-12))) : out;
          };
          // combine everything into one weight, spread it, then keep it as "big" evidence (facts after the shuffle reapply below)
          const comb = new Float64Array(this.H.length);
          for (let i = 0; i < this.H.length; i++) comb[i] = this.fact[i] ? this.small[i] + this.big[i] : -50;
          this.big = spread(comb, true) as Float64Array; this.small.fill(0); this.fact.fill(1);
          if (this.seat in this.known && !seats.includes(this.seat)) this.setFact(this.seat, this.sideThen(s));
          for (const [x, role] of Object.entries(this.known)) this.setFact(Number(x), sideOf(role));
          break;
        }
        case "teer_kaman": {
          // a shot is aimed across the table: shooter and target likely on opposite sides
          if (actor !== undefined && target !== undefined) this.weigh("teer_kaman", (h) => (this.isT(h, actor) !== this.isT(h, target!) ? M.aim : 1 - M.aim));
          // (owner 2026-11-24) the roles are named out loud: naming thief roles = hunting thieves = most likely a villager,
          // and the reverse; a HIT puts the target on the named side
          const named = [...new Set(((d.roles as string[] | undefined) ?? []).map(sideOf))];
          if (actor !== undefined && actor !== this.seat && named.length === 1) {
            const hunts = named[0];
            this.weigh("teer_kaman", (h) => ((this.isT(h, actor) === 1) !== (hunts === "T") ? 0.9 : 0.1));
            if (d.hit && target !== undefined && target !== this.seat) this.setFact(target, hunts);
          }
          break;
        }
        case "tally": {
          const ballots = d.ballots as Record<string, { for: number | null }>;
          for (const [k, b] of Object.entries(ballots)) {
            const voter = Number(k), t = b.for;
            if (t === null || voter === this.seat) continue;
            // a thief remembers who voted for it or a known partner: that player is hunting us
            if (t === this.seat || (this.known[t] && sideOf(this.known[t]) === "T")) this.hunter[voter] = (this.hunter[voter] ?? 0) + 1;
            // [evidence] words don't match the vote: accused A out loud, voted B while A was still in
            const acc = this.accusedBy[voter];
            if (acc && acc.size && !acc.has(t) && [...acc].some((x) => !this.gone.has(x)) && this.roll(`wv:${e.n}:${voter}`) < this.rate("evidence") * 0.5)
              this.weigh("small", (h) => (this.isT(h, voter) ? 1.2 : 1));
            this.weigh("small", (h) => (this.isT(h, voter) ? 1 : this.isT(h, t) ? M.ballot : 1) / M.ballot);
          }
          break;
        }
        case "round": {
          this.atRound = (d.round as number) ?? this.atRound;
          // [evidence] "busy, never names anyone" (IIoA / active lurking): lots of talk, no accusation or vouch
          for (let x = 0; x < this.n; x++) if (x !== this.seat && (this.said[x] ?? 0) >= 4 && !(this.named[x] ?? 0) && !this.played.has(`busy:${x}`) && this.roll(`busy:${x}`) < this.rate("evidence")) {
            this.played.add(`busy:${x}`); this.weigh("small", (h) => (this.isT(h, x) ? 1.3 : 1));
          }
          break;
        }
        case "out": { this.lastOut = (d.seat as number) ?? null; this.outAt = e.n; if (this.lastOut !== null) this.gone.add(this.lastOut);
          if (actor === this.seat) this.beat(this.selfLine(s)); // (owner 2026-12-11) last words: "I was Baba."
          break; }
        case "whisper_seen": {
          // [evidence] two players whispering again and again may be a pair (mild: villager neighbours whisper too)
          const a = actor, b = d.to as number | undefined;
          if (a !== undefined && typeof b === "number" && a !== this.seat && b !== this.seat) {
            const k = a < b ? `${a}-${b}` : `${b}-${a}`;
            this.wp[k] = (this.wp[k] ?? 0) + 1;
            if (this.wp[k] === 3 && this.roll(`wp:${k}`) < this.rate("evidence")) this.weigh("small", (h) => (this.isT(h, a) && this.isT(h, b) ? 1.3 : 1));
          }
          break;
        }
        case "say": {
          // (owner 2026-11-22, game KU7KB: "I am Baba" x12) the server rebuilds a bot every call, so what I already
          // said comes back from the log — each "say once" line stays once
          if (actor === this.seat) { this.markSaid(d.talk as Talk); this.noteAnswer(d.talk as Talk, e.n);
            const kt = (d.talk as Talk).t;
            if (this.owed.size && (kt === "claim" || kt === "stone")) this.backAt = [...this.owed.keys()].find((x) => s.players[x]?.alive) ?? null;
            if (kt === "accuse" && (d.talk as { target: number }).target === this.backAt) this.backAt = null;
            this.owed.clear();
            if ((d.talk as Talk).t === "accuse") this.iAccused.add((d.talk as { target: number }).target); break; }
          if (actor === undefined) break;
          const k = d.talk as Talk;
          this.said[actor] = (this.said[actor] ?? 0) + 1;
          // MIX-UP: rarely a bot pins what it heard on the wrong (neighbouring) player
          if ("target" in k && this.coin(e.n) < this.skill.mixUp) target = (k.target + 1) % this.n; else target = "target" in k ? k.target : undefined;
          this.hear(s, actor, k, target, e.n, r);
          break;
        }
        case "heard": {
          // (owner 2026-12-03 "make it happen with bots too") a person's typed chat, as src/rules/words.ts read it
          if (actor === undefined || actor === this.seat) break;
          this.said[actor] = (this.said[actor] ?? 0) + 1;
          for (const k of (d.talks as Talk[] | undefined) ?? []) {
            const t = "target" in k ? (this.coin(e.n) < this.skill.mixUp ? (k.target + 1) % this.n : k.target) : undefined;
            this.hear(s, actor, k, t, e.n, r);
          }
          break;
        }
      }
    }
    if (aimed) this.react.push(...this.out.splice(from));
  }

  /** the role cards of these seats moved: what was said about them, or by them about themselves, is about a card they no
   *  longer hold. Stones are cards in hand, not roles: those stay. */
  private forget(seats: number[]) {
    for (const x of seats) {
      delete this.claims[x]; delete this.loudClaims[x]; this.liars.delete(x); delete this.pointed[x]; delete this.vouched[x]; this.hunched.delete(x);
      for (const set of Object.values(this.accusedBy)) set.delete(x);
      this.iAccused.delete(x); this.answered.delete(x);
      for (const k of [`callout:${x}`, `cover:${x}`, `asked:role:${x}`]) this.played.delete(k);
      if (this.firstHunch === x) this.firstHunch = null;
    }
    if (seats.includes(this.seat)) {
      this.myClaim = null; this.accusedMe = {}; this.owed.clear(); this.backAt = null; this.askedMe = [];
      this.played.delete("claim"); delete this.answeredAt.role;
    }
  }

  /** SOMEONE CLAIMED MY ROLE OUT LOUD (owner 2026-12-10). I know they lie, and a villager has three logical answers:
   *   quiet    say nothing, ask for an elimination card (Teer Kaman, Faisla) to use on them
   *   accuse   "Raju is Chor!": name them as a thief role, my own role stays secret
   *   reveal   "I am Sarpanch": the strongest answer, but now the thieves have a Teer Kaman name
   *  Which one = personality (talkiness + one fixed coin per claimer) + how hot the game is, so the same bot may start
   *  quiet, then accuse, then reveal. */
  answerTo(s: State, x: number): "quiet" | "accuse" | "reveal" {
    const bold = this.boldness(s, `counter:${x}`);
    return bold > 0.7 ? "reveal" : bold > 0.25 ? "accuse" : "quiet";
  }
  /** INTENSITY + PERSONALITY (owner 2026-12-10): how ready this bot is to speak up now, about 0 to 1.3 */
  boldness(s: State, key: string): number {
    const chatty = (this.talky - 0.45) / 0.45;
    const heat = Math.max(this.pressure(s), Object.keys(this.accusedMe).length ? 0.4 : 0, s.phase.kind === "vote" ? 0.6 : 0);
    return 0.4 * chatty + 0.7 * heat + 0.4 * (this.roll(key) - 0.5);
  }
  /** what I said about a role card before a Dal Badal moved it doesn't count as said: from which event on it counts */
  since(...seats: number[]): number { return EXP.includes("6") && this.db && seats.some((x) => this.db!.seats.includes(x)) ? this.db.at + 1 : 0; }
  /** living players who said out loud that they hold MY role */
  impostors(s: State): number[] {
    if (!EXP.includes("1") || !this.me(s).alive || this.side(s) !== "V") return [];
    if (!EXP.includes("6") && this.db?.seats.includes(this.seat)) return []; // EXP 6: the three answers also after a Dal Badal
    return living(s).map((q) => q.seat).filter((x) => x !== this.seat && this.loudClaims[x] === this.me(s).role);
  }
  /** the spoken half, a REACTION: any time. Worked out from the log each time, so a line that lost its place to another
   *  voice is said at the next move, once. */
  counter(s: State): Talk | null {
    const me = this.me(s), all = this.impostors(s);
    if (all.some((x) => this.answerTo(s, x) === "reveal") && !this.saidSince(s, this.since(this.seat), (t) => t.t === "claim" && t.role === me.role)) return { t: "claim", role: me.role };
    const x = all.find((y) => this.answerTo(s, y) !== "quiet" && !this.saidSince(s, this.since(this.seat, y), (t) => t.t === "accuse" && t.target === y));
    if (x === undefined) return null;
    const taken = Object.values(this.known), free = [...new Set(s.rolesInPlay)].filter((r) => sideOf(r) === "T" && !taken.includes(r));
    return { t: "accuse", target: x, ...(free.length ? { role: free[Math.floor(this.roll(`as:${x}`) * free.length)] } : {}) };
  }

  /** (owner 2026-12-10) a Stone my Talashi saw that is probably still there, with a player I don't trust, not told yet:
   *  said out loud on my turn or at a vote, once I am bold enough (intensity + personality) */
  foundStone(s: State): Talk | null {
    if (!EXP.includes("3") || this.side(s) !== "V") return null;
    for (const [k, which] of Object.entries(this.sawStone)) {
      const x = Number(k);
      if (!s.players[x]?.alive || (this.stone[x] ?? 0) < 0.5 || this.trusts(s, x)) continue;
      if (this.me(s).hand.includes(which) || Object.values(this.stoneWent).some((c) => c.includes(which)) || this.boldness(s, `found:${x}`) <= 0.35) continue; // it has been through my hands since
      if (this.saidSince(s, 0, (t) => (t.t === "stone" || t.t === "saw_cards") && t.target === x)) continue;
      return { t: "stone", target: x, has: true, which: which as "TUNGA_STONE" };
    }
    return null;
  }

  /** does the game look lost for the VILLAGE, from what this seat can know: the last round, a likely villager already out,
   *  or a Stone that is probably with a thief */
  villageLosing(s: State): boolean {
    if (s.round >= s.rounds) return true;
    const p = this.p(s), prior = this.K / Math.max(1, this.n);
    if ([...this.gone].some((x) => (this.known[x] ? sideOf(this.known[x]) === "V" : p[x] < prior))) return true;
    return living(s).reduce((a, q) => a + (this.stone[q.seat] ?? 0) * p[q.seat], 0) > 0.5;
  }

  /** THE ARGUMENT AFTER A DAL BADAL: the next line I owe the table, any time (the shuffle was aimed at me: canReact).
   *  Worked out from the log each time, so a line that lost its turn to another voice is said at the next move, once.
   *   · turned from thief to villager: name the partner I know
   *   · villager: my new role, when the village is losing, or I'm asked, accused, or someone claims my role; then name them
   *   · thief: a village role, when asked or accused, or once others have claimed (the silent one stands out)
   *  Weaker bots miss some of it (one fixed coin per shuffle). */
  afterShuffle(s: State): Talk | null {
    const db = this.db, me = this.me(s);
    if (!db || !me.alive || !db.seats.includes(this.seat)) return null;
    const mine = this.side(s), since = db.at + 1;
    const will = (key: string, x: number) => this.roll(`${key}:${db.at}`) < x;
    const nerve = this.skill.name === "sharp" ? 0.95 : this.skill.name === "average" ? 0.8 : 0.6;
    if (mine === "V" && db.was === "T" && will("turncoat", nerve)) {
      for (const [k, role] of Object.entries(this.known)) {
        const x = Number(k);
        if (x === this.seat || sideOf(role) !== "T" || !s.players[x]?.alive) continue;
        if (!this.saidSince(s, since, (t) => t.t === "saw_role" && t.target === x)) return { t: "saw_role", target: x, role };
      }
    }
    const pressed = db.asked || Object.keys(this.accusedMe).length > 0;
    const claimed = this.saidSince(s, since, (t) => t.t === "claim");
    if (mine === "T") {
      const others = db.seats.filter((x) => x !== this.seat && this.claims[x] !== undefined);
      if (claimed || !(pressed || others.length) || !will("dbLie", this.skill.lies)) return null;
      const taken = others.map((x) => this.claims[x]).find((role) => sideOf(role) === "V");
      return { t: "claim", role: taken && will("dbDup", this.rate("dupClaim")) ? taken : this.fakeRole(s) };
    }
    // someone holds up my new role: counter() picks one of the three answers
    const clash = EXP.includes("6") ? [] : living(s).map((q) => q.seat).filter((x) => x !== this.seat && this.claims[x] === me.role);
    if (!claimed) return (clash.length || pressed || this.villageLosing(s)) && will("dbTruth", nerve) ? { t: "claim", role: me.role } : null;
    const x = clash.find((y) => !this.saidSince(s, since, (t) => t.t === "accuse" && t.target === y));
    return x !== undefined && this.saidSince(s, since, (t) => t.t === "claim" && t.role === me.role) ? { t: "accuse", target: x } : null;
  }

  /** what a thief says it found: hides a Stone it wants (or a Dal Badal), now and then frames a villager */
  private cover(s: State, what: Find, r: R, target: number): Find {
    if (this.side(s) !== "T") return what;
    if (what === "DAL_BADAL") return "NOTHING";
    if (what !== "NOTHING") return next(r) < this.skill.lies ? "NOTHING" : what;
    return next(r) < this.skill.lies * 0.2 && this.p(s)[target] < 0.4 ? "TUNGA_STONE" : "NOTHING";
  }

  private hear(s: State, from: number, k: Talk, target: number | undefined, n: number, r: R): void {
    // (2026-12-11) the reaction lines read as the Stone words they are
    const W: Record<Find, Card[]> = { TUNGA_STONE: ["TUNGA_STONE"], BHADRA_STONE: ["BHADRA_STONE"], BOTH: ["TUNGA_STONE", "BHADRA_STONE"], DAL_BADAL: ["DAL_BADAL"], NOTHING: [] };
    if (k.t === "found") return this.hear(s, from, { t: "saw_cards", target: k.target, cards: W[k.what] }, k.target, n, r);
    if (k.t === "got") {
      const st = W[k.what].filter(isStone) as ("TUNGA_STONE" | "BHADRA_STONE")[];
      return this.hear(s, from, st.length ? { t: "stone", target: from, has: true, which: st.length === 1 ? st[0] : undefined } : { t: "stone", target: from, has: false }, from, n, r);
    }
    if (k.t === "lost") {
      this.hear(s, from, { t: "stone", target: k.target, has: true, which: k.which }, k.target, n, r);
      return this.hear(s, from, { t: "stone", target: from, has: false }, from, n, r);
    }
    const lieCaught = () => { this.liars.add(from); this.weigh("small", (h) => (this.isT(h, from) ? 1 : 0.15)); };
    const catches = this.roll(`lie:${n}`) < this.rate("lieCatch"); // [72] a provable lie is caught only so often
    switch (k.t) {
      case "claim": {
        // (2026-12-01 fix, owner game YMH7X) someone claims MY role: I always know that is a lie — no roll to notice it
        if (from !== this.seat && k.role === this.known[this.seat] && sideOf(k.role) === "V" && !this.liars.has(from)) {
          this.liars.add(from); this.weigh("big", (h) => (this.isT(h, from) ? 1 : 0.1));
          // and a villager SAYS so out loud, once: "I am the Kisaan — Raju is lying" (a real player never sits on this)
          // (owner 2026-12-10) out loud: counter() answers, any time
          if ((!EXP.includes("1") || this.hearingPrivate) && this.side(s) === "V" && s.players[this.seat].alive && !this.played.has(`callout:${from}`)) {
            this.played.add(`callout:${from}`); this.played.add("claim");
            this.out.push({ t: "claim", role: k.role });
          }
        }
        if (catches) {
          if (this.claims[from] && this.claims[from] !== k.role) lieCaught();                         // [126] two stories
          if (!s.rolesInPlay.includes(k.role)) lieCaught();                                         // [1.4c] not in play
          const dup = Object.entries(this.claims).find(([x, role]) => role === k.role && Number(x) !== from && sideOf(role) === "V");
          if (dup) { const o = Number(dup[0]); this.weigh("small", (h) => (this.isT(h, from) || this.isT(h, o) ? 1 : 0.1)); } // one of them lies
          if (this.known[from] && this.known[from] !== k.role) lieCaught();
          if (k.role === this.known[this.seat] && sideOf(k.role) === "V") lieCaught();               // they claim MY role
        }
        // [34] truth bias: a beginner half-believes a role claim (a little less suspicion of the claimer)
        const tb = this.rate("truth") - 0.3;
        if (tb > 0 && !this.liars.has(from) && from !== this.seat) this.weigh("small", (h) => (this.isT(h, from) ? 1 : 1 + tb));
        // after a Dal Badal one of the 4 holds a thief card: a claim nobody disputes clears its speaker a little
        if (this.db?.seats.includes(from) && this.claims[from] === undefined && !this.liars.has(from) && !Object.values(this.claims).includes(k.role) && sideOf(k.role) === "V")
          this.weigh("small", (h) => (this.isT(h, from) ? 1 : 1 + 0.3 * this.rate("evidence")));
        this.claims[from] = k.role;
        if (!this.hearingPrivate) this.loudClaims[from] = k.role;
        break;
      }
      case "accuse": case "vouch": case "saw_role": {
        const says: Side = k.t === "vouch" ? "V" : k.t === "accuse" ? "T" : sideOf(k.role);
        const before = target !== undefined && !!this.accusedBy[from]?.has(target);
        if (target !== undefined && target !== from) this.named[from] = (this.named[from] ?? 0) + 1;
        if (says === "T" && target !== undefined) (this.accusedBy[from] ??= new Set()).add(target);
        if (k.t === "vouch" && target !== undefined && target !== from) this.vouched[target] = (this.vouched[target] ?? 0) + 1;
        // [5] "defending = guilty": a beginner reads a player defending itself while under fire as a thief (it isn't)
        if ((this.pointed[from] ?? 0) >= 1 && (target === from || says === "T") && this.roll(`def:${n}`) < this.rate("defensive"))
          this.weigh("small", (h) => (this.isT(h, from) ? 1.5 : 1));
        // [104] jumping on a player already under fire, never accused by you before: the jumper is the tell (35% vs 26%)
        if (says === "T" && target !== undefined && target !== this.seat && !before && (this.pointed[target] ?? 0) >= 2 && this.roll(`jump:${n}`) < this.rate("evidence"))
          this.weigh("small", (h) => (this.isT(h, from) ? 1.3 : 1));
        if (target === this.seat) {
          if (says === "T") { this.accusedMe[from] = (this.accusedMe[from] ?? 0) + 1; this.pointed[this.seat] = (this.pointed[this.seat] ?? 0) + 1;
            if (this.sideThen(s) === "V") this.weigh("small", (h) => (this.isT(h, from) ? 1.6 : 1)); // a wrong guess about me — maybe a lie
            // no ping-pong: an accusation back from someone I already named needs no answer
            if (!this.hearingPrivate && !this.iAccused.has(from)) this.owed.set(from, this.owed.get(from) ?? "role"); // answered when I may speak (defend)
          }
          break;
        }
        if (target === undefined) break;
        if (says === "T") this.pointed[target] = (this.pointed[target] ?? 0) + 1;
        if (catches && this.known[target] && sideOf(this.known[target]) !== says) { lieCaught(); break; } // a word against a fact
        const seen = k.t === "saw_role";
        if (seen) { this.told[target] = { role: k.role, from }; this.weigh("small", (h) => (this.isT(h, from) ? M.liar : (this.isT(h, target) === 1) === (says === "T") ? M.honest : 1 - M.honest)); break; }
        // a hunch: leans toward the truth when a villager says it; a thief's pick is anyone (deduce.ts)
        const others = this.n - 1, K = this.K;
        // [33] the loudest is followed (babble) · [46] a skilled player discounts a bare word with nothing behind it
        const talk = Object.values(this.said), avg = talk.length ? talk.reduce((a, c) => a + c, 0) / talk.length : 1;
        const loudness = Math.min(3, Math.max(0.5, (this.said[from] ?? 0) / Math.max(1, avg)));
        const st = Math.max(0.2, (1 + this.rate("loud") * (loudness - 1)) * (1 - 0.3 * this.rate("evidence")));
        const H = Math.pow(M.hunch, st);
        this.weigh("small", (h) => {
          if (this.isT(h, from)) return 1 / others;
          const lT = says === "T" ? H : 1, lV = says === "T" ? 1 : H;
          return (this.isT(h, target) ? lT : lV) / (K * lT + (others - K) * lV);
        });
        break;
      }
      case "saw_cards": {
        if (target === undefined) break;
        if (target === this.seat) {
          if (catches) {
            const lie = this.notes.get(n) ?? k.cards.some((c) => !this.me(s).hand.includes(c));
            this.noted.push([n, lie]);
            if (lie) lieCaught();
          }
          break;
        }
        this.stone[target] = k.cards.some(isStone) ? 0.8 : (this.stone[target] ?? 0) * 0.3;
        break;
      }
      case "stone": {
        if (target === undefined) break;
        // (owner 2026-12-09) "I have no Stone" from a player who just took a tagged Stone-holder's cards: a lie the
        // whole table can see — read it as a player would
        const caught = !k.has && target === from && this.took[from] !== undefined && from !== this.seat;
        if (caught) { this.weigh("robbed", (h) => (this.isT(h, from) ? 3 : 1)); if (this.sideThen(s) === "V") this.out.push({ t: "accuse", target: from }); }
        else this.stone[target] = k.has ? Math.max(this.stone[target] ?? 0, k.which ? 0.7 : 0.5) : (this.stone[target] ?? 0) * 0.5;
        if (this.hearingPrivate) break; // a tag is what the TABLE heard
        if (k.has && target === this.seat && from !== this.seat) this.owed.set(from, "stone"); // "X has the Bhadra Stone" about me
        if (k.has) this.claimed[target] = k.which ?? "STONE";
        else if (!caught) { delete this.claimed[target]; delete this.took[target]; }
        break;
      }
      case "ask": if (k.target === this.seat && k.what === "role" && this.db) this.db.asked = true;
        if (k.target === this.seat && s.players[this.seat].alive) this.askedMe.push({ from, what: k.what, priv: this.hearingPrivate, n }); break;
      case "retract": {
        // (2026-12-03) a tag taken back: their pointing at that player no longer counts (what was already weighed stays —
        // people don't unhear things either); a Stone word taken back: less sure that player holds one
        if (target === undefined) break;
        if (k.what === "stone") { this.stone[target] = (this.stone[target] ?? 0) * 0.5; break; }
        if (this.accusedBy[from]?.delete(target)) this.pointed[target] = Math.max(0, (this.pointed[target] ?? 0) - 1);
        break;
      }
      case "react": {
        // [84] a cheer right after a player went out: the cheerer is likely on the other side from the out player
        const lo = this.lastOut;
        if (k.emoji === "cheer" && lo !== null && lo !== from && n - this.outAt < 12 && this.roll(`cheer:${n}`) < this.rate("evidence"))
          this.weigh("small", (h) => (this.isT(h, from) !== this.isT(h, lo) ? 1.3 : 1));
        break;
      }
    }
  }

  /** BOT_LOGIC §3: a villager says only what it saw; a thief lies that fit the table */
  private speakAboutRole(s: State, t: number, role: string, r: R) {
    const mine = this.side(s), theirs = sideOf(role);
    // (owner 2026-12-07: "either I will say the role or stay silent") a Kundli claim always names the exact role — true
    // or a lie — never a vague "with the village" / "a thief". Silence is the other choice.
    const villagerRole = () => { const vs = [...new Set(s.rolesInPlay)].filter((x) => sideOf(x) === "V"); return vs[Math.floor(next(r) * vs.length)] ?? "Kisaan"; };
    const thiefRole = () => THIEF_ROLES.find((x) => s.rolesInPlay.includes(x)) ?? "Chor";
    if (mine === "V") {
      // [24] a skilled villager keeps a found thief for a trusted player first (the thieves can't see who knows)
      const nb = living(s).map((q) => q.seat).filter((x) => x !== this.seat && x !== t && this.trusts(s, x));
      if (theirs === "T" && nb.length && this.roll(`hold:${t}`) < this.rate("hold")) { this.tells.push({ to: nb[0], talk: { t: "saw_role", target: t, role } }); return; }
      // a villager's role named out loud hands the thieves a Teer Kaman name (owner 2026-11-22): so about half the time, silence
      if (theirs === "V" && this.roll(`quiet:${t}`) < 0.5) return;
      this.out.push({ t: "saw_role", target: t, role }); return;
    }
    // (owner 2026-11-21) the thieves' counter: a thief almost always LIES about its Kundli, with a named role
    if (next(r) > Math.max(this.skill.lies, 0.85)) return; // now and then it keeps quiet
    if (theirs === "T") { this.out.push({ t: "saw_role", target: t, role: villagerRole() }); return; } // cover a partner
    this.out.push({ t: "saw_role", target: t, role: thiefRole() }); // frame a villager
  }


  private noteAnswer(k: Talk, n: number) {
    if (k.t === "claim" || (k.t === "vouch" && k.target === this.seat)) this.answeredAt.role = n;
    if (k.t === "stone" && k.target === this.seat) this.answeredAt.stone = n;
  }

  private markSaid(k: Talk) {
    if (k.t === "claim" || (k.t === "vouch" && k.target === this.seat)) this.played.add("claim");
    if (k.t === "claim") this.myClaim = k.role;
    if (k.t === "accuse" && this.firstHunch === null) this.firstHunch = k.target;
    if (k.t === "stone" && k.target === this.seat) this.played.add("stone");
    if (k.t === "stone") this.played.add(k.target === this.seat ? "stone" : `went:${k.target}`);
    if (k.t === "vouch" && k.target !== this.seat) this.played.add(`cover:${k.target}`);
    if (k.t === "ask") { this.played.add(`asked:${k.what}:${k.target}`); this.played.add(`askq:${this.atRound}`); }
  }

  /** (owner 2026-12-11, game VXPSY: "why generic") a player speaking for itself names a ROLE: a villager its own, a thief
   *  the village role it already claimed or a free one. (Was "I am with the village" since 2026-11-22.) */
  selfLine(s: State): Talk {
    if (this.side(s) === "V") return { t: "claim", role: this.me(s).role };
    return { t: "claim", role: this.myClaim && sideOf(this.myClaim) === "V" ? this.myClaim : this.fakeRole(s) };
  }

  /** a thief role to name for x: the one I know, else one in play that I don't know to be someone else's (never my own) */
  thiefGuess(s: State, x: number): string | undefined {
    if (this.known[x] && sideOf(this.known[x]) === "T") return this.known[x];
    const mine = this.me(s).role, taken = Object.entries(this.known).filter(([k]) => Number(k) !== x).map(([, r]) => r);
    const free = [...new Set(s.rolesInPlay)].filter((r) => sideOf(r) === "T" && r !== mine && !taken.includes(r));
    // the thief role the table last named for x, out loud: the same word, so the argument stays about one name
    for (let i = s.events.length - 1; i >= 0; i--) {
      const e = s.events[i], d = (e.data ?? {}) as { talk?: Talk; about?: number; tag?: { role?: string } };
      if (e.to !== "all") continue;
      const named = e.type === "say" && d.talk?.t === "accuse" && d.talk.target === x ? d.talk.role : e.type === "announce" && d.about === x ? d.tag?.role : undefined;
      if (named && free.includes(named)) return named;
    }
    return free.length ? free[Math.floor(this.roll(`as:${x}`) * free.length)] : undefined;
  }

  /** (owner 2026-12-11) EXACT WORDS: every bot line names a role or says nothing about one. "X is a thief" gets a thief
   *  role; "I am with the village" becomes "I am <role>"; "X is with the village" is said only as a Kundli the bot saw
   *  (a villager), else dropped. Every place a bot speaks goes through here. */
  exact(s: State, t: Talk): Talk | null {
    if (t.t === "accuse" && !t.role && t.target !== this.seat) { const role = this.thiefGuess(s, t.target); return role ? { ...t, role } : null; }
    if (t.t === "vouch") {
      if (t.target === this.seat) return this.selfLine(s);
      const k = this.known[t.target];
      return this.side(s) === "V" && k && sideOf(k) === "V" ? { t: "saw_role", target: t.target, role: k } : null;
    }
    return t;
  }

  fakeRole(s: State, not?: string): string {
    const vs = s.rolesInPlay.filter((x) => sideOf(x) === "V" && x !== not);
    const free = vs.filter((x) => !Object.values(this.claims).includes(x));
    return free[0] ?? vs[0];
  }

  /** PRESSURE (owner 2026-11-22: "if villagers feel they are losing they must try risky moves… same with thieves"):
   *  0 = calm, 1 = desperate. Time running out, the table pointing at me or my partner, the Stones in the wrong hands. */
  pressure(s: State): number {
    const p = this.p(s), mine = this.side(s);
    const time = Math.min(1, (s.round - 1) / Math.max(1, s.rounds - 1)); // first round 0 … last round 1
    const live = living(s).map((q) => q.seat);
    if (mine === "V") {
      // the Stones look to be with thieves
      const bad = live.reduce((a, x) => a + (x === this.seat ? 0 : (this.stone[x] ?? 0) * p[x]), 0);
      return Math.min(1, 0.6 * time + 0.5 * Math.min(1, bad));
    }
    const friends = live.filter((x) => x === this.seat || (this.known[x] && sideOf(this.known[x]) === "T"));
    const heat = friends.reduce((a, x) => a + (this.pointed[x] ?? 0), 0) + Object.values(this.accusedMe).reduce((a, c) => a + c, 0);
    const iHold = this.me(s).hand.some(isStone) ? 0 : 0.25;
    return Math.min(1, 0.5 * time + 0.15 * heat + iHold * time);
  }

  /** LEVERAGE + TRUST (owner 2026-11-22): each said once, when the pressure makes it worth the risk */
  scheme(s: State, r: R) {
    const p = this.p(s), mine = this.side(s), press = this.pressure(s);
    const me = this.me(s);
    if (!me.alive) return;
    const once = (key: string, t: Talk) => { if (this.played.has(key)) return false; this.played.add(key); this.out.push(t); return true; };
    // (owner 2026-12-05, game HBNPU: Chintu's Kundli found Tinku = Daku in the last round and it never said so; Tinku
    // then framed Chintu as "Chor" and the table voted Chintu out) THE LAST ROUND IS TIME SENSITIVE: a villager says every
    // SURE thief it knows out loud, and calls out a fake Kundli about itself. Checked against the log (rebuild-safe).
    if (mine === "V" && s.round >= s.rounds) {
      const saidAbout = (x: number, t: Talk["t"]) => s.events.some((e) => {
        const d = e.data as { seat?: number; talk?: Talk } | undefined;
        return e.type === "say" && d?.seat === this.seat && d.talk?.t === t && (d.talk as { target?: number }).target === x;
      });
      for (const [k, role] of Object.entries(this.known)) {
        const x = Number(k);
        if (x === this.seat || !s.players[x]?.alive || sideOf(role) !== "T" || saidAbout(x, "saw_role")) continue;
        this.out.push({ t: "saw_role", target: x, role });
      }
      for (const e of s.events) {
        const d = e.data as { seat?: number; talk?: Talk } | undefined;
        const k = d?.talk;
        if (e.type !== "say" || typeof d?.seat !== "number" || d.seat === this.seat || !s.players[d.seat]?.alive) continue;
        if (k?.t !== "saw_role" || k.target !== this.seat || sideOf(k.role) !== "T") continue;
        // they "saw" me as a thief: I know it's a lie. Name them (unless my Kundli line above already did)
        if (!saidAbout(d.seat, "accuse") && !(this.known[d.seat] && sideOf(this.known[d.seat]) === "T")) this.out.push({ t: "accuse", target: d.seat });
      }
    }
    // (2026-12-01) the second half of a call-out: someone claimed MY role, I said mine, now I name them — until I have
    for (const x of this.liars) {
      if (!this.played.has(`callout:${x}`) || !s.players[x]?.alive) continue;
      const named = s.events.some((e) => { const d = e.data as { seat?: number; talk?: Talk } | undefined; return e.type === "say" && d?.seat === this.seat && d.talk?.t === "accuse" && d.talk.target === x; });
      if (!named) this.out.push({ t: "accuse", target: x });
    }
    // I know where my Stone went
    for (const [k, st] of Object.entries(this.stoneWent)) {
      const x = Number(k);
      if (!s.players[x]?.alive || x === this.seat) continue;
      // a villager: "Raju has the Tunga Stone" once Raju looks like a thief — the table can vote him out (rule 6.2)
      if (mine === "V" && p[x] > 0.5 && press > 0.3) { once(`went:${x}`, { t: "stone", target: x, has: true, which: st[0] as "TUNGA_STONE" }); continue; }
      // a thief that lost a Stone to a villager: point at that villager — voted out with a Stone, it counts for us
      if (mine === "T" && !(this.known[x] && sideOf(this.known[x]) === "T") && press > 0.4 && next(r) < this.skill.lies) {
        if (once(`went:${x}`, { t: "accuse", target: x })) this.out.push({ t: "stone", target: x, has: true, which: st[0] as "TUNGA_STONE" });
      }
    }
    // TELL A FRIEND (owner 2026-11-22): roles go only by whisper, only to a player I trust, each secret once.
    // A villager tells its own role and the villager roles its Kundli found; a thief tells its known partners the same
    // (who it is, and the villager roles it learnt — their Teer Kaman names).
    {
      const live = living(s).map((q) => q.seat).filter((x) => x !== this.seat); // (owner 2026-12-06) whispers go to anyone
      // trust = clearly less suspect than an unknown seat (the prior), not near-certainty: villagers rarely get below 0.3
      const prior = this.K / Math.max(1, this.n - 1);
      const bar = TRY.includes("t") ? prior * 0.75 : this.trust(0.2); void prior;
      const friend = (x: number) => (this.known[x] ? sideOf(this.known[x]) === mine : mine === "V" && p[x] < bar);
      const friends = live.filter(friend);
      // experiment w: a thief with no partner found whispers a false villager role to a neighbour, to be trusted back
      if ((TRY.includes("w") || this.roll("slip") < this.rate("slip")) && mine === "T" && !friends.length && live.length && s.round > 1) {
        // [126] a thief whispers a role to a neighbour — beginners a DIFFERENT one from what they said out loud
        const to = live[0], fake: Talk = { t: "claim", role: this.fakeRole(s, this.myClaim ?? undefined) }, key = `tell:${to}:fake`;
        if (!this.played.has(key) && this.tells.length < 2) { this.played.add(key); this.tells.push({ to, talk: fake }); }
      }
      if (friends.length) {
        const secrets: Talk[] = [{ t: "claim", role: me.role }];
        // (owner 2026-11-22: "a thief holding a Stone is a play — the village must read it") a villager on a Stone tells a
        // trusted neighbour, who then speaks for it out loud; a thief on a Stone gets no such cover
        const myStone = me.hand.find(isStone);
        if (mine === "V" && myStone && !TRY.includes("s")) secrets.unshift({ t: "stone", target: this.seat, has: true, which: myStone as "TUNGA_STONE" });
        for (const [k, role] of Object.entries(this.known)) {
          const x = Number(k);
          if (x !== this.seat && s.players[x]?.alive && sideOf(role) === "V") secrets.push({ t: "saw_role", target: x, role });
        }
        for (const to of friends) for (const k of secrets) {
          if ("target" in k && k.target === to) continue;
          const key = `tell:${to}:${tellKey(k)}`;
          if (this.played.has(key) || this.tells.length >= 2) continue;
          this.played.add(key); this.tells.push({ to, talk: k });
        }
      }
    }
    // ASK FOR A CARD: I hold ONE of a card I'd play — the player who passes to me may have its twin. Only a teammate
    // I trust is asked (asking tells them what I want). Once a round; more often when the pressure is on.
    if (EXP.includes("A") && !this.played.has(`ask:${s.round}`)) {
      const want: Action[] = mine === "V" ? ["KUNDLI", "TEER_KAMAN", "FAISLA"] : ["HERA_PHERI", "TEER_KAMAN", "FAISLA"];
      const single = want.find((c) => me.hand.filter((x) => x === c).length === 1);
      const live = living(s).map((q) => q.seat);
      const prev = live[(live.indexOf(this.seat) - 1 + live.length) % live.length];
      const trusted = prev !== this.seat && (this.known[prev] ? sideOf(this.known[prev]) === mine : mine === "V" && p[prev] < this.trust(0.2));
      if (single && trusted && next(r) < 0.3 + 0.6 * press) { this.played.add(`ask:${s.round}`); this.asks.push({ to: prev, card: single }); }
    }
    // (owner 2026-12-10) the quiet answer to a player claiming my role: ask the player who passes to me for a card that
    // puts someone out (never the impostor, nor a player I suspect)
    const quietOn = this.impostors(s).filter((x) => this.answerTo(s, x) === "quiet");
    if (quietOn.length && !this.played.has(`ask:${s.round}`)) {
      const prev = prevLiving(s, this.seat);
      if (prev !== this.seat && !this.impostors(s).includes(prev) && p[prev] <= this.K / Math.max(1, this.n - 1)) {
        this.played.add(`ask:${s.round}`);
        this.asks.push({ to: prev, card: me.hand.filter((c) => c === "FAISLA").length === 1 ? "FAISLA" : "TEER_KAMAN" });
      }
    }
    this.claimsAndAsks(s, r, press, once);
  }

  /** (owner 2026-11-22) ROLE AND STONE CLAIMS: never compulsory — they come with the game's progress and the team's
   *  desperation. A side that feels it is losing claims its role or Stone (out loud, or by whisper to a neighbour) and
   *  ASKS others for theirs. The asked player chooses: a villager tells the truth about a Stone; about its role it is
   *  mostly true but may lie to dodge a Teer Kaman; a thief lies, always with roles that are in the game. */
  private claimsAndAsks(s: State, r: R, press: number, once: (key: string, t: Talk) => boolean) {
    const mine = this.side(s), me = this.me(s), p = this.p(s);
    // (owner 2026-11-22: "it depends on the type of player — a talkative one asks early, a skilled one asks early to
    // finish the puzzle") the URGE to claim/ask = the pressure, or the player's own nature, whichever is bigger
    const chatty = (this.talky - 0.45) / 0.45;                                   // 0 quiet … 1 chatterbox
    const solver = this.skill.name === "sharp" ? 0.6 : this.skill.name === "average" ? 0.35 : 0.1;
    const urge = Math.max(press, 0.6 * chatty, solver * (s.round > 1 || this.turns > 2 ? 1 : 0.5));
    const st = me.hand.find(isStone) as "TUNGA_STONE" | "BHADRA_STONE" | undefined;
    const roleLine = (): Talk => {
      if (mine === "T") {
        // [39] claim the SAME role a likely villager claimed: now one of us "lies", and it may look like them
        if (this.roll("dup") < this.rate("dupClaim")) {
          const v = Object.entries(this.claims).find(([x, role]) => Number(x) !== this.seat && sideOf(role) === "V" && !(this.known[Number(x)] && sideOf(this.known[Number(x)]) === "T"));
          if (v) return { t: "claim", role: v[1] };
        }
        return { t: "claim", role: this.fakeRole(s) };
      }
      // a villager may lie about its role to dodge a Teer Kaman — less as the game gets desperate (the truth is needed then)
      // (owner 2026-12-10, off: a false "I am Teacher" turned the real Teacher against a villager all game)
      if (!EXP.includes("2") && next(r) < 0.25 * (1 - press)) return { t: "claim", role: this.fakeRole(s, me.role) };
      return { t: "claim", role: me.role };
    };
    const stoneLine = (): Talk => (mine === "V" ? (st ? { t: "stone", target: this.seat, has: true, which: st } : { t: "stone", target: this.seat, has: false }) : { t: "stone", target: this.seat, has: false });
    // 1. ANSWER what I was asked: whether at all is my choice (silence looks bad, more so under pressure)
    for (const q of this.askedMe.splice(0)) {
      // one role claim and one Stone word per game (kept from the log, so a rebuilt server bot stays consistent)
      const key = q.what === "role" ? "claim" : "stone";
      if (this.played.has(key)) {
        // (owner 2026-12-03) asked again: say the same again, once per asker per round — silence read as a dead bot
        // only a question newer than my last answer of that kind (worked out from the log: no repeats after a rebuild)
        if (q.n === undefined || q.n <= (this.answeredAt[key === "claim" ? "role" : "stone"] ?? -1) || !s.players[q.from]?.alive) continue;
        const line: Talk = q.what === "role" ? (this.myClaim ? { t: "claim", role: this.myClaim } : this.selfLine(s)) : stoneLine();
        if (q.priv) this.tells.push({ to: q.from, talk: line }); else this.out.push(line);
        continue;
      }
      const willing = mine === "T" ? 0.85 : q.priv ? 0.9 : 0.45 + 0.5 * Math.max(press, 0.5 * chatty);
      if (next(r) > willing) { this.played.add(key); continue; }
      const line = q.what === "role" ? roleLine() : stoneLine();
      this.played.add(key);
      if (q.priv) this.tells.push({ to: q.from, talk: line }); // asked in private, answered in private (any seat online, 2026-12-03)
      else this.out.push(line);
    }
    // [66] the LAST round: a villager tells the truth before the end
    if (mine === "V" && s.round >= s.rounds && !this.played.has("claim") && this.roll("last") < this.rate("lastClaim")) once("claim", { t: "claim", role: me.role });
    // 2. CLAIM unasked, when my side feels it is losing
    if (urge > 0.55 || (Object.keys(this.accusedMe).length && urge > 0.35)) {
      once("claim", roleLine());
      if (mine === "V" && st && press > 0.75) once("stone", stoneLine());
      if (mine === "T" && st && Object.keys(this.accusedMe).length) once("stone", stoneLine());
    }
    // 3. ASK someone, once a round when the pressure is on: a villager asks its top suspect (a lie can be caught);
    //    a thief asks the likeliest villager (a true answer is a Teer Kaman name)
    // after a Dal Badal a villager asks one of the 4 who hasn't said a role yet, out loud: the thief card is with one of them
    const hunt = this.db && mine === "V" && this.villageLosing(s) ? this.db.seats.filter((x) => x !== this.seat && s.players[x]?.alive && !this.known[x] && this.claims[x] === undefined && !this.played.has(`asked:role:${x}`)) : [];
    if (urge > 0.3 && !this.played.has(`askq:${s.round}`) && next(r) < 0.3 + 0.6 * Math.max(urge, hunt.length ? 0.8 : 0)) {
      const live = hunt.length ? hunt : living(s).map((q) => q.seat).filter((x) => x !== this.seat && !this.known[x]);
      if (live.length) {
        const x = mine === "V" ? argmax(live, (y) => p[y]) : argmax(live, (y) => 1 - p[y]);
        const what: "role" | "stone" = this.claims[x] === undefined ? "role" : "stone";
        if (!this.played.has(`asked:${what}:${x}`)) {
          this.played.add(`askq:${s.round}`); this.played.add(`asked:${what}:${x}`);
          const q: Talk = { t: "ask", target: x, what };
          if (press < 0.7 && !hunt.length) this.tells.push({ to: x, talk: q }); else this.out.push(q);
        }
      }
    }
  }

  /** HUMAN HABITS IN TALK (owner 2026-11-23). Every line here is said at most once per vote / round / game, and that is
   *  read back from the log, so a bot rebuilt by the server never repeats itself. */
  private habitTalk(s: State, r: R, live: number[], p: number[], mine: Side) {
    const me = this.me(s), ph = s.phase, rs = this.roundStart(s);
    const say = (t: Talk) => this.out.push(t);
    // [65] OUT: a villager tells everything it knows (a thief keeps lying: rule 5.9, roles stay secret)
    if (!me.alive) {
      if (this.played.has("outtell") || this.saidSince(s, this.outAt) || next(r) > this.rate("outTell")) { this.played.add("outtell"); return; }
      this.played.add("outtell");
      for (const [k, role] of Object.entries(this.known)) {
        const x = Number(k); if (x === this.seat || !s.players[x]?.alive) continue;
        // (owner 2026-12-07) the exact role or nothing: a villager tells the truth, a thief frames with a named thief role
        if (mine === "V") say({ t: "saw_role", target: x, role });
        else if (sideOf(role) === "V") say({ t: "saw_role", target: x, role: THIEF_ROLES.find((y) => s.rolesInPlay.includes(y)) ?? "Chor" });
      }
      return;
    }
    if (ph.kind === "vote") {
      const bal = ph.ballots as Record<number, Ballot>;
      const cnt: Record<number, number> = {};
      for (const b of Object.values(bal)) if (b.for !== null) cnt[b.for] = (cnt[b.for] ?? 0) + 1;
      const lead = Object.keys(cnt).map(Number).sort((a, b) => cnt[b] - cnt[a])[0];
      const talked = this.saidSince(s, ph.opened);
      // [107] FLAIL: the vote is on me — plead and point at anyone
      if (!talked && lead === this.seat && cnt[lead] >= 2 && this.roll(`flail:${ph.opened}`) < this.rate("flail")) {
        say(this.selfLine(s));
        const pick = live.filter((x) => !this.trusts(s, x)).sort((a, b) => this.roll(`fl:${a}:${ph.opened}`) - this.roll(`fl:${b}:${ph.opened}`)).slice(0, 2);
        for (const x of pick) say({ t: "accuse", target: x });
        return;
      }
      // [120] holding a result: "good thing I'm voting him!" — the vote again, out loud
      const mineB = bal[this.seat];
      if (!talked && mineB?.for != null && this.known[mineB.for] && sideOf(this.known[mineB.for]) !== mine && mine === "V" && this.roll(`conf:${ph.opened}`) < this.rate("confirm")) { say({ t: "accuse", target: mineB.for }); return; }
      // [111] FIGHT for a trusted player who is on the block
      if (!talked && mine === "V" && lead !== undefined && lead !== this.seat && this.trusts(s, lead) && cnt[lead] >= 2 && this.roll(`fight:${ph.opened}`) < this.rate("fight")) { say({ t: "vouch", target: lead }); return; }
      return;
    }
    const thisRound = this.saidSince(s, rs);
    if (mine === "T") {
      // [41+89] BUDDY one villager all game (an "audience of one" for the final vote)
      if (!this.played.has("buddy") && this.turns > this.n / 2 && this.roll("buddy") < this.rate("buddy")) {
        const cand = live.filter((x) => !(this.known[x] && sideOf(this.known[x]) === "T"));
        if (cand.length) { const b = cand.sort((a, c) => (this.pointed[a] ?? 0) - (this.pointed[c] ?? 0) || (this.vouched[c] ?? 0) - (this.vouched[a] ?? 0))[0]; this.played.add("buddy"); say({ t: "vouch", target: b }); return; }
      }
      // [79] "I have the Tunga Stone" — a lie that draws a Hera Pheri away from the real holder
      if (!this.played.has("stone") && s.round > 1 && !me.hand.some(isStone) && this.roll("bait") < this.rate("stoneBait")) { this.played.add("stone"); say({ t: "stone", target: this.seat, has: true, which: "TUNGA_STONE" }); return; }
      // [101] ACTIVE LURKING: sounds busy, names nobody
      if (!thisRound && this.roll(`lurk:${s.round}`) < this.rate("lurk")) { say({ t: "react", emoji: this.roll(`lk:${s.round}`) < 0.5 ? "doubt" : "shock" }); return; }
      // [84] a thief's cheer when a likely villager goes out
      if (this.lastOut !== null && this.outAt >= rs && !this.saidSince(s, this.outAt) && !(this.known[this.lastOut] && sideOf(this.known[this.lastOut]) === "T") && this.roll(`emo:${this.outAt}`) < this.rate("emoji")) { say({ t: "react", emoji: "cheer" }); return; }
    } else if (!thisRound && s.round > 1 && this.roll(`rv:${s.round}`) < this.rate("revouch")) {
      // [109] speak for the players I trust AGAIN (tables forget yesterday's good word)
      const tr = live.filter((x) => this.trusts(s, x));
      if (tr.length) { say({ t: "vouch", target: tr[Math.floor(this.roll(`rvx:${s.round}`) * tr.length)] }); return; }
      if ((this.pointed[this.seat] ?? 0) >= 1) { say(this.selfLine(s)); return; }
    }
  }

  /** HUNCHES (owner): said once when one forms; at a big moment (Faisla, final vote, Teer Kaman aim) the top hunch resurfaces */
  hunch(s: State, r: R, bigMoment: number | null) {
    const p = this.p(s), mine = this.side(s);
    const live = living(s).filter((q) => q.seat !== this.seat).map((q) => q.seat);
    if (!live.length) return;
    this.habitTalk(s, r, live, p, mine);
    if (!this.me(s).alive) return;
    const prior = this.K / Math.max(1, this.n - 1);
    const score = (x: number) => (mine === "V" ? p[x] : (1 - p[x]) * (1 + (this.stone[x] ?? 0) + (this.accusedMe[x] ?? 0)) * 0.5);
    const top = live.reduce((a, b) => (score(b) > score(a) ? b : a), live[0]);
    const strong = mine === "V" ? p[top] > (TRY.includes("a") ? prior + 0.4 * (1 - prior) : Math.max(0.55, prior * 1.8)) : score(top) > 0.6 && next(r) < this.skill.lies;
    if (!strong) return;
    if (!this.hunched.has(top) && this.hunchRound !== s.round && this.hunched.size < (TRY.includes("x") && mine === "V" ? 2 + Math.floor(this.K / 2) : 2) && next(r) < this.talky * 0.5) { this.hunched.add(top); this.hunchRound = s.round; this.out.push({ t: "accuse", target: top }); return; }
    if (bigMoment !== null && this.resurfaced !== bigMoment && this.hunched.has(top) && next(r) < this.talky * (TRY.includes("x") && mine === "V" ? 0.7 : 0.3)) { this.resurfaced = bigMoment; this.out.push({ t: "accuse", target: top }); }
  }
}

// ---------------------------------------------------------------- decisions
const count = (h: Card[], c: Card) => h.filter((x) => x === c).length;
const others = (s: State, seat: number) => living(s).filter((p) => p.seat !== seat).map((p) => p.seat);
const argmax = (xs: number[], f: (x: number) => number) => xs.reduce((a, b) => (f(b) > f(a) ? b : a), xs[0]);

/** how much I want x gone: villagers hunt thieves; thieves hunt villagers (most of all Stone-holders and accusers) */
function threat(b: Brain, s: State, p: number[], x: number) {
  if (b.side(s) === "V") return p[x] + (b.stone[x] ?? 0) * p[x];
  // [133] what makes a villager dangerous to thieves: the obvious villager, the persuader, the one hunting us (votes for
  // us), the quiet unreadable one — a skilled thief aims Teer Kaman, Hera Pheri and Faisla there
  const said = Object.values(b.said), avg = said.length ? said.reduce((a, c) => a + c, 0) / said.length : 1;
  const danger = Math.min(1, (b.vouched[x] ?? 0) / 2) * 0.3 + Math.min(1, (b.said[x] ?? 0) / Math.max(1, 2 * avg)) * 0.4
    + Math.min(1, (b.hunter[x] ?? 0) / 2) * 0.3 + (!(b.said[x] ?? 0) && b.turns > b.n ? 0.2 : 0);
  return (1 - p[x]) * (0.5 + (b.stone[x] ?? 0) + 0.5 * (b.accusedMe[x] ?? 0) + b.rate("target") * danger);
}

function keepScore(b: Brain, s: State, c: Card, hand: Card[]) {
  if (isStone(c)) return 10;
  if (c === "DAL_BADAL") return b.side(s) === "T" ? 8 : -1;
  return count(hand, c) >= 2 ? 3 : 1;
}
/** PASSING ON PURPOSE (owner 2026-11-22: "only coordination can happen to pass the Stone or specific cards") — the same
 *  3 face-down cards to the next player as always; a bot only CHOOSES them with a plan:
 *   · in danger, holding a Stone, and the next player is a teammate I trust → the Stone goes to them
 *   · to a teammate: the strong cards I can't use (they may make a pair); to a suspect: the weak ones */
function choosePass(b: Brain, s: State, keep: number, r: R): Card[] {
  const hand = [...b.me(s).hand], mine = b.side(s), p = b.p(s);
  const nx = nextLiving(s, b.seat);
  const friend = b.known[nx] ? sideOf(b.known[nx]) === mine : mine === "V" ? p[nx] < b.trust(0.15) : false;
  const foe = b.known[nx] ? sideOf(b.known[nx]) !== mine : mine === "V" ? p[nx] > 0.5 : false;
  const danger = (b.accusedMe ? Object.values(b.accusedMe).reduce((a, c) => a + c, 0) : 0) + (b.pointed[b.seat] ?? 0) >= 2 && b.pressure(s) > 0.5;
  const lastTurn = s.round >= s.rounds && living(s).every((q) => s.played.includes(q.seat));
  const strong = (c: Card) => c === "TEER_KAMAN" || c === "FAISLA" || c === "KUNDLI" || (mine === "T" && c === "HERA_PHERI");
  const score = (c: Card) => {
    let v = keepScore(b, s, c, hand);
    if (!EXP.includes("C")) return v;
    if (isStone(c) && friend && danger) v = -5; // hand the Stone to a safe pair of hands
    // [6.4] a Stone in the last pile counts for the village: a villager taking the game's LAST turn passes its Stones
    else if (isStone(c) && mine === "V" && lastTurn && EXP.includes("L")) v = -6;
    else if (b.askedBy[nx] === c && !isStone(c) && count(hand, c) < 2) v = friend ? -4 : foe ? v + 2 : v - 1; // they asked for it
    else if (!isStone(c) && count(hand, c) < 2) v += friend ? (strong(c) ? -0.5 : 0.3) : foe ? (strong(c) ? 0.5 : -0.3) : 0;
    return v;
  };
  const careless = next(r) < b.rate("careless"); // [21] no plan: keep the Stones and pairs, the rest is luck
  const ranked = hand.map((c) => ({ c, v: careless ? keepScore(b, s, c, hand) + next(r) * 2.5 : score(c) + next(r) * 0.3 })).sort((x, y) => y.v - x.v);
  return ranked.slice(keep).slice(0, Math.min(3, hand.length - keep)).map((x) => x.c);
}
function dbTargets(b: Brain, s: State, p: number[]): number[] {
  const o = others(s, b.seat);
  return [...o].sort((x, y) => threat(b, s, p, y) - threat(b, s, p, x)).slice(0, Math.min(3, o.length));
}

function chooseTurn(b: Brain, s: State, r: R): Move {
  const me = b.me(s), hand = me.hand, o = others(s, b.seat), p = b.p(s), mine = me.side;
  const late = s.round >= s.rounds;
  const pair = (a: Action) => count(hand, a) >= 2;
  const heat = Object.values(b.accusedMe).reduce((a, c) => a + c, 0);
  // [17] beginners forget Dal Badal, or fire it too early
  const dbForgot = b.roll("dbmiss") < b.rate("dbMiss");
  if (canDalBadal(s, b.seat) && !dbForgot && (heat >= (TRY.includes("d") ? 1 : 2) || (late && !hand.some(isStone) && next(r) < 0.5) || (s.round === 1 && next(r) < b.rate("dbMiss") * 0.3))) return { kind: "dal_badal", targets: dbTargets(b, s, p) };
  const sure = o.find((x) => b.known[x] && sideOf(b.known[x]) !== mine);
  if (pair("TEER_KAMAN") && sure !== undefined) return { kind: "teer_kaman", target: sure };
  // [2.4] playing a pair means passing ALL 3 cards left — a Stone too. (owner 2026-11-22) "villagers and thieves both
  // try to hold the Stone, they are the only person they can trust at the start; once info starts revealing they take
  // the call to pass the Stone or keep it." Early: hold. Later: play only when the next player is someone I trust.
  if ((EXP.includes("H") || (EXP.includes("h") && mine === "V")) && hand.some(isStone)) {
    const nx = nextLiving(s, b.seat);
    const trusted = b.known[nx] ? sideOf(b.known[nx]) === mine : mine === "V" ? p[nx] < b.trust(0.15) : false;
    const informed = Object.keys(b.known).length > 1 || b.pressure(s) > 0.5;
    // [9] a beginner sometimes plays its pair anyway — and its Stone goes left with the 3 cards
    if ((!informed || !trusted) && next(r) >= b.rate("stoneSlip")) return { kind: "pass" };
  }
  if (pair("HERA_PHERI")) {
    const bar = (EXP.includes("X") && mine === "V") || (TRY.includes("h") && mine === "T") ? 0.3 : 0.5;
    // (owner 2026-12-09 "give thieves weapons") a thief robs the Stone TAGS: whoever said out loud they hold a Stone
    const tagged = mine === "T" ? o.filter((x) => b.claimed[x] !== undefined && p[x] < 0.6 && !(b.known[x] && sideOf(b.known[x]) === "T")) : [];
    if (tagged.length) return { kind: "play", card: "HERA_PHERI", target: argmax(tagged, (x) => (b.stone[x] ?? 0) + (b.took[x] ? 0.5 : 0)) };
    const rich = o.filter((x) => (b.stone[x] ?? 0) > bar && (mine === "V" ? p[x] > 0.4 : p[x] < 0.6));
    if (rich.length) return { kind: "play", card: "HERA_PHERI", target: argmax(rich, (x) => b.stone[x]!) };
  }
  const top = argmax(o, (x) => threat(b, s, p, x));
  const prior = b.K / Math.max(1, b.n - 1);
  const press = EXP.includes("P") ? b.pressure(s) : 0; // (owner 2026-11-22) losing → take risks
  const confident = mine === "V" ? p[top] > Math.max(0.6 - 0.2 * press, prior * (2 - press)) : threat(b, s, p, top) > 1 - 0.4 * press;
  const stoneThief = mine === "V" && EXP.includes("X") && o.some((x) => (b.known[x] ? sideOf(b.known[x]) === "T" : p[x] > 0.55) && (b.stone[x] ?? 0) > 0.4);
  // [16] a beginner sits on a weapon pair all game · [13] or calls a Faisla on one hunch
  const sits = (c: Action) => !late && b.roll(`sit:${c}`) < b.rate("sit");
  if (pair("FAISLA") && !sits("FAISLA") && (confident || stoneThief || (late && next(r) < 0.5 + 0.4 * press) || next(r) < b.rate("faislaEarly"))) return { kind: "play", card: "FAISLA" };
  const qw = (x: number) => (EXP.includes("X") ? (b.quiet[x] ?? 0) * 0.08 : 0); // the quiet-pass tell
  if (pair("KUNDLI")) { const unk = o.filter((x) => !b.known[x]); if (unk.length) return { kind: "play", card: "KUNDLI", target: argmax(unk, (x) => p[x] * (1 - p[x]) + qw(x) + next(r) * 0.05) }; }
  if (pair("TALASHI")) { const unk = o.filter((x) => b.stone[x] === undefined || (b.stone[x]! > 0 && b.stone[x]! < 1)); if (unk.length) return { kind: "play", card: "TALASHI", target: argmax(unk, (x) => (b.stone[x] ?? 2 / b.n) + 0.5 * (mine === "V" ? p[x] : 1 - p[x]) + qw(x) + next(r) * 0.1) }; }
  // (owner 2026-12-11, game VXPSY) Talashi is for finding a Stone: aim it where a Stone may be (Stone odds first, then
  // suspicion). A player who just played a pair holds 2 fresh cards = Stone odds 0 (follow()), so is never picked;
  // one who took cards (Faisla caller, Teer Kaman hit, Hera Pheri) keeps the odds of what they took
  // (owner 2026-11-21, game NRMFZ: a bot held two Teer Kamans all game and never shot) a pair is a weapon: fire it when
  // the chance of a HIT is real — sooner in the last round, when a kept pair is a wasted pair
  if (pair("TEER_KAMAN") && EXP.includes("T")) {
    const best = argmax(o, (x) => tkOdds(b, s, p, x));
    // villagers need better odds than thieves (tuned on scripts/ab-brain.mts to keep the 46-53% balance)
    const bar = (mine === "V" ? (late ? 0.4 : 0.6) : (late ? 0.25 : 0.4) - (TRY.includes("j") ? 0.1 : 0)) - 0.15 * press - 0.3 * b.rate("tkGut"); // [14]
    if (!sits("TEER_KAMAN") && tkOdds(b, s, p, best) >= bar) return { kind: "teer_kaman", target: best };
  }
  if (pair("BHUKAMP") && next(r) < 0.25) return { kind: "play", card: "BHUKAMP", dir: quakeSide(b, s, p, r) };
  // [7] a pair played "just to do something", on whoever
  if (next(r) < b.rate("pairAct")) {
    const held = (["FAISLA", "KUNDLI", "TALASHI", "HERA_PHERI", "TEER_KAMAN", "BHUKAMP"] as Action[]).filter(pair);
    if (held.length && o.length) {
      const c = held[Math.floor(next(r) * held.length)], x = o[Math.floor(next(r) * o.length)];
      if (c === "TEER_KAMAN") return { kind: "teer_kaman", target: x };
      return c === "BHUKAMP" ? { kind: "play", card: c, dir: quakeSide(b, s, p, r) } : c === "FAISLA" ? { kind: "play", card: c } : { kind: "play", card: c, target: x };
    }
  }
  return { kind: "pass" };
}

/** the chance a Teer Kaman at x HITS: x is on the other side × the right role is among my guesses */
function tkOdds(b: Brain, s: State, p: number[], x: number): number {
  const k = tkRoles(s), mine = b.side(s);
  if (b.known[x]) return sideOf(b.known[x]) !== mine ? 1 : 0;
  const theirSide = mine === "V" ? p[x] : 1 - p[x];
  const other: Side = mine === "V" ? "T" : "V";
  // roles x cannot have: mine, and every role I know someone else holds
  const taken = new Set(Object.entries(b.known).filter(([seat]) => Number(seat) !== x).map(([, r]) => r));
  // + what players I trust told me: roles they saw on others, and their own claims (a trusted villager's claim is true)
  const trust = (y: number) => (mine === "V" ? p[y] < b.trust(0.3) : false);
  for (const [seat, t] of Object.entries(b.told)) if (Number(seat) !== x && trust(t.from)) taken.add(t.role);
  for (const [seat, r] of Object.entries(b.claims)) if (Number(seat) !== x && trust(Number(seat))) taken.add(r);
  if (b.told[x] && trust(b.told[x].from)) return sideOf(b.told[x].role) === other ? theirSide * 0.9 + 0.1 : 0;
  const pool = s.rolesInPlay.filter((r) => sideOf(r) === other && !taken.has(r));
  // a thief aiming at a villager whose role someone reported out loud: that's the role to name
  if (mine === "T" && b.told[x] && sideOf(b.told[x].role) === "V") return theirSide * 0.85;
  // a thief aiming at a villager: the villager's own claim is most likely true
  if (mine === "T" && b.claims[x] && sideOf(b.claims[x]) === "V" && !taken.has(b.claims[x])) return theirSide * 0.8;
  return pool.length ? theirSide * Math.min(1, k / pool.length) : 0;
}

function chooseShoot(b: Brain, s: State, target: number, r: R): Move {
  const k = tkRoles(s);
  const want = b.known[target] ? [b.known[target]] : b.told[target] && (b.side(s) === "T" ? sideOf(b.told[target].role) === "V" : sideOf(b.told[target].role) === "T") ? [b.told[target].role] : [];
  const other = b.side(s) === "V" ? "T" : "V";
  if (want.length && next(r) < b.rate("tkWrong")) want.shift(); // [15]
  if (other === "V" && b.claims[target] && sideOf(b.claims[target]) === "V" && !want.length) want.push(b.claims[target]); // a villager's claim is usually true
  const taken = new Set(Object.entries(b.known).filter(([seat]) => Number(seat) !== target).map(([, x]) => x));
  const pool = s.rolesInPlay.filter((x) => !want.includes(x) && sideOf(x) === other && !taken.has(x) && b.claims[target] !== x).sort(() => next(r) - 0.5);
  const rest = s.rolesInPlay.filter((x) => !want.includes(x) && !pool.includes(x));
  return { kind: "shoot", roles: [...new Set([...want, ...pool, ...rest])].slice(0, k) };
}

/** the live count of an open vote (the first ballot weighs `anchor` for a beginner: the first vote pulls the rest) */
function liveCount(b: Brain, s: State) {
  const ph = s.phase as Extract<State["phase"], { kind: "vote" }>;
  const ballots = ph.ballots as Record<number, Ballot>;
  const first = s.events.find((e) => e.n > ph.opened && e.type === "ballot" && (e.data as { for?: number | null }).for != null);
  const firstFor = first ? (first.data as { for: number }).for : null;
  const c: Record<number, number> = {};
  for (const [v, x] of Object.entries(ballots)) if (Number(v) !== b.seat && x.for !== null) c[x.for] = (c[x.for] ?? 0) + 1;
  if (firstFor !== null && c[firstFor]) c[firstFor] += b.rate("anchor") - 1;
  const L = Object.keys(c).map(Number).sort((x, y) => c[y] - c[x])[0];
  // [51] one loud "no": someone else vouched for the leader since the vote opened — the pile-on stalls
  const dissent = L !== undefined && s.events.some((e) => e.n > ph.opened && e.type === "say" && (e.data as { seat?: number; talk?: Talk }).talk?.t === "vouch" && ((e.data as { talk: { target: number } }).talk.target === L) && (e.data as { seat: number }).seat !== L);
  return { ph, ballots, c, L, top: L === undefined ? 0 : c[L], dissent };
}

/** HUMAN VOTING HABITS (owner 2026-11-23), before the reasoned vote: revenge, the caught liar, going with the group,
 *  a thief's bus, a thief waiting to join in the middle. null = no habit fired, vote by reason. */
function habitVote(b: Brain, s: State, final: boolean): Move | null {
  const { ph, c, L, top, dissent } = liveCount(b, s);
  const o = others(s, b.seat), mine = b.side(s), key = `${ph.opened}`;
  const partner = (x: number) => !!b.known[x] && sideOf(b.known[x]) === "T";
  if (mine === "V" && o.some((x) => b.known[x] && sideOf(b.known[x]) === "T")) return null; // I KNOW a thief: no habits
  // [53] revenge: vote whoever accused me
  const acc = o.filter((x) => (b.accusedMe[x] ?? 0) > 0 && !b.trusts(s, x));
  if (acc.length && b.roll(`rev:${key}`) < b.rate("revenge")) return { kind: "vote", for: argmax(acc, (x) => b.accusedMe[x]), extra: s.extraVote === b.seat && final };
  // [82] always vote a caught liar
  const liars = o.filter((x) => b.liars.has(x) && !b.trusts(s, x) && !(mine === "T" && partner(x)));
  if (mine === "V" && liars.length && b.roll(`liar:${key}`) < b.rate("liar")) return { kind: "vote", for: liars[0], extra: s.extraVote === b.seat && final };
  if (L !== undefined && L !== b.seat) {
    const living_ = living(s).length;
    // [58+115] a thief votes out a partner who is going anyway (to look clean) — beginners more than skilled
    if (mine === "T" && partner(L) && top >= Math.floor(living_ / 2) && b.roll(`bus:${key}`) < b.rate("bus")) return { kind: "vote", for: L, extra: false };
    // [49+50] go with the group: a beginner follows one vote, others two (the first ballot weighs more for beginners)
    if (!b.trusts(s, L) && !(mine === "T" && partner(L)) && top >= 2 - (b.rate("anchor") > 1.4 ? 1 : 0) && b.roll(`herd:${key}`) < b.rate("herd") * (dissent ? 0.15 : 1))
      return { kind: "vote", for: L, extra: s.extraVote === b.seat && final };
  }
  // [92] a skilled thief never starts a pile-on: it waits, then joins in the middle (see reconsider)
  if (mine === "T" && !final && !Object.keys(c).length && b.roll(`mid0:${key}`) < b.rate("middle")) return { kind: "vote", for: null };
  return null;
}

function chooseVote(b: Brain, s: State, final: boolean, r: R): Move {
  const habit = habitVote(b, s, final);
  if (habit) return habit;
  const o = others(s, b.seat), p = b.p(s), mine = b.side(s);
  const gut = b.rate("gut"), tunnel = (x: number) => (x === b.firstHunch ? 0.3 * b.rate("tunnel") : 0); // [54] [35]
  // the table's mood: real tables gang up on the most-pointed-at player (a split vote is a tie, and a tie does nothing)
  const mood = (x: number) => Math.min(3, b.pointed[x] ?? 0) * 0.08;
  const known = (x: number) => (b.known[x] ? (sideOf(b.known[x]) === mine ? -2 : 2) : 0);
  if (mine === "V") {
    // [6.2] the final vote moves the out player's Stones to the OTHER team: a thief out with a Stone = a Stone for us,
    // a villager out with a Stone = a Stone for them. So weigh who holds a Stone, both ways.
    const swing = (x: number) => ((final || EXP.includes("X")) && EXP.includes("F") ? (b.stone[x] ?? 0) * (2 * p[x] - 1) * (TRY.includes("o") ? 1.2 : 0.6) : 0);
    const top = argmax(o, (x) => p[x] + mood(x) * (TRY.includes("c") ? 3 : 1) + known(x) + swing(x) + tunnel(x) + next(r) * (0.02 + 0.6 * gut));
    const prior = b.K / Math.max(1, b.n - 1);
    // the FINAL vote: everyone votes (nothing to save the vote for); a Faisla: only when the case is real (a gut voter votes anyway)
    if (!final && p[top] + mood(top) < prior * 1.5 && known(top) <= 0 && next(r) >= gut) return { kind: "vote", for: null };
    return { kind: "vote", for: top, extra: s.extraVote === b.seat && (final || p[top] > 0.8) };
  }
  // a thief: never votes for a partner it knows; rides the table's mood onto a villager, most of all a Stone-holder
  const top = argmax(o, (x) => threat(b, s, p, x) + mood(x) * 2 + known(x) + (final ? (b.stone[x] ?? 0) * 0.5 : 0) + next(r) * (0.05 + 0.5 * gut));
  if (!final && threat(b, s, p, top) < 0.6) return { kind: "vote", for: null };
  return { kind: "vote", for: top, extra: s.extraVote === b.seat && final };
}

/** (owner 2026-12-09) a vote opens: what a bot says FIRST, before anyone votes — the hard evidence it has on a player
 *  still in the game: "X has the Bhadra Stone" for a player who took a Stone-holder's cards (the tag moved), or for
 *  the player my own Stone went to. A villager says it about anyone it doesn't trust; a thief keeps quiet about its
 *  partner and its own taking. null = nothing to say. */
export function voteEvidence(b: Brain, s: State): Talk | null {
  if (!b.me(s).alive) return null;
  const p = b.p(s), mine = b.side(s);
  const said = (x: number) => s.events.some((e) => e.type === "say" && (e.data as { seat?: number; talk?: Talk })?.seat === b.seat
    && (e.data as { talk?: Talk }).talk?.t === "stone" && ((e.data as { talk?: Talk }).talk as { target?: number }).target === x
    && e.n > ((s.phase as { opened?: number }).opened ?? 0) - 1);
  const live = (x: number) => x !== b.seat && Boolean(s.players[x]?.alive);
  const asStone = (w: Card | "STONE") => (w === "STONE" ? undefined : (w as "TUNGA_STONE"));
  if (mine === "T") {
    // (owner 2026-12-09 "give thieves weapons") FRAME: a thief that is (or whose partner is) in trouble names a villager
    // as the Stone-holder when the vote opens, so the evidence clashes and the table has to judge who lies
    const mates = (x: number) => x === b.seat || (b.known[x] !== undefined && sideOf(b.known[x]) === "T");
    const hot = Object.keys(b.took).some((k) => mates(Number(k))) || s.players.some((q) => q.alive && mates(q.seat) && (b.claimed[q.seat] !== undefined || (b.pointed[q.seat] ?? 0) >= 2));
    if (!hot || b.roll(`frame:${(s.phase as { opened?: number }).opened ?? 0}`) > b.skill.lies) return null;
    const pick = argmax(s.players.filter((q) => live(q.seat) && !mates(q.seat)).map((q) => q.seat), (x) => (b.stone[x] ?? 0) + (b.pointed[x] ?? 0) * 0.2);
    if (pick === undefined || said(pick)) return null;
    return { t: "stone", target: pick, has: true, which: "BHADRA_STONE" };
  }
  if (mine === "V") {
    const found = b.foundStone(s);
    if (found) return found;
    for (const [k, st] of Object.entries(b.stoneWent)) { const x = Number(k); if (live(x) && p[x] > 0.3 && !said(x)) return { t: "stone", target: x, has: true, which: st[0] as "TUNGA_STONE" }; }
    for (const [k, t] of Object.entries(b.took)) { const x = Number(k); if (live(x) && !b.trusts(s, x) && !said(x)) return { t: "stone", target: x, has: true, which: asStone(t.which) }; }
  }
  return null;
}

/** THE LAST WORD (owner 2026-12-10: "no one literally talks at the final vote, which is the most intense moment"): once,
 *  before it votes, every living bot says its strongest line; only the very quiet ones may not. A villager: where a Stone
 *  is, the thief its Kundli saw, its own role when that role is disputed or the table points at it, else its top suspect.
 *  A thief: the frame (voteEvidence), else the villager the table already doubts. */
export function lastWord(b: Brain, s: State): Talk | null {
  const ph = s.phase;
  if (!EXP.includes("5") || ph.kind !== "vote" || !ph.final || !b.me(s).alive || b.saidSince(s, ph.opened)) return null;
  const hard = voteEvidence(b, s);
  if (hard) return hard;
  if (b.boldness(s, "last") <= 0.55) return null;
  const me = b.me(s), o = others(s, b.seat), p = b.p(s);
  const thief = (x: number) => b.known[x] !== undefined && sideOf(b.known[x]) === "T";
  if (b.side(s) === "V") {
    const caught = o.find(thief);
    if (caught !== undefined) return { t: "saw_role", target: caught, role: b.known[caught] };
    if ((b.impostors(s).length || (b.pointed[b.seat] ?? 0) >= 1) && !b.saidSince(s, b.since(b.seat), (t) => t.t === "claim" && t.role === me.role)) return { t: "claim", role: me.role };
    const doubt = o.filter((x) => !b.trusts(s, x));
    return doubt.length ? { t: "accuse", target: argmax(doubt, (x) => p[x]) } : null;
  }
  const prey = o.filter((x) => !thief(x));
  return prey.length ? { t: "accuse", target: argmax(prey, (x) => (b.pointed[x] ?? 0) * 0.3 + (b.stone[x] ?? 0) + 0.1 * b.roll(`prey:${x}`)) } : null;
}

/** (owner 2026-12-09) said out loud on my own turn just before a move:
 *  - a villager parting with a Stone names who gets it ("Raju has the Tunga Stone") — the tag goes on Raju;
 *  - a thief that took a tagged Stone-holder's cards covers by saying the same about the player it passes to
 *    (true or not), so the "Took" tag isn't the end of the story. */
export function beforeMove(b: Brain, s: State, m: Move): Talk | null {
  if (m.kind !== "give" || !canSpeak(s, b.seat)) return null;
  const to = nextLiving(s, b.seat);
  const st = m.cards.filter(isStone);
  if (b.side(s) === "V") return st.length ? { t: "stone", target: to, has: true, which: st[0] as "TUNGA_STONE" } : null;
  const took = b.took[b.seat];
  if (!took || b.roll(`cover:${s.events.length}`) > b.skill.lies) return null;
  if (b.known[to] && sideOf(b.known[to]) === "T") return null; // never point at a partner
  return { t: "stone", target: to, has: true, which: took.which === "STONE" ? undefined : (took.which as "TUNGA_STONE") };
}

/** THE OPEN VOTE, LIVE (owner 2026-11-22: "why didn't bots tie my vote to save an elimination"). Every vote shows as it
 *  lands, so a bot that already voted looks again: a thief swings to make a TIE when it or a partner is leading (a tie
 *  does nothing [3.5]); a villager swings onto the leader when that is a real suspect, or makes a tie to save a player it
 *  KNOWS is a villager. At most 2 changes per vote. null = keep my vote. */
export function reconsider(b: Brain, s: State): Move | null {
  const m = swing(b, s);
  // (owner 2026-12-10, game LKTGJ: a thief was going out 4-3 and two villagers left him) a villager whose vote keeps a real
  // suspect on top holds it, unless the other player is a KNOWN thief or clearly more suspect
  if (!m || m.kind !== "vote" || !EXP.includes("4") || s.phase.kind !== "vote" || b.side(s) !== "V") return m;
  const ballots = s.phase.ballots as Record<number, Ballot>, on = ballots[b.seat]?.for;
  if (on === null || on === undefined || b.trusts(s, on)) return m;
  const cnt: Record<number, number> = {};
  for (const [v, x] of Object.entries(ballots)) if (x.for !== null) cnt[x.for] = (cnt[x.for] ?? 0) + (x.extra && s.extraVote === Number(v) ? 2 : 1);
  if (cnt[on] < Math.max(...Object.values(cnt))) return m; // not about to go out: free to move
  const p = b.p(s), prior = b.K / Math.max(1, b.n - 1);
  if (p[on] < prior) return m;
  if (m.for !== null && ((b.known[m.for] && sideOf(b.known[m.for]) === "T") || p[m.for] > p[on] + 0.2)) return m;
  return null;
}
function swing(b: Brain, s: State): Move | null {
  const ph = s.phase;
  if (!EXP.includes("V")) return null;
  if (ph.kind !== "vote" || !b.me(s).alive) return null;
  const ballots = ph.ballots as Record<number, Ballot>;
  const mine = ballots[b.seat];
  if (!mine) return null;
  // (owner 2026-12-09) a villager voting for the player who took a Stone-holder's cards holds that vote: the table's
  // count is no reason to drop evidence (it still follows a KNOWN thief)
  if (b.side(s) === "V" && mine.for !== null && b.took[mine.for] !== undefined && !b.trusts(s, mine.for)) {
    const known = Object.entries(ballots).some(([, x]) => x.for !== null && x.for !== mine.for && b.known[x.for] !== undefined && sideOf(b.known[x.for]) === "T");
    if (!known) return null;
  }
  const changes = s.events.filter((e) => e.n > ph.opened && e.type === "ballot" && (e.data as { seat?: number; changed?: boolean }).seat === b.seat && (e.data as { changed?: boolean }).changed).length;
  if (changes >= 2) return null;
  const weight = (v: number, x: Ballot) => (x.extra && s.extraVote === v ? 2 : 1);
  const counts: Record<number, number> = {};
  for (const [v, x] of Object.entries(ballots)) if (Number(v) !== b.seat && x.for !== null) counts[x.for] = (counts[x.for] ?? 0) + weight(Number(v), x);
  const myW = weight(b.seat, mine);
  const o = others(s, b.seat), p = b.p(s), side = b.side(s);
  const c = (x: number) => counts[x] ?? 0;
  const lead = [...o, b.seat].sort((x, y) => c(y) - c(x));
  const L = lead[0], top = c(L);
  if (top === 0) return null;
  const friendOf = (x: number) => x === b.seat || (b.known[x] !== undefined && sideOf(b.known[x]) === side);
  const vote = (x: number | null): Move | null => (mine.for === x ? null : { kind: "vote", for: x, extra: mine.extra });
  const key = `${ph.opened}`, { dissent } = liveCount(b, s);
  // (owner 2026-12-01: "why didn't I have an option to say anything") LISTEN: something was said out loud after my vote —
  // a villager thinks again with what it now believes, and moves its vote if its best suspect changed
  if (side === "V") {
    let myLast = -1; for (let i = s.events.length - 1; i >= 0; i--) { const e = s.events[i]; if (e.type === "ballot" && (e.data as { seat?: number }).seat === b.seat) { myLast = i; break; } }
    const heard = s.events.slice(myLast + 1).some((e) => e.type === "say" && (e.data as { seat?: number }).seat !== b.seat);
    if (heard) {
      const again = chooseVote(b, s, ph.final, { rng: (Math.imul(ph.opened + 1, 2654435761) ^ (b.seat * 40503) ^ s.events.length) >>> 0 });
      if (again.kind === "vote" && again.for !== null && again.for !== mine.for && !friendOf(again.for)) return vote(again.for);
    }
  }
  const allIn = living(s).every((q) => ballots[q.seat] !== undefined);
  // [92] a skilled thief that waited joins the pile-on in the middle, once it has started
  if (side === "T" && mine.for === null && L !== b.seat && !friendOf(L) && top >= 1 && b.roll(`mid:${key}`) < b.rate("middle")) return vote(L);
  // [52] the LAST-SECOND SWITCH: everyone has voted and the table leans another way
  if (allIn && mine.for !== L && L !== b.seat && !friendOf(L) && !b.trusts(s, L) && !dissent && b.roll(`sw:${key}`) < b.rate("switchy")) return vote(L);
  // who would be out if I voted for x
  const outIf = (x: number | null) => {
    const t = { ...counts }; if (x !== null) t[x] = (t[x] ?? 0) + myW;
    const best = Math.max(...Object.values(t)); const at = Object.keys(t).filter((k) => t[+k] === best);
    return at.length === 1 ? Number(at[0]) : null;
  };
  // SAVE a friend (or me): find a vote that leaves nobody out, or someone else out
  if (friendOf(L) && outIf(mine.for) !== null && friendOf(outIf(mine.for)!)) {
    const tries = o.filter((x) => !friendOf(x)).sort((x, y) => c(y) - c(x));
    for (const x of tries) { const w = outIf(x); if (w === null || !friendOf(w)) return vote(x); }
    // [58] can't be saved: a thief may bus its partner
    if (side === "T" && L !== b.seat && b.roll(`bus2:${key}`) < b.rate("bus")) return vote(L);
    return null;
  }
  // [111] a villager FIGHTS for a player it trusts: a vote that makes a tie
  if (side === "V" && L !== b.seat && b.trusts(s, L) && outIf(mine.for) === L && b.roll(`fightv:${key}`) < b.rate("fight")) {
    for (const x of o.filter((y) => !b.trusts(s, y) && y !== L).sort((x, y) => c(y) - c(x))) { const w = outIf(x); if (w === null || w !== L) return vote(x); }
  }
  // PILE ON: a villager joins a leading real suspect so the vote isn't wasted on a split
  if (side === "V" && mine.for !== L && L !== b.seat && !friendOf(L)) {
    const prior = b.K / Math.max(1, b.n - 1);
    if (p[L] >= prior * (1.1 - 0.3 * b.pressure(s)) && (mine.for === null || p[L] >= p[mine.for] * 0.8 || c(mine.for) + myW < top)) return vote(L);
  }
  // a thief happy to see a villager go: add its vote to make it stick
  if (side === "T" && mine.for !== L && !friendOf(L) && outIf(L) === L && outIf(mine.for) !== L) return vote(L);
  return null;
}

export function decide(b: Brain, s: State, r: R): Move {
  const ph = s.phase;
  switch (ph.kind) {
    case "turn": return chooseTurn(b, s, r);
    case "pass": return { kind: "give", cards: choosePass(b, s, ph.keep, r) };
    case "vote": return chooseVote(b, s, ph.final, r);
    case "aim": return chooseShoot(b, s, ph.target, r);
    case "bhukamp": { const h = b.me(s).hand; return { kind: "bhukamp", card: [...h].sort((x, y) => keepScore(b, s, x, h) - keepScore(b, s, y, h))[0] }; }
    case "gift": {
      // BOT_LOGIC: a villager gives it to whom it trusts most; a thief only to a partner it knows, else the least threatening
      const p = b.p(s), l = living(s).map((q) => q.seat);
      return { kind: "gift", to: argmax(l, (x) => (b.side(s) === "V" ? -p[x] : b.known[x] && sideOf(b.known[x]) === "T" ? 9 : -threat(b, s, p, x))) };
    }
    default: throw new Error("nothing to decide");
  }
}

/** (owner 2026-12-09) Bhukamp: the player picks the side. Holding a Stone or Dal Badal, a bot sends it to the neighbour
 *  it trusts more (BOT_LOGIC §7: a villager the less suspected one; a thief a partner it knows, else the more suspected
 *  one); otherwise either side. */
function quakeSide(b: Brain, s: State, p: Record<number, number>, r: R): Dir {
  const L = nextLiving(s, b.seat), Rt = prevLiving(s, b.seat);
  if (L === Rt) return 1;
  const trust = (x: number) => (b.side(s) === "V" ? -(p[x] ?? 0.5) : b.known[x] && sideOf(b.known[x]) === "T" ? 9 : (p[x] ?? 0.5));
  if (b.me(s).hand.some((c) => isStone(c) || c === "DAL_BADAL")) return trust(L) >= trust(Rt) ? 1 : -1;
  return next(r) < 0.5 ? 1 : -1;
}

// ---------------------------------------------------------------- one whole game
export interface GameStats { players: number; winner: Side; reason: string; turns: number; dalBadal: number; tkHit: number; tkMiss: number; faislaOut: number; says: number; talkKinds: Record<string, number>; end: string[] }

export function playGame(n: number, seed: number, skill: Skill | ((seat: number) => Skill), probe?: (s: State, bots: Brain[]) => void, done?: (s: State) => void): GameStats {
  // names differ per game, so personalities do too; a bot's talkiness comes from its name exactly as on the server
  let s = newGame(Array.from({ length: n }, (_, i) => `B${i}.${seed % 9973}`), seed);
  const r: R = { rng: (seed * 2654435761) >>> 0 };
  const bots = s.players.map((p) => new Brain(p.seat, typeof skill === "function" ? skill(p.seat) : skill, talkyOf(p.name), s));
  for (const b of bots) {
    b.read(s, r);
    if (next(r) < 0.3 && canSpeak(s, b.seat)) s = move(s, b.seat, { kind: "say", talk: b.selfLine(s) });
  }
  let steps = 0, turns = 0, lastBig = -1;
  while (s.phase.kind !== "over" && steps++ < 4000) {
    const ph = s.phase;
    // a big moment opens: a Faisla vote, the final vote, a Teer Kaman aim
    const big = ph.kind === "vote" || ph.kind === "aim" ? s.events.length : null;
    const fresh = big !== null && lastBig === -1 ? big : null;
    if (big !== null && lastBig === -1) lastBig = big; if (big === null) lastBig = -1;
    // ONE VOICE AT A TIME, exactly as the server (owner 2026-11-23): one line out loud and at most one whisper per move
    const said: { seat: number; talk: Talk; prio: number }[] = [];
    const priv: (() => State)[] = [], urgent: (() => State)[] = [];
    const beats: { seat: number; talk: Talk; re: number }[] = [];
    for (const b of bots) {
      b.read(s, r);
      beats.push(...b.beats.splice(0).map((x) => ({ seat: b.seat, ...x })));
      b.hunch(s, r, fresh);
      if (EXP.includes("S")) b.scheme(s, r);
      // (owner 2026-12-09) only who may talk now talks (canSpeak); the rest is dropped, exactly as the server
      const asks = b.asks.splice(0), tells = b.tells.splice(0), outs = b.out.splice(0);
      // (owner 2026-12-10) REACTIONS any time: answering an accusation, answering a card aimed at it; accusing,
      // announcing, whispering only on its own turn — exactly as the server
      const reacts = b.react.splice(0);
      // (owner 2026-12-11) every line goes through exact(): a role named, never "a thief" / "with the village"
      const add = (talk: Talk, prio: number) => { const t = b.exact(s, talk); if (t && !saidJust(s, b.seat, t)) said.push({ seat: b.seat, talk: t, prio }); };
      if (canReact(s, b.seat)) {
        const owes = b.afterShuffle(s);
        if (owes) add(owes, 7);
        const mineIs = b.counter(s);
        if (mineIs) add(mineIs, 6);
        for (const t of b.defend(s)) add(t, talkPriority(s, b.seat, t) + 3);
        for (const t of reacts.filter((t) => worthSaying(s, b.seat, t)).slice(0, 2)) add(t, talkPriority(s, b.seat, t) + 2);
      }
      if (!canSpeak(s, b.seat)) continue;
      const found = b.foundStone(s);
      if (found) add(found, 5);
      for (const t of outs.filter((t) => worthSaying(s, b.seat, t)).slice(0, 2)) add(t, talkPriority(s, b.seat, t));
      for (const a of asks) { priv.push(() => ask(s, b.seat, a.to, a.card)); }
      for (const w of tells) { const wt = b.exact(s, w.talk); if (wt) (desperate(s, b.seat) ? urgent : priv).push(() => tell(s, b.seat, w.to, wt)); }
    }
    s = sayBeats(s, beats, (seat, t) => bots[seat].exact(s, t));
    if (s.phase.kind === "over") break;
    if (priv.length) { try { s = priv[Math.floor(next(r) * priv.length)](); } catch { /* seats moved */ } }
    for (const w of urgent.splice(0, 2)) { if (s.phase.kind === "over") break; try { s = w(); } catch { /* seats moved */ } } // desperate: they whisper too
    if (said.length && (s.phase as { kind: string }).kind !== "over") {
      const top = Math.max(...said.map((l) => l.prio)), best = said.filter((l) => l.prio === top);
      const l = best[Math.floor(next(r) * best.length)];
      s = move(s, l.seat, { kind: "say", talk: l.talk });
    }
    if (s.phase.kind === "over") break;
    // (owner 2026-12-09) a vote is open: hard evidence first, before the ballots (exactly as the server)
    if (s.phase.kind === "vote") {
      let lines = 0;
      for (const b of bots) {
        if (s.phase.kind !== "vote" || (lines >= 2 && !(s.phase.final && EXP.includes("5")))) break;
        if (b.seat in s.phase.ballots || !canSpeak(s, b.seat)) continue;
        b.read(s, r);
        const t = s.phase.final && EXP.includes("5") ? lastWord(b, s) : voteEvidence(b, s);
        const te = t && b.exact(s, t); if (te) { s = move(s, b.seat, { kind: "say", talk: te }); lines++; }
      }
    }
    if (s.phase.kind === "aim") {
      const tb = bots[s.phase.target];
      if (next(r) < 0.7 && !s.events.slice(-4).some((e) => e.type === "say" && (e.data as { seat: number }).seat === tb.seat))
        s = move(s, tb.seat, { kind: "say", talk: tb.selfLine(s) });
    }
    if (s.phase.kind === "vote" && !waitingOn(s).length) {
      // the open vote: everyone sees the count and may swing (a few rounds of looking again), then the clock closes it
      for (let look = 0; look < 3; look++) {
        let moved = false;
        for (const b of bots) { b.read(s, r); const m = reconsider(b, s); if (m) { s = move(s, b.seat, m); moved = true; } }
        if (!moved) break;
      }
      s = closeVoteNow(s); continue;
    }
    const who = waitingOn(s)[0];
    if (s.phase.kind === "turn") turns++;
    if (probe) probe(s, bots);
    const m = decide(bots[who], s, r);
    const pre0 = beforeMove(bots[who], s, m), pre = pre0 && bots[who].exact(s, pre0);
    if (pre) s = move(s, who, { kind: "say", talk: pre });
    s = move(s, who, m);
  }
  done?.(s);
  const ev = s.events;
  const over = s.phase.kind === "over" ? s.phase : { winner: "T" as Side, reason: "stuck" };
  return {
    players: n, winner: over.winner, reason: over.reason, turns,
    dalBadal: ev.filter((e) => e.type === "dal_badal").length,
    tkHit: ev.filter((e) => e.type === "teer_kaman" && (e.data as { hit: boolean }).hit).length,
    tkMiss: ev.filter((e) => e.type === "teer_kaman" && !(e.data as { hit: boolean }).hit).length,
    faislaOut: ev.filter((e) => e.type === "out").length - ev.filter((e) => e.type === "teer_kaman").length,
    says: ev.filter((e) => e.type === "say").length,
    end: endNotes(s),
    talkKinds: ev.filter((e) => e.type === "say").reduce((a, e) => { const t = (e.data as { talk: Talk }).talk; const k = t.t === "react" ? `react:${t.emoji}` : t.t; a[k] = (a[k] ?? 0) + 1; return a; }, {} as Record<string, number>),
  };
}

/** DIAGNOSIS: where each Stone ended and what the final vote did */
function endNotes(s: State): string[] {
  const out: string[] = [];
  const fin = [...s.events].reverse().find((e) => e.type === "vote" && (e.data as { final?: boolean }).final);
  const finIdx = fin ? fin.n : -1;
  const votedOutEv = finIdx >= 0 ? s.events.find((e) => e.n > finIdx && e.type === "out") : undefined;
  const votedOut = votedOutEv ? (votedOutEv.data as { seat: number }).seat : null;
  if (s.phase.kind === "over" && s.phase.reason.startsWith("Every")) out.push("wipe:" + s.phase.winner);
  else if (finIdx < 0) out.push("other");
  else out.push(votedOut === null ? "final:tie" : `final:out_${s.players[votedOut].side}`);
  for (const c of ["TUNGA_STONE", "BHADRA_STONE"] as Card[]) {
    if (s.pile.includes(c)) { out.push("stone:pile"); continue; }
    const p = s.players.find((x) => x.hand.includes(c));
    if (!p) { out.push("stone:gone"); continue; }
    out.push(`stone:${p.side}${p.seat === votedOut ? "_votedout" : ""}`);
  }
  return out;
}

/** for scripts/teams.mts: the team table the bots' games use (tsx may load game.ts twice — this is the bots' copy) */
export { TABLE as BOT_TABLE } from "./game";

/** DESPERATE (owner 2026-12-08: "if times are desperate, more talks and more whispers"): the bot's side is close to
 *  losing — the last round, the final vote, or its side down to a handful — so it says what it knows to win. */
export function desperate(s: State, seat: number): boolean {
  if (s.phase.kind === "vote" && s.phase.final) return true;
  if (s.round >= s.rounds) return true;
  const me = s.players[seat];
  if (!me?.alive) return false;
  const live = s.players.filter((p) => p.alive), T = live.filter((p) => sideOf(p.role) === "T").length, V = live.length - T;
  return sideOf(me.role) === "V" ? V <= T + 1 : T === 1 && s.round >= s.rounds - 1;
}

/** FEWER WORDS (owner 2026-12-08: "bots talk a lot, that's the problem"): a bot says at most ONE line out loud per round,
 *  never the same line twice in a game, and no reactions — except the last round's "my Kundli caught a thief" (prio 4). */
/** (owner 2026-12-11 "each reaction must be a beat") the reactions to the card just played, in order — the card's
 *  player first, then whoever it hit (at most 4) — each its own line, linked to the card (`re`) so the table gives it a beat */
export function sayBeats(s: State, lines: { seat: number; talk: Talk; re: number }[], exact: (seat: number, t: Talk) => Talk | null): State {
  const actorOf = (n: number) => (s.events.find((e) => e.n === n)?.data as { seat?: number } | undefined)?.seat;
  const order = [...lines].sort((a, b) => a.re - b.re || Number(a.seat !== actorOf(a.re)) - Number(b.seat !== actorOf(b.re)));
  let said = 0;
  for (const l of order) {
    if (s.phase.kind === "over" || said >= 4) break; // a Dal Badal moves 4 cards: each of the 4 may answer
    const t = exact(l.seat, l.talk);
    if (!t) continue;
    try { s = move(s, l.seat, { kind: "say", talk: t, re: l.re }); said++; } catch { /* the seats moved */ }
  }
  return s;
}

/** the same words from the same player a moment ago (a reaction already said it): not again */
export function saidJust(s: State, seat: number, t: Talk): boolean {
  const k = JSON.stringify(t);
  return s.events.slice(-12).some((e) => e.type === "say" && (e.data as { seat?: number }).seat === seat && JSON.stringify((e.data as { talk?: Talk }).talk) === k);
}

export function worthSaying(s: State, seat: number, t: Talk): boolean {
  if (t.t === "react") return false;
  const same = (k: Talk) => JSON.stringify(k) === JSON.stringify(t);
  let roundAt = 0;
  for (let i = s.events.length - 1; i >= 0; i--) if (s.events[i].type === "round") { roundAt = s.events[i].n; break; }
  let thisRound = false, moved = -1;
  // a new role card: "I am Baba" may be said again (it is about another card now)
  if (EXP.includes("D")) for (const e of s.events) if (e.type === "dal_badal") { const d = e.data as { seat: number; targets: number[] }; if ([d.seat, ...d.targets].includes("target" in t ? t.target : seat)) moved = e.n; }
  for (const e of s.events) {
    const d = e.data as { seat?: number; talk?: Talk } | undefined;
    if (e.type !== "say" || d?.seat !== seat || !d.talk) continue;
    if (e.n > moved && same(d.talk)) return false;
    if (e.n > roundAt) thisRound = true;
  }
  return !thisRound || desperate(s, seat) || talkPriority(s, seat, t) >= 4;
}

/** who gets the one line (owner 2026-11-23): answering about yourself 3 · hitting back at whoever accused you 2 ·
 *  news about someone else 1 · a reaction 0 */
export function talkPriority(s: State, seat: number, t: Talk): number {
  // (owner 2026-12-05) the last round: a Kundli naming a thief is the most urgent thing anyone can say
  if (t.t === "saw_role" && s.round >= s.rounds && sideOf(t.role) === "T") return 4;
  if (t.t === "claim" || (t.t === "stone" && t.target === seat)) return 3;
  if (t.t === "react") return 0;
  if (t.t === "accuse") {
    const back = s.events.slice(-30).some((e) => {
      const d = e.data as { seat?: number; talk?: Talk } | undefined;
      return e.type === "say" && d?.talk?.t === "accuse" && d.talk.target === seat && d.seat === t.target;
    });
    if (back) return 2;
    // (2026-12-01) "Raju is lying — I am the Kisaan": naming someone who claimed the role I claimed goes first
    const claimOf = (x: number) => { for (let i = s.events.length - 1; i >= 0; i--) { const d = s.events[i].data as { seat?: number; talk?: Talk } | undefined; if (s.events[i].type === "say" && d?.seat === x && d.talk?.t === "claim") return d.talk.role; } return undefined; };
    const mine = claimOf(seat);
    if (mine && claimOf(t.target) === mine) return 3;
  }
  return 1;
}

/** an ACTION CARD aimed at this seat (owner 2026-12-10: "action cards means all action cards") — answering one is a
 *  REACTION, any time: a card played on me (Kundli, Talashi, Hera Pheri, Teer Kaman…), a Dal Badal that shuffled me,
 *  a Bhukamp card passed to me, my cards taken */
function aimedAt(type: string, d: Record<string, unknown>, me: number): boolean {
  if (d.seat === me) return false;
  if (type === "robbed" || type === "bhukamp_got") return true;
  if (type === "play" || type === "teer_kaman" || type === "dal_badal") return d.target === me || (Array.isArray(d.targets) && d.targets.includes(me));
  return false;
}
