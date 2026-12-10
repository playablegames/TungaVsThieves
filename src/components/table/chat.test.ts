import { describe, expect, it } from "vitest";
import type { TableView } from "@/server/game";
import { chatLines, chatList, groupKey, keyOf, newsOf, seatClaims, SELF, unreadCounts } from "./WhisperPanel";

// you = seat 0; Tinku = 1, Shyam = 2, Golu = 3
const ev = (n: number, type: string, msg: string, data: object) => ({ n, to: "all" as const, type, msg, data });
const view = (events: unknown[]) => ({
  you: 0, players: ["You", "Tinku 🤖", "Shyam 🤖", "Golu"].map((name) => ({ name, alive: true })), events, rolesInPlay: ["Kisaan", "Daku"],
}) as unknown as TableView;

const game = view([
  ev(1, "whisper", "do you have a Stone?", { seat: 1, to: 0 }),
  ev(2, "say", "Shyam 🤖: I have the Bhadra Stone.", { seat: 2, talk: { t: "stone", target: 2, has: true, which: "BHADRA_STONE" } }),
  ev(3, "whisper", "I am NRI.", { seat: 1, to: 0 }),
  ev(4, "whisper", "secret", { seat: 1, to: 2 }),                       // not mine: never shown, never counted
  ev(5, "whisper", "vote Golu", { seat: 1, group: [0, 1, 2] }),         // a group I'm in
  ev(6, "whisper", "thieves only", { seat: 1, group: [1, 2, 3] }),      // a group I'm NOT in
  ev(7, "whisper", "no, do you?", { seat: 0, to: 2 }),
  ev(8, "whisper_seen", "Tinku talks with You and Shyam.", { seat: 1, group: [0, 1, 2] }),
]);
const G = groupKey([2, 0, 1]);

