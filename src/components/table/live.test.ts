import { describe, expect, it } from "vitest";
import { lastMoves, liveWords, whoTheyMightBe } from "./live";
import { notes } from "./knowledge";
import type { TableView } from "@/server/game";

type Ev = TableView["events"][number];
const ev = (n: number, type: string, seat: number, msg = "", data = {}) => ({ n, to: "all", type, msg, data: { seat, ...data } }) as Ev;
const texts = (events: Ev[], max?: number, speakers?: number) => Object.fromEntries(Object.entries(liveWords({ events }, max, speakers)).map(([k, v]) => [k, v.map((x) => x.text)]));

describe("the live argument (owner 2026-12-10)", () => {
  it("words sit on the SPEAKER, roles and Stones alike, never on the player they are about", () => {
    expect(texts([ev(1, "say", 0, "Moon 🤖: Raju 🤖 is Daku!"), ev(2, "say", 0, "Moon 🤖: Raju 🤖 has the Tunga Stone.")])).toEqual({ 0: ["Raju is Daku, has Tunga Stone"] });
  });
  it("one announcement with a role and a Stone is one sentence", () => {
    expect(texts([ev(1, "announce", 2, "I am Baba. I have the Bhadra Stone")])).toEqual({ 2: ["I am Baba, have Bhadra Stone"] });
  });
  it("a newer word on the same thing replaces the older; both sides of an argument stay", () => {
    expect(texts([ev(1, "announce", 0, "Raju is Daku"), ev(2, "announce", 1, "I am Baba"), ev(3, "announce", 0, "Raju is Chor")])).toEqual({ 0: ["Raju is Chor"], 1: ["I am Baba"] });
  });
  it("a full table: only the newest speakers, the newest player each spoke about", () => {
    const e = [ev(1, "announce", 0, "Raju is Daku"), ev(2, "announce", 1, "I am Baba"), ev(3, "announce", 2, "I am Kisaan"), ev(4, "announce", 2, "Raju has no Stone")];
    expect(texts(e, 1, 2)).toEqual({ 1: ["I am Baba"], 2: ["Raju has no Stone"] });
  });
  it("gone when the speaker's next turn begins, not at anyone else's", () => {
    const said = [ev(1, "announce", 0, "Raju is Daku"), ev(2, "announce", 1, "I am Baba")];
    expect(texts([...said, ev(3, "turn", 0)])).toEqual({ 1: ["I am Baba"] });
    expect(texts([...said, ev(3, "turn", 4)])).toEqual({ 0: ["Raju is Daku"], 1: ["I am Baba"] });
  });
  it("an out player's words go at the next turn; whispers never show", () => {
    expect(texts([ev(1, "announce", 0, "Raju is Daku"), ev(2, "out", 0, "Moon is out."), ev(3, "turn", 3), ev(4, "whisper", 1, "I am Baba", { to: 2 })])).toEqual({});
  });
});

describe("the last move under each name (owner 2026-12-10)", () => {
  const names = ["Moon 🤖", "Raju 🤖", "Asha"];
  const t = (events: Ev[]) => Object.fromEntries(Object.entries(lastMoves(events, names, 2)).map(([k, v]) => [k, v.text]));
  it("full words: a card on someone, a card on nobody, a pass", () => {
    expect(t([ev(1, "turn", 0), ev(2, "play", 0, "", { card: "KUNDLI", target: 1 }), ev(3, "pass", 0)])).toEqual({ 0: "Kundli on Raju" });
    expect(t([ev(1, "turn", 1), ev(2, "play", 1, "", { card: "BHUKAMP", dir: 1 })])).toEqual({ 1: "Played Bhukamp" });
    expect(t([ev(1, "turn", 1), ev(2, "play", 1, "", { card: "FAISLA" })])).toEqual({ 1: "Played Faisla" });
    expect(t([ev(1, "turn", 1), ev(2, "teer_kaman", 1, "", { target: 2, hit: true, roles: ["Chor"] })])).toEqual({ 1: "Teer Kaman on you" });
    expect(t([ev(1, "turn", 0), ev(2, "dal_badal", 0, "", { targets: [1, 2] })])).toEqual({ 0: "Played Dal Badal" });
    expect(t([ev(1, "turn", 0), ev(2, "pass", 0, "", { n: 3 })])).toEqual({ 0: "Passed 3 cards" });
  });
});

