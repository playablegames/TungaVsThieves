// Every phrase in words.cases.ts must reach the bots as written there (owner 2026-12-03).
import { describe, expect, it } from "vitest";
import type { Talk } from "./game";
import { readWords, type WordsContext } from "./words";
import { SECTIONS, type Case } from "./words.cases";

export const TABLE = ["You", "Riya", "Dev", "Asha", "Kiran", "Om"];

export function ctxFor(c: Case): WordsContext {
  return {
    me: 0,
    players: TABLE.map((name, seat) => ({ seat, name })),
    to: c.to ?? null,
    askedMe: c.asked ?? null,
    lastSpeaker: c.last?.seat ?? null,
    lastTalk: (seat) => (c.last && c.last.seat === seat ? c.last.talk : null),
  };
}

const who = (x: number) => (x === 0 ? "Me" : TABLE[x]);
export function short(k: Talk): string {
  switch (k.t) {
    case "claim": return `claim ${k.role}`;
    case "accuse": return `accuse ${who(k.target)}${k.role ? ` ${k.role}` : ""}`;
    case "vouch": return `vouch ${who(k.target)}`;
    case "stone": return `stone ${who(k.target)} ${k.has ? "has" : "none"}${k.which ? ` ${k.which.replace("_STONE", "")}` : ""}`;
    case "ask": return `ask ${who(k.target)} ${k.what}`;
    case "saw_role": return `saw_role ${who(k.target)} ${k.role}`;
    case "saw_cards": return `saw_cards ${who(k.target)} ${k.cards.join("+")}`;
    case "retract": return `retract ${who(k.target)}`;
    case "react": return `react ${k.emoji}`;
    case "found": return `found ${who(k.target)} ${k.what}`;
    case "got": return `got ${who(k.target)} ${k.what}`;
    case "lost": return `lost ${who(k.target)} ${k.how}`;
  }
}

describe("typed chat -> what the bots hear", () => {
  for (const sec of SECTIONS) describe(sec.title, () => {
    for (const c of sec.cases) it(`"${c.say}"`, () => {
      expect(readWords(c.say, ctxFor(c)).map(short)).toEqual(c.hear);
    });
  });
});

describe("names", () => {
  const ctx: WordsContext = { me: 0, players: [{ seat: 0, name: "Chiru800" }, { seat: 1, name: "Bot Kiran" }, { seat: 2, name: "Priyanka" }] };
  it("a name with digits, a bot's name, a short form and a typo", () => {
    expect(readWords("kiran chor hai", ctx).map(short)).toEqual(["accuse Riya"]); // seat 1 prints as Riya in this table
    expect(readWords("priya is sus", ctx).map(short)).toEqual(["accuse Dev"]);
    expect(readWords("priyanak is sus", ctx).map(short)).toEqual(["accuse Dev"]);
  });
  it("never reads a game word as a name", () => {
    const c2: WordsContext = { me: 0, players: [{ seat: 0, name: "Me" }, { seat: 1, name: "Sahil" }, { seat: 2, name: "Chorus" }] };
    expect(readWords("sahi hai", c2).map(short)).toEqual([]);
  });
});
