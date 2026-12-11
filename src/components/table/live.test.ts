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
    expect(t([ev(1, "turn", 0), ev(2, "pass", 0, "", { n: 3 })])).toEqual({ 0: "Passed 3" });
  });
  it("shows through the next 5 turns, gone when the sixth begins (owner 2026-12-11 'do it next 5 turns')", () => {
    const move = [ev(1, "turn", 0), ev(2, "play", 0, "", { card: "KUNDLI", target: 1 })];
    const turns = (k: number) => Array.from({ length: k }, (_, i) => ev(3 + i, "turn", 1 + (i % 2)));
    expect(t([...move, ...turns(5)])).toEqual({ 0: "Kundli on Raju" });
    expect(t([...move, ...turns(6)])).toEqual({});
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
  const w = (...e: Ev[]) => Object.fromEntries(Object.entries(whoTheyMightBe(e, N, 0).below).map(([k, v]) => [k, [v.own, ...v.others, ...(v.about ?? [])]]));

  // (owner 2026-12-11) below = ONLY their own claim, 1-2 words: "Baba", "Was Baba, now Teacher", "Have Tunga Stone", "Had Bhadra Stone"
  it("their own role, then their own Stone, each a few words", () => {
    expect(w(I(2, "Sarpanch"))).toEqual({ 2: ["Sarpanch"] });
    expect(w(I(2, "Sarpanch"), stone(2, 2, false))).toEqual({ 2: ["Sarpanch", "No Stone"] });
    expect(w(stone(2, 2, true, "TUNGA_STONE"))).toEqual({ 2: ["Have Tunga Stone"] });
    expect(w(I(2, "Baba"), stone(2, 2, true, "BHADRA_STONE"))).toEqual({ 2: ["Baba", "Have Bhadra Stone"] });
    expect(w(good(2, 2))).toEqual({ 2: ["Villager"] });
    expect(w(good(2, 2), I(2, "Baba"))).toEqual({ 2: ["Baba"] });
    expect(w(I(1, "Baba"), I(2, "Baba"))).toEqual({ 1: ["Baba"], 2: ["Baba"] });
  });
  it("a changed story: Was Baba, now Teacher; a Stone given up: Had", () => {
    expect(w(I(1, "Baba"), I(1, "Teacher"))).toEqual({ 1: ["Was Baba, now Teacher"] });
    expect(w(I(1, "Baba"), I(1, "Teacher"), I(1, "Teacher"))).toEqual({ 1: ["Was Baba, now Teacher"] });
    expect(w(stone(1, 1, true, "TUNGA_STONE"), stone(1, 1, false))).toEqual({ 1: ["Had Tunga Stone"] });
    expect(w(stone(1, 1, true, "BHADRA_STONE"), say(1, { t: "retract", target: 1, what: "stone" }))).toEqual({ 1: ["Had Bhadra Stone"] });
    expect(w(stone(1, 1, true, "TUNGA_STONE"), stone(1, 1, false), stone(1, 1, true, "BHADRA_STONE"))).toEqual({ 1: ["Have Bhadra Stone"] });
    expect(w(I(2, "Baba"), say(2, { t: "retract", target: 2 }))).toEqual({});
  });
  it("what others say about you: same words as your own claims, with ×2 (owner 2026-12-11 'same system for everyone')", () => {
    expect(w(thief(2, 1, "Chor"), good(3, 1), stone(4, 1, true, "TUNGA_STONE"), kundli(2, 3, "Baba"))).toEqual({ 1: [null, "Chor", "Have Tunga Stone"], 3: [null, "Baba"] });
    expect(w(I(1, "Sarpanch"), thief(2, 1, "Chor"))).toEqual({ 1: ["Sarpanch", "Chor"] });
    // two say Chor, one says Gunda: the role said most, and how many
    expect(w(thief(2, 1, "Chor"), thief(3, 1, "Gunda"), thief(4, 1, "Chor"))).toEqual({ 1: [null, "Chor ×2"] });
    // a Kundli naming the role they claimed shows too (game BBFN4: Kundli on Circuit said Sarpanch)
    expect(w(kundli(2, 7, "Sarpanch"))).toEqual({ 7: [null, "Sarpanch"] });
    expect(w(kundli(2, 7, "Sarpanch"), I(7, "Sarpanch"))).toEqual({ 7: ["Sarpanch", "Sarpanch"] }); // own (cream) + Kundli (green)
    // so those words count in the number above the speaker
    const a = thief(2, 1, "Chor");
    expect(whoTheyMightBe([a], N, 0).shown.has(a.n)).toBe(false);
  });
  it("questions, reactions and whispers never show", () => {
    expect(w(say(2, { t: "ask", target: 1, what: "role" }), say(2, { t: "react", emoji: "cry" }), ev(++n, "whisper", 2, "I am Baba", { to: 0, talk: { t: "claim", role: "Baba" } }))).toEqual({});
  });
  it("a person's words: typed words count, the rest stays a number", () => {
    const b = ev(++n, "announce", 3, "main baba hoon", { about: 3 }), g = ev(++n, "heard", 3, "", { talks: [{ t: "claim", role: "Baba" }] });
    expect(w(b, g)).toEqual({ 3: ["Baba"] });
    expect(whoTheyMightBe([b, g], N, 0).shown.has(b.n)).toBe(true);
    const x = ev(++n, "announce", 3, "lol ok", { about: 3 });
    expect(whoTheyMightBe([x], N, 0)).toEqual({ below: {}, shown: new Set() });
  });
  it("cards moving change no words; out players lose theirs", () => {
    expect(w(stone(1, 1, true, "TUNGA_STONE"), ev(++n, "play", 2, "", { card: "HERA_PHERI", target: 1 }), ev(++n, "pass", 1), ev(++n, "round", 0, "Round 2 of 3."))).toEqual({ 1: ["Have Tunga Stone"] });
    expect(w(I(1, "Baba"), ev(++n, "out", 1))).toEqual({});
  });
  it("an own claim waits for its bubble to end", () => {
    const a = I(1, "Teacher"), b = I(1, "Baba");
    expect(whoTheyMightBe([a, b], N, 0, { 1: b.n }).below).toEqual({ 1: { own: "Teacher", others: [] } });
  });
  describe("Dal Badal", () => {
    it("Was Baba; a new claim after it: Was Baba, now Teacher", () => {
      expect(w(I(1, "Baba"), stone(1, 1, false), I(4, "Kisaan"), dal(3, 1, 2, 0))).toEqual({ 1: ["Was Baba", "No Stone"], 4: ["Kisaan"] });
      expect(w(I(1, "Baba"), dal(3, 1), I(1, "Teacher"))).toEqual({ 1: ["Was Baba, now Teacher"] });
      expect(w(I(1, "Teacher"), dal(3, 1), I(1, "Teacher"))).toEqual({ 1: ["Teacher"] });
      expect(w(good(1, 1), dal(3, 1))).toEqual({});
      expect(w(I(1, "Teacher"), dal(3, 1), I(1, "Baba"), dal(3, 1))).toEqual({ 1: ["Was Baba"] });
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
