// TYPED CHAT -> WHAT THE BOTS HEAR (owner 2026-12-03: "make it happen with bots too", "no AI").
// A plain word-reader, no AI: it finds player names and game words (English + Hinglish) in what someone typed and turns
// them into the Talk moves the bots already understand (src/rules/game.ts Talk). People always read the exact words;
// bots read only what this file returns. Nothing here sees a secret: only the typed line, the names at the table, the
// roles in play and what was said OUT LOUD (or to this player) before — so it cannot leak anything.
// The full list of phrases it is built and tested against: src/rules/words.cases.ts (docs/CHAT_WORDS.md is printed from it).
import { THIEVES, VILLAGERS, type Card, type React, type State, type Talk } from "./game";

export interface WordsContext {
  /** the seat of whoever typed */
  me: number;
  players: { seat: number; name: string; alive?: boolean }[];
  /** roles in play (any role name is still understood) */
  roles?: string[];
  /** a private chat: the other player ("you" = them) */
  to?: number | null;
  /** the last thing each seat said out loud / to me (for "agree", "that's a lie", "yes") */
  lastTalk?: (seat: number) => Talk | null;
  /** who spoke last, before me */
  lastSpeaker?: number | null;
  /** an open question to me: "Riya, do you have a Stone?" */
  askedMe?: { from: number; what: "role" | "stone" } | null;
}

// ------------------------------------------------------------------ the words
const W = (s: string) => s.split(/\s+/).filter(Boolean);
const set = (s: string) => new Set(W(s));

const ROLE_ALIASES: Record<string, string[]> = {
  Kisaan: W("kisaan kisan kissan kisaan farmer kisaanji"),
  Sarpanch: W("sarpanch sarpunch sarpanj sarpach sarpnch mukhiya"),
  Baba: W("baba babaji"),
  Teacher: W("teacher techer teachr masterji teacherji"),
  Police: W("police polis pulis cop havaldar inspector policewala"),
  Doctor: W("doctor doc dr daktar doctr"),
  NRI: W("nri"),
  Deewani: W("deewani diwani dewani deewaani deewni diwaani"),
  Chor: W("chor"),
  Lootera: W("lootera lutera lutere loothera lootere lootra"),
  Gunda: W("gunda goonda gundaa gunde"),
  Daku: W("daku daaku dacoit dakoo daakoo"),
};
const ROLE_OF = new Map<string, string>();
for (const [role, list] of Object.entries(ROLE_ALIASES)) for (const w of list) ROLE_OF.set(w, role);

