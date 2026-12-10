import { describe, expect, it } from "vitest";
import { lastMoves, liveWords } from "./live";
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