describe("who they might be, below each player (owner 2026-12-10)", () => {
  const N = ["Moon", "Raju 🤖", "Shyam 🤖", "Pappu", "Munna"]; // you = Moon
  let n = 0;
  const say = (seat: number, talk: object) => ev(++n, "say", seat, "x", { talk });
  const I = (seat: number, role: string) => say(seat, { t: "claim", role });
  const thief = (seat: number, target: number, role?: string) => say(seat, { t: "accuse", target, ...(role ? { role } : {}) });
  const good = (seat: number, target: number) => say(seat, { t: "vouch", target });
  const stone = (seat: number, target: number, has: boolean, which?: string) => say(seat, { t: "stone", target, has, ...(which ? { which } : {}) });
  const kundli = (seat: number, target: number, role: string) => say(seat, { t: "saw_role", target, role });
  const dal = (seat: number, ...targets: number[]) => ev(++n, "dal_badal", seat, "", { targets });
  const w = (...e: Ev[]) => Object.fromEntries(Object.entries(whoTheyMightBe(e, N, 0).below).map(([k, v]) => [k, [v.own, ...v.others]]));

  it("their own claim: role, Stone, both, the village, a changed story", () => {
    expect(w(I(2, "Sarpanch"))).toEqual({ 2: ["I am Sarpanch"] });
    expect(w(I(2, "Sarpanch"), stone(2, 2, false))).toEqual({ 2: ["I am Sarpanch, no Stone"] });
    expect(w(stone(2, 2, true, "TUNGA_STONE"))).toEqual({ 2: ["I have Tunga Stone"] });
    expect(w(stone(2, 2, false))).toEqual({ 2: ["I have no Stone"] });
    expect(w(good(2, 2))).toEqual({ 2: ["I am with the village"] });
    expect(w(good(2, 2), I(2, "Baba"))).toEqual({ 2: ["I am Baba"] });
    expect(w(I(1, "Teacher"), I(1, "Baba"))).toEqual({ 1: ["First Teacher, now Baba"] });
    expect(w(I(1, "Baba"), I(2, "Baba"))).toEqual({ 1: ["I am Baba"], 2: ["I am Baba"] });
  });
  it("what others say sits below the player it is about, with whose word it is", () => {
    expect(w(thief(2, 1))).toEqual({ 1: [null, "Shyam says thief"] });
    expect(w(I(1, "Sarpanch"), thief(2, 1, "Chor"))).toEqual({ 1: ["I am Sarpanch", "Shyam says Chor"] });
    expect(w(thief(0, 1, "Chor"))).toEqual({ 1: [null, "You say Chor"] });
    expect(w(good(4, 1))).toEqual({ 1: [null, "Munna says villager"] });
    expect(w(stone(2, 1, true, "TUNGA_STONE"), stone(3, 1, false))).toEqual({ 1: [null, "Pappu says no Stone", "Shyam says Tunga Stone"] });
    expect(w(thief(2, 0))).toEqual({ 0: [null, "Shyam says thief"] });
  });
  it("the same word from several players is one line; most people first, then newest", () => {
    expect(w(thief(2, 1), thief(4, 1))).toEqual({ 1: [null, "Shyam, Munna say thief"] });
    expect(w(thief(2, 1), thief(0, 1))).toEqual({ 1: [null, "You, Shyam say thief"] });
    expect(w(thief(2, 1), thief(3, 1), thief(4, 1))).toEqual({ 1: [null, "3 say thief"] });
    expect(w(thief(2, 1), thief(4, 1), good(3, 1))).toEqual({ 1: [null, "Shyam, Munna say thief", "Pappu says villager"] });
  });
  it("Kundli and Talashi told out loud name their source", () => {
    expect(w(kundli(2, 1, "Chor"), thief(2, 1))).toEqual({ 1: [null, "Shyam's Kundli: Chor"] });
    expect(w(kundli(0, 1, "Baba"))).toEqual({ 1: [null, "Your Kundli: Baba"] });
    expect(w(say(2, { t: "saw_cards", target: 1, cards: ["TUNGA_STONE", "FAISLA"] }))).toEqual({ 1: [null, "Shyam's Talashi: Tunga Stone"] });
  });
  it("a speaker's new word replaces their old one; thief after Chor doesn't; a retract takes it away", () => {
    expect(w(thief(2, 1), good(2, 1))).toEqual({ 1: [null, "Shyam says villager"] });
    expect(w(thief(2, 1, "Chor"), thief(2, 1))).toEqual({ 1: [null, "Shyam says Chor"] });
    expect(w(thief(2, 1), thief(2, 3))).toEqual({ 1: [null, "Shyam says thief"], 3: [null, "Shyam says thief"] });
    expect(w(thief(2, 1), say(2, { t: "retract", target: 1 }))).toEqual({});
    expect(w(I(2, "Baba"), say(2, { t: "retract", target: 2 }))).toEqual({});
  });
  it("questions, reactions and whispers never show", () => {
    expect(w(say(2, { t: "ask", target: 1, what: "role" }), say(2, { t: "react", emoji: "cry" }), ev(++n, "whisper", 2, "I am Baba", { to: 0, talk: { t: "claim", role: "Baba" } }))).toEqual({});
  });
  it("a person's words: the picked role is kept, typed words count, the rest stays a number", () => {
    const a = ev(++n, "announce", 0, "Raju is Chor", { about: 1, tag: { role: "Chor" } }), h = ev(++n, "heard", 0, "", { talks: [{ t: "accuse", target: 1 }] });
    expect(w(a, h)).toEqual({ 1: [null, "You say Chor"] });
    const c = ev(++n, "announce", 0, "Raju is Kisaan", { about: 1, tag: { role: "Kisaan" } }), i = ev(++n, "heard", 0, "", { talks: [{ t: "vouch", target: 1 }] });
    expect(w(c, i)).toEqual({ 1: [null, "You say Kisaan"] });
    const b = ev(++n, "announce", 3, "main baba hoon", { about: 3 }), g = ev(++n, "heard", 3, "", { talks: [{ t: "claim", role: "Baba" }] });
    expect(w(b, g)).toEqual({ 3: ["I am Baba"] });
    expect(whoTheyMightBe([b, g], N, 0).shown.has(b.n)).toBe(true);
    const x = ev(++n, "announce", 3, "lol ok", { about: 3 });
    expect(whoTheyMightBe([x], N, 0)).toEqual({ below: {}, shown: new Set() });
  });
  it("cards moving changes no words", () => {
    expect(w(stone(1, 1, true, "TUNGA_STONE"), ev(++n, "play", 2, "", { card: "HERA_PHERI", target: 1 }), ev(++n, "bhukamp_done", 2), ev(++n, "pass", 1))).toEqual({ 1: ["I have Tunga Stone"] });
  });
  it("out: the text below them goes, their word about others stays and still counts", () => {
    expect(w(I(1, "Baba"), thief(1, 2), thief(2, 1), ev(++n, "out", 1), thief(1, 3), thief(3, 1))).toEqual({ 2: [null, "Raju says thief"], 3: [null, "Raju says thief"] });
  });
  it("an own claim waits for its bubble to end; words about others don't", () => {
    const a = I(1, "Teacher"), b = I(1, "Baba"), c = thief(1, 2);
    expect(whoTheyMightBe([a, b, c], N, 0, { 1: b.n }).below).toEqual({ 1: { own: "I am Teacher", others: [] }, 2: { own: null, others: ["Raju says thief"] } });
  });
  describe("Dal Badal", () => {
    it("an own role becomes the past, Stone words stay, others don't change", () => {
      expect(w(I(1, "Teacher"), stone(1, 1, false), I(4, "Baba"), dal(3, 1, 2, 0))).toEqual({ 1: ["I was Teacher, no Stone"], 4: ["I am Baba"] });
      expect(w(I(1, "Teacher"), I(1, "Baba"), dal(3, 1))).toEqual({ 1: ["I was Baba"] });
      expect(w(I(3, "Kisaan"), dal(3, 1))).toEqual({ 3: ["I was Kisaan"] });
    });
    it("a new claim is no changed story, even the same role; 'with the village' was the old card", () => {
      expect(w(I(1, "Teacher"), dal(3, 1), I(1, "Kisaan"))).toEqual({ 1: ["I am Kisaan"] });
      expect(w(I(1, "Teacher"), dal(3, 1), I(1, "Teacher"))).toEqual({ 1: ["I am Teacher"] });
      expect(w(good(1, 1), dal(3, 1))).toEqual({});
      expect(w(I(1, "Teacher"), dal(3, 1), good(1, 1))).toEqual({ 1: ["I was Teacher, now with the village"] });
    });
    it("what others said about a shuffled player becomes the past; Stones and unshuffled players stay", () => {
      expect(w(thief(2, 1, "Chor"), dal(3, 1))).toEqual({ 1: [null, "Shyam said Chor"] });
      expect(w(thief(2, 1), thief(4, 1), dal(3, 1))).toEqual({ 1: [null, "Shyam, Munna said thief"] });
      expect(w(good(4, 1), dal(3, 1))).toEqual({ 1: [null, "Munna said villager"] });
      expect(w(kundli(2, 1, "Chor"), dal(3, 1))).toEqual({}); // a Kundli is void
      expect(w(stone(2, 1, true, "TUNGA_STONE"), dal(3, 1))).toEqual({ 1: [null, "Shyam says Tunga Stone"] });
      expect(w(thief(1, 2), dal(3, 1))).toEqual({ 2: [null, "Raju says thief"] });
    });
    it("a new word replaces that speaker's old one, and new lines come first", () => {
      expect(w(thief(2, 1, "Chor"), dal(3, 1), thief(2, 1))).toEqual({ 1: [null, "Shyam says thief"] });
      expect(w(thief(2, 1), thief(4, 1), dal(3, 1), good(0, 1))).toEqual({ 1: [null, "You say villager", "Shyam, Munna said thief"] });
    });
    it("a second one: is becomes was, an older was goes", () => {
      expect(w(I(1, "Teacher"), thief(2, 1), dal(3, 1), dal(3, 1))).toEqual({});
      expect(w(I(1, "Teacher"), dal(3, 1), I(1, "Baba"), dal(3, 1))).toEqual({ 1: ["I was Baba"] });
      expect(w(I(1, "Teacher"), dal(3, 1), dal(3, 2))).toEqual({ 1: ["I was Teacher"] });
    });
  });
});

describe("your own Kundli after a Dal Badal (owner 2026-12-10: null and void, the card's back shows again)", () => {
  const k = (n: number, target: number) => ({ n, to: [0], type: "kundli", msg: "", data: { target, role: "Chor" } }) as unknown as Ev;
  it("is gone for every shuffled player, the one who played it too; kept for the rest; a new Kundli opens the card again", () => {
    const dal = ev(5, "dal_badal", 1, "", { targets: [2, 4] });
    expect(notes([k(1, 1), k(2, 2), k(3, 3)], 0)).toEqual({ 1: { role: "Chor" }, 2: { role: "Chor" }, 3: { role: "Chor" } });
    expect(notes([k(1, 1), k(2, 2), k(3, 3), dal], 0)).toEqual({ 3: { role: "Chor" } });
    expect(notes([k(2, 2), dal, k(6, 2)], 0)).toEqual({ 2: { role: "Chor" } });
  });
});