const ME = set("i im me my mine myself main mai mein maine mainne mujhe mujhko mera meri mere apun meko mereko");
const YOU = set("you u ur your yours yourself tu tum tujhe tumhe tera teri tere aap aapka aapki aapke tumhara tumhari tumhare tereko tujhko");
const COPULA = set("am hoon hun hu hoo hai h is are was tha thi ho");
const NEG = set("not no nahi nahin nai nhi na isnt aint dont doesnt didnt never mat nope nah without wasnt arent havent hasnt cant nobody nothing kuch");
const NEG_HARD = set("not nahi nahin nai nhi na isnt aint dont doesnt didnt never mat wasnt arent havent hasnt"); // "no" alone handled apart
const THIEF = set("thief thieves theif thiefs thif chor chori chors sus suss sussy suspicious susp fishy shady imposter impostor fake villain evil gaddar dhokebaaz dhokebaz bandit robber crook thug baddie bad weird ajeeb strange sketchy odd gadbad shak shaq doubtful");
const LIAR = set("liar liars lying lie lies lied jhoot jhooth jhuth jhoota jhootha jhuta jhooti jhoothi jhuti jhutha cap capping bluff bluffing bakwas faltu");
const VILLAGE = set("withus sahi villager villagers village gaon gaonwala gaonwale gaavwala gaonwali clean innocent good safe legit honest saccha sachcha sacha sachi sachchi apna apne apni team friend dost ally cleared trusted nirdosh imaandar imandar shareef sharif");
const TRUST = set("trust trusted trusting believe believed bharosa bharose yakeen yakin vouch vouching backing");
const STONE = set("stone stones ston stne stoen patthar pathar pathhar patthr gem gems ratna mani heera");
const TUNGA = set("tunga");
const BHADRA = set("bhadra bhadr badra");
const BOTH = set("both dono donon");
const HAVE = set("have has had got get gets holding hold holds holding paas pas pass mila mili mile milgaya kept keep keeping rakha rakhi rakhe rakhaa carrying carry own owns");
const GIVE = set("gave give given passed pass sent send diya di de dediya diye bheja went gaya gayi gya gyi");
const ANSWER_WORDS = set("villager villagers village gaonwala gaonwale innocent clean thief chor not nahi a the an hu hoon hun with");
const THIRD = set("he she him her his hers woh wo vo uska uski uske usne usko isne iska iski");
const STEAL = set("leliya stole steal stolen steals stealing took take taken snatched chura churaya churai churaliya churali chhina chheena chheen robbed rob loota");
const LOST = set("lost khoya khoyi khogaya gone");
const ASKW = set("what who which whose kya kaun kiske kiska kiski kon kidhar kahan where batao bata bol tell do does did are is has have kis");
const ROLEQ = set("role roles kaun kon identity character");
const AGREE = set("sach truth agree agreed agrees same true right correct exactly yes yeah yep ya yup yus haan han ha haa bilkul sahi facts fr real ok okay okk accha acha theek thik +1");
const DISAGREE = set("disagree wrong false galat bakwas nonsense cap nope nah");
const YES = set("yes yeah yep ya yup yus haan han ha haa ji bilkul sure");
const NO = set("no nope nah nahi nahin nai nhi na");
const VOTE = set("vote votes voting kick nikalo nikaal nikal hatao hata eliminate faisla shoot teer maro maaro maar finish remove bahar out kill killed maardo");
const SPARE = set("chhod chhodo chod chodo spare leave bachao bacha save");
const SAYS = set("claimed claims claiming sach truth bol bola boli bolta bolti raha rahi says said saying keh kaha kehta kehti speaks");
const KUNDLI = set("kundli kundali kundlii kundly kundlee");
const SAW = set("saw seen see dekha dekhi checked check found pata");
const TALASHI = set("talashi talaashi talasi searched search");
const CARD_OF: Record<string, Card> = {
  faisla: "FAISLA", faisala: "FAISLA", talashi: "TALASHI", talaashi: "TALASHI", kundli: "KUNDLI", kundali: "KUNDLI",
  herapheri: "HERA_PHERI", bhukamp: "BHUKAMP", bhukump: "BHUKAMP", teerkaman: "TEER_KAMAN", teer: "TEER_KAMAN",
  dalbadal: "DAL_BADAL",
};
const CARD_WORDS = "faisla|faisala|talashi|talaashi|kundli|kundali|herapheri|bhukamp|bhukump|teerkaman|dalbadal|stone|stones|tunga|bhadra";
const CARD_PAIR = new RegExp(`\\b(${CARD_WORDS})(?:\\s+and\\s+|\\s+aur\\s+|\\s*[+&,]\\s*)(${CARD_WORDS})\\b`, "g");
const REACT_WORDS: [React, Set<string>][] = [
  ["cheer", set("lol lmao lmfao haha hahaha hehe yay yayy woohoo wohoo yess yesss letsgo lessgo gg nice wow")],
  ["cry", set("cry crying noo nooo noooo sad rip ro rona dukh huhu")],
  ["shock", set("omg wtf whoa woah damn kya bhai bc arre arey shocked")],
  ["doubt", set("sure hmm hmmm acha accha achha suree")],
  ["angry", set("angry gussa ugh argh mad")],
  ["shh", set("shh shhh shhhh chup quiet")],
];
const REACT_EMOJI: [React, RegExp][] = [
  ["cheer", /[😂🤣😁😄😆🎉🥳😎🔥]/u], ["cry", /[😭😢🥺💔]/u], ["shock", /[😱😮😲🤯😳]/u],
  ["doubt", /[🙄🤨🧐🤔]/u], ["angry", /[😤😡🤬😠]/u], ["shh", /[🤫]/u],
];
const THUMBS_UP = /[👍✅💯]/u, THUMBS_DOWN = /[👎❌]/u;