describe("chat = the file on a player (owner 2026-12-07)", () => {
  it("files lines under a chat: a person, a group; out loud goes to the chat with whoever said it", () => {
    expect(game.events.map((e) => keyOf(e, 0))).toEqual(["p:1", "p:2", "p:1", null, G, null, "p:2", null]);
  });
  it("(owner 2026-12-09 no overdose) counts unread only for what is for you: whispers to you / your group, until opened", () => {
    expect(unreadCounts(game, {}, 0, null)).toEqual({ "p:1": 2, [G]: 1 }); // Shyam's Stone line is about himself: no badge
    expect(unreadCounts(game, { "p:1": 8 }, 0, G)).toEqual({});
  });
  it("bubbles: private and group chats, newest first; a chat you opened shows even before a word", () => {
    expect(chatList(game)).toEqual(["p:2", G, "p:1"]);
    expect(chatList(game, ["p:3"])).toEqual(["p:3", "p:2", G, "p:1"]);
  });
  it("(owner 2026-12-10 no clutter) a person's chat: only cards they played or passed, their words, and yours to or about them", () => {
    const g = view([
      ev(0, "round", "Round 1 of 4.", {}),
      ev(1, "pass", "Tinku passes 3 cards face down.", { seat: 1 }),
      ev(2, "pass", "Tinku passes 3 cards face down.", { seat: 1, auto: true }),   // not a choice: not shown
      ev(3, "whisper", "I am Kisaan", { seat: 1, to: 0 }),
      ev(4, "round", "Round 2 of 4.", {}),
      ev(5, "play", "Golu plays Kundli on Tinku.", { seat: 3, card: "KUNDLI", target: 1 }),
      ev(6, "announce", "Tinku is Daku", { seat: 3, about: 1, tag: { role: "Daku" } }),
      ev(7, "announce", "Golu is lying", { seat: 1, about: 1 }),
      ev(8, "play", "Shyam plays Kundli on Golu.", { seat: 2, card: "KUNDLI", target: 3 }),  // not about Tinku
      { n: 9, to: [0], type: "talashi", msg: "x", data: { target: 1, cards: ["TUNGA_STONE"] } },
      ev(10, "whisper_seen", "Tinku whispers to Shyam.", { seat: 1, to: 2 }),
      ev(11, "ballot", "Tinku votes Golu.", { seat: 1, for: 3 }),
      ev(12, "gift", "Tinku gives the vote.", { seat: 1, to: 2 }),
      ev(13, "out", "Tinku is voted out.", { seat: 1 }),
      ev(14, "play", "Tinku plays Talashi on You.", { seat: 1, card: "TALASHI", target: 0 }),
      ev(15, "announce", "Tinku is Chor", { seat: 0, about: 1 }),
      ev(16, "whisper", "why me?", { seat: 0, to: 1 }),
    ]);
    // (owner 2026-12-08 "less text") their own moves without the name, others' with it; "Name: words"
    expect(chatLines(g, "p:1").map((l) => `${l.lead ? `${l.lead} ` : ""}${l.text} R${l.round}`)).toEqual([
      "Tinku passed R1",
      "Tinku whispers: I am Kisaan R1",
      "Tinku says: Golu is lying R2",
      "Tinku gave the extra vote to Shyam R2",
      "Tinku played Talashi on you R2",
      "You say: Tinku is Chor R2",
      "You whisper: why me? R2",
    ]);
    expect(seatClaims(g)).toEqual({ 1: { role: { now: "Daku", was: undefined } } });
  });
  it("(owner 2026-12-10) a Hera Pheri adds no tag: the robbed player marks the thief and updates their own claim", () => {
    const g = view([
      ev(1, "say", "Shyam: I have the Bhadra Stone.", { seat: 2, talk: { t: "stone", target: 2, has: true, which: "BHADRA_STONE" } }),
      ev(2, "announce", "Shyam is Kisaan", { seat: 2, about: 2, tag: { role: "Kisaan" } }),
      ev(3, "play", "Golu plays Hera Pheri on Shyam.", { seat: 3, card: "HERA_PHERI", target: 2 }),
    ]);
    expect(seatClaims(g)).toEqual({ 2: { role: { now: "Kisaan", was: undefined }, stone: { now: "Bhadra", was: undefined } } });
    const h = view([...g.events,
      ev(4, "announce", "Golu has the Bhadra Stone", { seat: 2, about: 3, tag: { stone: "BHADRA" } }),
      ev(5, "announce", "I have no Stone", { seat: 2, about: 2, tag: { stone: "NONE" } }),
    ]);
    expect(seatClaims(h)).toEqual({ 2: { role: { now: "Kisaan", was: undefined }, stone: { now: "No Stone", was: "Bhadra" } }, 3: { stone: { now: "Bhadra", was: undefined } } });
  });
  it("(owner 2026-12-09) role tags and Stone tags both stay; a typed announcement tags too", () => {
    const g = view([
      ev(1, "say", "Shyam: I have the Tunga Stone.", { seat: 2, talk: { t: "stone", target: 2, has: true, which: "TUNGA_STONE" } }),
      ev(2, "say", "Shyam: I am Kisaan.", { seat: 2, talk: { t: "claim", role: "Kisaan" } }),
      ev(3, "say", "Tinku: Shyam is Daku!", { seat: 1, talk: { t: "accuse", target: 2, role: "Daku" } }),
      ev(4, "heard", "", { seat: 3, talks: [{ t: "claim", role: "Teacher" }, { t: "stone", target: 3, has: false }] }),
    ]);
    expect(seatClaims(g)).toEqual({ 2: { role: { now: "Daku", was: "Kisaan" }, stone: { now: "Tunga", was: undefined } }, 3: { role: { now: "Teacher", was: undefined }, stone: { now: "No Stone", was: undefined } } }); // (owner 2026-12-10) newest only, the clash struck
  });
  it("(owner 2026-12-09) a Teer Kaman result stays as a tag on the target; a role and a Stone announced together both tag", () => {
    const g = view([
      ev(1, "teer_kaman", "Golu shoots at Tinku as Chor or Daku: MISS.", { seat: 3, target: 1, hit: false, roles: ["Chor", "Daku"] }),
      ev(2, "teer_kaman", "Tinku shoots at Shyam as Kisaan: HIT.", { seat: 1, target: 2, hit: true, roles: ["Kisaan"] }),
      ev(3, "announce", "I am Baba. I have the Tunga Stone", { seat: 0, about: 0, tag: { role: "Baba", stone: "TUNGA" } }),
    ]);
    expect(seatClaims(g)).toEqual({ 0: { role: { now: "Baba", was: undefined }, stone: { now: "Tunga", was: undefined } }, 2: { role: { now: "Kisaan", sure: true, was: undefined } } }); // 1 role named + hit = confirmed; 2 named = no tag
  });
  it("(owner 2026-12-10) a hit with 2 roles named tags nobody; the shooter's word after it is a claim", () => {
    const hit = ev(1, "teer_kaman", "Golu shoots at Tinku as Chor or Daku: HIT.", { seat: 3, target: 1, hit: true, roles: ["Chor", "Daku"] });
    expect(seatClaims(view([hit]))).toEqual({});
    const g = view([hit, ev(2, "announce", "Tinku is Daku", { seat: 3, about: 1, tag: { role: "Daku" } })]);
    expect(seatClaims(g)).toEqual({ 1: { role: { now: "Daku", was: undefined } } });
  });
  it("(owner 2026-12-10) a hit exposes the lie; a miss strikes the claim it rules out", () => {
    const g = view([
      ev(1, "announce", "I am Kisaan", { seat: 0, about: 0, tag: { role: "Kisaan" } }),
      ev(2, "teer_kaman", "Tinku shoots at Neha as Chor: HIT.", { seat: 1, target: 0, hit: true, roles: ["Chor"] }),
      ev(3, "announce", "I am Baba", { seat: 2, about: 2, tag: { role: "Baba" } }),
      ev(4, "teer_kaman", "Golu shoots at Shyam as Baba: MISS.", { seat: 3, target: 2, hit: false, roles: ["Baba"] }),
    ]);
    expect(seatClaims(g)).toEqual({ 0: { role: { now: "Chor", sure: true, was: "Kisaan" } }, 2: { role: { now: "Not Baba", was: "Baba" } } });
  });
  it("your own file: what you announced", () => {
    const g = view([ev(1, "announce", "I am Kisaan", { seat: 0, about: 0, tag: { role: "Kisaan" } })]);
    expect(chatLines(g, SELF).map((l) => `${l.lead} ${l.text}`)).toEqual(["You say: I am Kisaan"]);
    expect(seatClaims(g)).toEqual({ 0: { role: { now: "Kisaan", was: undefined } } });
  });
  it("Tinku plays Kundli, then claims about Golu: no badge for you (not about you), opening it shows both", () => {
    const g = view([
      ev(1, "play", "Tinku plays Kundli on Golu.", { seat: 1, card: "KUNDLI", target: 3 }),
      ev(2, "announce", "Golu is Daku", { seat: 1, about: 3 }),
    ]);
    expect(unreadCounts(g, {}, 0, null)).toEqual({});
    const me = view([...g.events, ev(3, "announce", "You are Daku", { seat: 1, about: 0, tag: { role: "Daku" } })]);
    expect(unreadCounts(me, {}, 0, null)).toEqual({ "p:1": 1 }); // said about YOU: one badge
    expect(chatLines(g, "p:1").map((l) => `${l.lead ? `${l.lead} ` : ""}${l.text}`)).toEqual(["Tinku played Kundli on Golu", "Tinku says: Golu is Daku"]);
  });
  it("(owner 2026-12-09) updates on a person: a gold dot for any of their moves; a red number for moves that touch YOU", () => {
    const g = view([
      ev(1, "pass", "Tinku passes 3 cards face down.", { seat: 1 }),
      ev(2, "play", "Tinku plays Kundli on Golu.", { seat: 1, card: "KUNDLI", target: 3 }),
      ev(3, "play", "Golu plays Talashi on You.", { seat: 3, card: "TALASHI", target: 0 }),
      ev(4, "ballot", "Shyam votes You.", { seat: 2, for: 0 }),
    ]);
    expect(unreadCounts(g, {}, 0, null)).toEqual({ "p:3": 1, "p:2": 1 });
    expect([...newsOf(g, {}, 0, null)].sort()).toEqual(["p:1", "p:2", "p:3"]);
    expect([...newsOf(g, { "p:1": 4 }, 0, "p:3")]).toEqual(["p:2"]); // opened = read
  });
  it("a line said again is shown once", () => {
    const g = view([ev(1, "whisper", "I am Kisaan", { seat: 1, to: 0 }), ev(2, "whisper", "i am kisaan", { seat: 1, to: 0 })]);
    expect(chatLines(g, "p:1")).toHaveLength(1);
  });
  it("(owner 2026-12-10) a private result is not a chat line: the card shows it when played, a Kundli role stays on the seat", () => {
    const g = view([{ n: 1, to: [0] as never, type: "kundli", msg: "x", data: { target: 2, role: "Daku" } } as never]);
    expect(chatLines(g, "p:2")).toEqual([]);
  });
});

import { cleanText, typingText } from "@/lib/chatText";
describe("chat text (owner 2026-12-05): text only, 200 letters", () => {
  it("drops emoji and symbols, keeps Hinglish and Hindi", () => {
    expect(cleanText("  Tinku 😂😂 is   lying!! 🔥 ")).toBe("Tinku is lying!!");
    expect(cleanText("tera stone kahan hai? मैं किसान")).toBe("tera stone kahan hai? मैं किसान");
    expect(cleanText("😂🔥")).toBe("");
    expect(cleanText("a".repeat(300))).toHaveLength(200);
    expect(typingText("hi 👋 ")).toBe("hi  ");
  });
});