// ------------------------------------------------------------------ text tools
/** "Riyaaa" -> "riya", "chorrr" -> "chor": letters said 3+ times count once (and 2 for oo/ee kept: "goonda") */
const squeeze = (w: string) => w.replace(/(.)\1{2,}/g, "$1");
function norm(text: string): string {
  return text.toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/\bi'm\b/g, "i am").replace(/\bim\b/g, "i am")
    .replace(/n't\b/g, "nt").replace(/'s\b/g, " is").replace(/'re\b/g, " are").replace(/'/g, "")
    .replace(/\bhera\s*pheri\b/g, "herapheri").replace(/\bteer\s*kaman\b/g, "teerkaman").replace(/\bdal\s*badal\b/g, "dalbadal")
    .replace(/\blets\s*go\b/g, "letsgo").replace(/\bmil\s*gaya\b/g, "milgaya").replace(/\bde\s*diya\b/g, "dediya")
    .replace(/\bchura\s*liya\b/g, "churaliya").replace(/\ble\s*(?:liya|li|gaya|gayi|gya)\b/g, "leliya").replace(/\bkho\s*gaya\b/g, "khogaya")
    .replace(/\b(?:with me|with us|mere saath|mere sath|hamare saath|hamare sath|apne saath|on my side|my side|meri side|on our side|our side|hamari side|apni side|on the village side)\b/g, " withus ")
    .replace(/\+\s*1\b/g, " +1 ")
    .replace(CARD_PAIR, "$1 $2"); // "Faisla and Kundli" stays one clause
}
function lev1(a: string, b: string) { // edit distance <= 1
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, d = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++d > 1) return false;
    if (a.length === b.length && a[i] === b[j + 1] && a[i + 1] === b[j]) { i += 2; j += 2; continue; } // "priyanak"
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return d + (a.length - i) + (b.length - j) <= 1;
}
/** every word a name can be typed as: "Bot Kiran" -> kiran, "Chiru800" -> chiru */
function nameKeys(name: string): string[] {
  const words = name.toLowerCase().replace(/[^a-z\s]/g, " ").split(/\s+/).filter((w) => w.length >= 2 && w !== "bot");
  return [...new Set(words.map(squeeze))];
}
const GAME_WORD = (w: string) => ROLE_OF.has(w) || ME.has(w) || YOU.has(w) || NEG.has(w) || THIEF.has(w) || LIAR.has(w) || VILLAGE.has(w)
  || TRUST.has(w) || STONE.has(w) || HAVE.has(w) || GIVE.has(w) || STEAL.has(w) || AGREE.has(w) || VOTE.has(w) || COPULA.has(w) || ASKW.has(w);

/** which seat (other than the speaker, unless it is their own name) a word names; null = none */
function seatFor(w: string, ctx: WordsContext): number | null {
  if (w.length < 2) return null;
  const hits: number[] = [];
  for (const p of ctx.players) {
    const keys = nameKeys(p.name);
    if (keys.some((k) => k === w)) return p.seat;
    if (GAME_WORD(w)) continue; // "is", "sahi", "chor" are never a fuzzy name
    if (keys.some((k) => (w.length >= 3 && k.length > w.length && k.startsWith(w)) || (w.length >= 4 && k.length >= 4 && lev1(k, w)))) hits.push(p.seat);
  }
  return hits.length === 1 ? hits[0] : null;
}

interface Clause { words: string[]; raw: string; q: boolean }
function clauses(text: string): Clause[] {
  const parts = norm(text).split(/(?<=\?)/).flatMap((piece) => piece.split(/\s*(?:[,.;!&\n]|\band\b|\baur\b|\bbut\b|\blekin\b|\bpar\b|\balso\b|\bthen\b|\bphir\b)\s*/));
  return parts.map((raw) => {
    const q = raw.includes("?");
    const words = raw.replace(/[^a-z0-9+\s]/g, " ").split(/\s+/).filter(Boolean).map((w) => (/^no{3,}$/.test(w) ? "noooo" : squeeze(w)));
    return { words, raw, q };
  }).filter((c) => c.words.length || /\p{Extended_Pictographic}/u.test(c.raw));
}

// ------------------------------------------------------------------ agree / disagree with what someone said
/** "+1" / "agree" / "Asha is right": say what they said */
export function agreeWith(seat: number, ctx: WordsContext): Talk[] {
  const k = ctx.lastTalk?.(seat);
  if (!k) return [];
  switch (k.t) {
    case "claim": return [{ t: "vouch", target: seat }];
    case "accuse": return [{ t: "accuse", target: k.target, ...(k.role ? { role: k.role } : {}) }];
    case "vouch": return [{ t: "vouch", target: k.target }];
    case "stone": return [{ ...k }];
    case "saw_role": return [THIEVES.includes(k.role) ? { t: "accuse", target: k.target } : { t: "vouch", target: k.target }];
    case "saw_cards": return k.cards.some((c) => c === "TUNGA_STONE" || c === "BHADRA_STONE") ? [{ t: "stone", target: k.target, has: true }] : [];
    default: return [];
  }
}
/** "that's a lie" / "galat" / 👎: the opposite of what they said (about me: I'm with the village, and they're lying) */
export function disagreeWith(seat: number, ctx: WordsContext): Talk[] {
  const k = ctx.lastTalk?.(seat);
  if (!k) return [{ t: "react", emoji: "doubt" }];
  switch (k.t) {
    case "claim": return [{ t: "accuse", target: seat }];
    case "accuse": return k.target === ctx.me ? [{ t: "vouch", target: ctx.me }, { t: "accuse", target: seat }] : [{ t: "vouch", target: k.target }];
    case "vouch": return [{ t: "accuse", target: k.target }];
    case "stone": return [{ t: "stone", target: k.target, has: !k.has, ...(k.which ? { which: k.which } : {}) }];
    case "saw_role": return k.target === ctx.me ? [{ t: "accuse", target: seat }] : [THIEVES.includes(k.role) ? { t: "vouch", target: k.target } : { t: "accuse", target: k.target }];
    case "saw_cards": return k.target === ctx.me ? [{ t: "accuse", target: seat }] : [{ t: "react", emoji: "doubt" }];
    default: return [{ t: "react", emoji: "doubt" }];
  }
}

// ------------------------------------------------------------------ the reader
/** what the bots hear in a typed line: 0-3 Talk moves, in the order said */
export function readWords(text: string, ctx: WordsContext): Talk[] {
  const out: Talk[] = [];
  const add = (...t: Talk[]) => { for (const k of t) if (!out.some((o) => JSON.stringify(o) === JSON.stringify(k))) out.push(k); };
  const raw = String(text ?? "").slice(0, 200);
  const roles = new Set([...(ctx.roles ?? []), ...VILLAGERS, ...THIEVES]);
  const youSeat = (): number | null => ctx.to ?? ctx.askedMe?.from ?? (ctx.lastSpeaker !== ctx.me ? ctx.lastSpeaker ?? null : null);
  let carry: number[] = []; // "Riya and Dev are thieves": names alone in a clause carry to the next one
  let firstClause = true;
  let lastNamed: number | null = null;  // "he / she / woh" = the player named last
  let report: number | null = null;     // "I checked Asha, she's Teacher": a Kundli / check waiting for its role
  const stoneBefore = (): boolean => { const l = ctx.lastSpeaker != null ? ctx.lastTalk?.(ctx.lastSpeaker) : null; return l?.t === "stone" || l?.t === "ask" && l.what === "stone"; };

  for (const c of clauses(raw)) {
    const w = c.words;
    const has = (s: Set<string>) => w.some((x) => s.has(x));
    const named: number[] = [];
    for (const x of w) { const seat = seatFor(x, ctx); if (seat !== null && !named.includes(seat)) named.push(seat); }
    const others = named.filter((x) => x !== ctx.me);
    const selfNamed = named.includes(ctx.me);
    // an answer to "what's your role?" is about me even without "I": "villager", "Kisaan"
    // — only an answer-like line ("villager", "Kisaan", "chor nahi"), never small talk ("good game everyone")
    const answerish = w.length <= 3 && w.every((x) => ROLE_OF.has(x) || ANSWER_WORDS.has(x) || COPULA.has(x));
    const meWord = has(ME) || selfNamed || (!!ctx.askedMe && firstClause && !others.length && answerish);
    const youWord = has(YOU);
    // "tu chor hai na" = "you're the thief, right?" — a "na" at the end is not a "not"
    const wn = w.length > 1 && (w[w.length - 1] === "na" || w[w.length - 1] === "naa") ? w.slice(0, -1) : w;
    const negAll = wn.some((x) => NEG_HARD.has(x)) ||(w.includes("no") && (has(STONE) || has(THIEF) || has(VILLAGE))) || w.includes("nothing") || (w.includes("kuch") && w.some((x) => NO.has(x)));
    const neg = negAll;
    const roleWords = w.map((x) => ROLE_OF.get(x)).filter((r): r is string => !!r && roles.has(r));
    const role = roleWords.find((r) => r !== "Chor") ?? (roleWords.includes("Chor") ? "Chor" : undefined);
    const stoneWord = has(STONE) || ((has(TUNGA) || has(BHADRA)) && (has(HAVE) || has(GIVE) || has(STEAL) || has(LOST) || c.q))
      || (stoneBefore() && w.some((x) => ["it", "woh", "wo", "vo"].includes(x)) && (has(HAVE) || has(LOST) || has(STEAL))); // "I never had it"
    const which = has(BOTH) ? "both" : has(TUNGA) ? "TUNGA_STONE" : has(BHADRA) ? "BHADRA_STONE" : undefined;
    const question = c.q || (w.length > 0 && ["kya", "what", "who", "kaun", "kon", "do", "does", "are", "is", "kiske", "kiska", "which", "where", "kahan", "kidhar"].includes(w[0]) && !COPULA.has(w[1] ?? ""))
      || w.some((x, i) => ["kya", "kia", "kyaa"].includes(x) && i >= w.length - 2 && i > 0)                                   // "stone hai kya"
      || w.some((x, i) => ["do", "does", "did", "are", "r"].includes(x) && YOU.has(w[i + 1] ?? "")) // "dev do u have stone"
      || w.some((x) => ["kon", "kaun", "batao", "bata", "bataao"].includes(x));                     // "tu kon hai", "role batao"
    // a Stone line needs a verb ("has", "paas", "gave"...), a no, or a question — "😭 my stone" is a feeling
    const stoneSays = question || negAll || has(BOTH) || has(HAVE) || has(GIVE) || has(STEAL) || has(LOST) || has(THIEF) || has(TALASHI);
    const emojiReact = REACT_EMOJI.find(([, re]) => re.test(c.raw))?.[0];

    // the one this clause is about: a named player > "you" > me
    const targets = [...new Set([...carry, ...others])];
    let target: number | null = targets[0] ?? null;
    if (target === null && has(THIRD) && lastNamed !== null) target = lastNamed;
    if (target === null && youWord) target = youSeat();
    if (others.length) lastNamed = others[others.length - 1];
    // "Dev is Kisaan, not Riya": with names on both sides of a "not", the "not" belongs to the names after it
    const negAt = wn.findIndex((x) => NEG_HARD.has(x));
    const posOf = (t: number) => w.findIndex((x) => seatFor(x, ctx) === t);
    const split = negAt >= 0 && targets.some((t) => posOf(t) >= 0 && posOf(t) < negAt) && targets.some((t) => posOf(t) > negAt);
    const negFor = (t: number, base: boolean) => (split ? posOf(t) > negAt : base);

    // a clause of names only: carry them on
    if (others.length && !emojiReact && w.every((x) => seatFor(x, ctx) !== null || ["or", "ya", "aur", "and", "both", "dono", "&"].includes(x))) { carry = others; firstClause = false; continue; }
    carry = [];

    // ---- 1. an answer to a question put to me: "yes" / "haan" / "nahi" / "no stone"
    const pureYes = w.length && w.length <= 3 && w.every((x) => YES.has(x) || ["hai", "h", "i", "do", "have", "mere", "paas", "ji", "sir"].includes(x)) && w.some((x) => YES.has(x));
    const pureNo = w.length && w.length <= 3 && w.every((x) => NO.has(x) || ["hai", "h", "i", "dont", "mere", "paas", "ji"].includes(x)) && w.some((x) => NO.has(x));
    if (ctx.askedMe && firstClause && (pureYes || pureNo) && !others.length) {
      if (ctx.askedMe.what === "stone") add({ t: "stone", target: ctx.me, has: !!pureYes });
      else if (pureNo) add({ t: "accuse", target: ctx.askedMe.from });
      firstClause = false; continue;
    }

    // ---- 2. Kundli / Talashi reports: "Kundli: Riya is Daku", "my talashi - riya has faisla and kundli"
    const seenWho = target ?? report;
    if ((has(KUNDLI) || has(SAW) || (report !== null && (report === target || target === null))) && role && seenWho !== null && seenWho !== ctx.me && !question) {
      add({ t: "saw_role", target: seenWho, role }); report = null; firstClause = false; continue;
    }
    if ((has(KUNDLI) || has(SAW)) && !role && target !== null && target !== ctx.me && !has(HAVE) && !has(TALASHI) && !has(VILLAGE) && !has(THIEF)) { report = target; firstClause = false; continue; }
    const cards = w.map((x) => CARD_OF[x]).filter((x): x is Card => !!x);
    if ((has(TALASHI) || (has(HAVE) && has(SAW))) && target !== null && (cards.length || stoneWord)) {
      const all = [...cards, ...(stoneWord ? [which === "BHADRA_STONE" ? "BHADRA_STONE" : "TUNGA_STONE"] as Card[] : [])].filter((x) => !(x === "TALASHI" && has(TALASHI) && cards.filter((y) => y === "TALASHI").length === 1));
      if (all.length) { add({ t: "saw_cards", target, cards: all.slice(0, 2) }); firstClause = false; continue; }
    }
    if (cards.length && target !== null && has(HAVE) && !question && !stoneWord && !has(KUNDLI)) {
      add({ t: "saw_cards", target, cards: cards.slice(0, 2) }); firstClause = false; continue;
    }

    // ---- 3. Stones
    // "I have nothing" / "mere paas kuch nahi hai"
    if (!stoneWord && meWord && !others.length && has(HAVE) && (w.includes("nothing") || w.includes("kuch")) && negAll && !question) {
      add({ t: "stone", target: ctx.me, has: false }); firstClause = false; continue;
    }
    if (stoneWord && stoneSays) {
      const whichOne = which === "both" ? undefined : which;
      const stoneTalk = (t: number, own: boolean): Talk[] => which === "both"
        ? [{ t: "stone", target: t, has: own, which: "TUNGA_STONE" }, { t: "stone", target: t, has: own, which: "BHADRA_STONE" }]
        : [{ t: "stone", target: t, has: own, ...(whichOne ? { which: whichOne } : {}) }];
      if (question) {
        if (target !== null && target !== ctx.me) add({ t: "ask", target, what: "stone" });
        // "who has the Stone?" asks nobody in particular — people read it, bots don't answer a table question
      } else if (has(STEAL) && target !== null && target !== ctx.me) {
        add({ t: "accuse", target }, ...stoneTalk(target, true));                       // "Riya stole my Stone"
      } else if (has(STEAL) && meWord && target === null) {
        add(...stoneTalk(ctx.me, true));                                                 // "I took it" (Hera Pheri)
      } else if ((has(LOST) && (meWord || target === null)) || (has(GIVE) && target === null && !has(HAVE))) { // "I lost my Stone" / "stone gaya"
        add(...stoneTalk(ctx.me, false));                                                // "I lost my Stone"
      } else if (has(GIVE) && target !== null && target !== ctx.me) {
        // "Dev passed me the Stone": the name before the verb gave it, "me" after it got it
        const gi = w.findIndex((x) => GIVE.has(x)), ni = w.findIndex((x) => seatFor(x, ctx) === target);
        if (ni >= 0 && ni < gi && w.slice(gi + 1).some((x) => ME.has(x))) add(...stoneTalk(ctx.me, !neg));
        else add(...stoneTalk(target, !neg));                                            // "I passed it to Riya" / "Stone Riya ke paas gaya"
      } else if (target !== null && target !== ctx.me) {
        add(...stoneTalk(target, !neg));                                                 // "Riya has a Stone" / "Riya ke paas stone nahi"
      } else {
        add(...stoneTalk(ctx.me, !neg));                                                 // "I have the Tunga Stone" / "stone nahi hai"
      }
      if (has(THIEF) && target !== null && target !== ctx.me && !neg) add({ t: "accuse", target });
      firstClause = false; continue;
    }
    // "I passed it to Riya" / "Riya ko de diya" with no Stone word but "it"
    if (has(GIVE) && target !== null && target !== ctx.me && w.some((x) => ["it", "woh", "wo", "vo", "usko"].includes(x)) && !question) {
      add({ t: "stone", target, has: true }); firstClause = false; continue;
    }

    // "Dev robbed me" (Hera Pheri, no Stone named)
    if (has(STEAL) && target !== null && target !== ctx.me && !question) { add({ t: "accuse", target }); firstClause = false; continue; }

    // ---- 4. questions to a player: "Riya, what's your role?" / "kaun ho tum?"
    // "who" only as "who are you"; "Asha tum villager ho?" asks her side
    if (question && target !== null && target !== ctx.me && (has(ROLEQ) || (has(VILLAGE) && !has(SAYS)) || ((w.some((x) => ["what", "kya"].includes(x)) || (w.includes("who") && youWord)) && (youWord || others.length) && !has(THIEF) && !role))) {
      add({ t: "ask", target, what: "role" }); firstClause = false; continue;
    }

    // ---- 5. roles: "I'm Kisaan", "main Baba hoon", "Riya is Daku", "Riya Kisaan nahi hai"
    if (role) {
      const thiefRole = THIEVES.includes(role);
      // a role on its own is a claim only from "I" or a short answer ("Kisaan", "Teacher here") —
      // "two people can't both be Kisaan" is not a claim
      const selfClaim = (target === null && (meWord || w.length <= 3)) || (meWord && w.some((x) => ["am", "hoon", "hun", "hu", "hoo"].includes(x)));
      const neg = negAll && !has(VOTE); // "don't shoot me, I'm Kisaan": the "don't" is about the shot
      if (has(SAYS) && target !== null && target !== ctx.me && !has(KUNDLI) && !selfClaim) {
        // "Riya claimed Kisaan" — a report of someone's words, not mine about them
      } else if (question && target !== null && target !== ctx.me) {
        add({ t: "ask", target, what: "role" });
      } else if (selfClaim && !(role === "Chor" && has(THIEF) && target === null && !meWord)) {
        if (neg) add({ t: "vouch", target: ctx.me }); // "I'm not Chor"
        else add({ t: "claim", role });
        if (!neg && (has(TRUST) || has(VILLAGE)) && meWord) add({ t: "vouch", target: ctx.me }); // "I'm the Police, trust me"
      } else if (target !== null && !(targets.length > 1 && w.some((x) => ["ek", "one", "koi", "someone", "either", "kaunsa"].includes(x)))) {
        for (const t of (targets.length > 1 ? targets : [target]).filter((x) => x !== ctx.me)) {
          if (thiefRole && role !== "Chor") add(negFor(t, neg) ? { t: "vouch", target: t } : { t: "accuse", target: t, role });
          else if (thiefRole) add(negFor(t, neg) ? { t: "vouch", target: t } : { t: "accuse", target: t });
          else add(negFor(t, neg) ? { t: "accuse", target: t } : { t: "vouch", target: t });
        }
      }
      firstClause = false; continue;
    }

    // ---- 6. votes: "vote Riya", "Riya ko nikalo", "don't vote me", "mujhe mat maaro"
    if (has(SPARE) && target !== null && target !== ctx.me && !question) { add({ t: "vouch", target }); firstClause = false; continue; } // "Om ko chhod do"
    if (has(VOTE) && !question) {
      if (target !== null && target !== ctx.me) add(neg ? { t: "vouch", target } : { t: "accuse", target });
      else if (meWord && neg) add({ t: "vouch", target: ctx.me });
      if (target !== null || (meWord && neg)) { firstClause = false; continue; }
    }

    // ---- 7. thief / liar / clean / trust
    const says = has(SAYS);
    if (has(LIAR) && neg && target !== null && target !== ctx.me) { add({ t: "vouch", target }); firstClause = false; continue; } // "Asha is not lying"
    if (has(LIAR) && neg && meWord && (target === null || target === ctx.me)) { add({ t: "vouch", target: ctx.me }); firstClause = false; continue; } // "I'm not lying"
    if (has(LIAR) && !neg) {
      if (target !== null && target !== ctx.me) add({ t: "accuse", target });
      else if (target === null && !meWord && ctx.lastSpeaker != null && ctx.lastSpeaker !== ctx.me) add(...disagreeWith(ctx.lastSpeaker, ctx));
      else if (target === null && !meWord && !out.length) add({ t: "react", emoji: "doubt" });        // "kya bakwas hai"
      firstClause = false; continue;
    }
    if ((target !== null || meWord) && (has(THIEF) || (has(VILLAGE) && !(says && target !== null)) || has(TRUST))) {
      // "not me" / "main chor nahi" / "I'm innocent" / "trust me"
      const aboutMe = target === null || target === ctx.me;
      const bad = has(THIEF) ? !neg : (has(TRUST) || has(VILLAGE)) ? neg : false;
      // "Dev ya Om, ek chor hai" — one of them, not both: too unsure to pin on either
      if (targets.length > 1 && w.some((x) => ["ek", "one", "koi", "someone", "either", "kaunsa"].includes(x))) { firstClause = false; continue; }
      if (aboutMe && (meWord || target === ctx.me)) add(bad ? { t: "accuse", target: ctx.me } : { t: "vouch", target: ctx.me });
      else if (aboutMe && question && youWord === false && target === null) { /* "who is the thief?" — a table question */ }
      else if (target !== null && targets.length > 1) for (const t of targets.filter((x) => x !== ctx.me)) { const b = split ? (has(THIEF) ? !negFor(t, neg) : negFor(t, neg)) : bad; add(b ? { t: "accuse", target: t } : { t: "vouch", target: t }); }
      else if (target !== null) add(question && has(THIEF) ? { t: "ask", target, what: "role" } : bad ? { t: "accuse", target } : { t: "vouch", target });
      carry = []; firstClause = false; continue;
    }
    if (w.length <= 3 && w.some((x) => x === "not" || x === "nahi") && meWord && !others.length) { add({ t: "vouch", target: ctx.me }); firstClause = false; continue; } // "not me" / "main nahi"

    // ---- 8. agree / disagree: "+1", "agree with Asha", "Asha is right", "Asha sahi bol rahi", "galat", 👍 👎
    const agreeHit = has(AGREE) || THUMBS_UP.test(c.raw);
    const disagreeHit = has(DISAGREE) || THUMBS_DOWN.test(c.raw) || (w.length <= 2 && w.every((x) => NO.has(x)));
    if ((agreeHit || disagreeHit) && !question) {
      const who = target !== null && target !== ctx.me ? target : (ctx.lastSpeaker != null && ctx.lastSpeaker !== ctx.me ? ctx.lastSpeaker : null);
      const flip = (agreeHit && neg && !disagreeHit) || (disagreeHit && !agreeHit);
      // "Riya sach bol rahi hai" with nothing of hers to back: back HER
      const fresh = who !== null && !ctx.lastTalk?.(who) && who === target;
      if (fresh) add(flip ? { t: "accuse", target: who! } : { t: "vouch", target: who! });
      else if (who !== null) add(...(flip ? disagreeWith(who, ctx) : agreeWith(who, ctx)));
      if (who !== null || out.length) { firstClause = false; continue; }
    }

    // ---- 9. reactions: lol 😂 😭 omg 🙄 😤 shh
    const reactWord = REACT_WORDS.find(([, s]) => w.length <= 3 && w.some((x) => s.has(x)))?.[0];
    if (emojiReact ?? reactWord) add({ t: "react", emoji: (emojiReact ?? reactWord)! });
    firstClause = false;
  }
  return out.slice(0, 3);
}

// ------------------------------------------------------------------ from a game in progress
/** the talk in one log event, as `seat` would have heard it (out loud, or whispered to them) */
function talksIn(e: State["events"][number], listener: number): { from: number; talks: Talk[] } | null {
  const d = (e.data ?? {}) as { seat?: number; to?: number; group?: number[]; talk?: Talk; talks?: Talk[] };
  if (typeof d.seat !== "number") return null;
  const heard = e.type === "say" || e.type === "heard" || (e.type === "whisper" && (d.to === listener || d.seat === listener || Boolean(d.group?.includes(listener))));
  if (!heard) return null;
  const talks = d.talks ?? (d.talk ? [d.talk] : []);
  return talks.length ? { from: d.seat, talks } : null;
}

/** what the reader needs from the game so far — only what `me` already saw or heard, never a secret */
export function wordsContext(s: State, me: number, to: number | null = null): WordsContext {
  const recent = s.events.slice(-60);
  let lastSpeaker: number | null = null;
  let askedMe: WordsContext["askedMe"] = null;
  for (const e of recent) {
    const h = talksIn(e, me);
    if (!h) continue;
    if (h.from === me) { if (h.talks.some((k) => k.t === "stone" || k.t === "claim" || k.t === "vouch")) askedMe = null; continue; }
    if (!h.talks.every((k) => k.t === "react")) lastSpeaker = h.from;
    for (const k of h.talks) if (k.t === "ask" && k.target === me) askedMe = { from: h.from, what: k.what };
  }
  return {
    me, to, lastSpeaker, askedMe,
    players: s.players.map((p) => ({ seat: p.seat, name: p.name, alive: p.alive })),
    roles: s.rolesInPlay,
    lastTalk: (seat) => {
      for (let i = recent.length - 1; i >= 0; i--) {
        const h = talksIn(recent[i], me);
        if (h && h.from === seat) { const k = h.talks.find((x) => x.t !== "react" && x.t !== "ask"); if (k) return k; }
      }
      return null;
    },
  };
}
