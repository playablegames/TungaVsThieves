import { describe, expect, it } from "vitest";
import type { TableView } from "@/server/game";
import { chatLines, chatList, groupKey, keyOf, latestLine, unreadCounts } from "./WhisperPanel";

// you = seat 0; Tinku = 1, Shyam = 2, Golu = 3
const ev = (n: number, type: string, msg: string, data: object) => ({ n, to: "all" as const, type, msg, data });
const view = (events: unknown[]) => ({
  you: 0, players: ["You", "Tinku 🤖", "Shyam 🤖", "Golu"].map((name) => ({ name, alive: true })), events,
}) as unknown as TableView;

const game = view([
  ev(1, "whisper", "do you have a Stone?", { seat: 1, to: 0 }),
  ev(2, "say", "Shyam 🤖: I have the Bhadra Stone.", { seat: 2 }),
  ev(3, "whisper", "I am NRI.", { seat: 1, to: 0 }),
  ev(4, "whisper", "secret", { seat: 1, to: 2 }),                       // not mine: never shown, never counted
  ev(5, "whisper", "vote Golu", { seat: 1, group: [0, 1, 2] }),         // a group I'm in
  ev(6, "whisper", "thieves only", { seat: 1, group: [1, 2, 3] }),      // a group I'm NOT in
  ev(7, "whisper", "no, do you?", { seat: 0, to: 2 }),
  ev(8, "whisper_seen", "Tinku talks with You and Shyam.", { seat: 1, group: [0, 1, 2] }),
]);
const G = groupKey([2, 0, 1]);

describe("chat (owner 2026-12-05; 2026-12-06 bubbles only)", () => {
  it("files every line under its chat: a person, a group; a to-all line goes to the chat with whoever said it", () => {
    expect(game.events.map((e) => keyOf(e, 0))).toEqual(["p:1", "p:2", "p:1", null, G, null, "p:2", null]);
  });
  it("counts unread per chat, by others only, until opened", () => {
    expect(unreadCounts(game, {}, 0, null)).toEqual({ "p:1": 2, "p:2": 1, [G]: 1 });
    expect(unreadCounts(game, { "p:1": 8 }, 0, G)).toEqual({ "p:2": 1 });
  });
  it("bubbles: private and group chats, newest first; a chat you opened shows even before a word", () => {
    expect(chatList(game)).toEqual(["p:2", G, "p:1"]);
    expect(chatList(game, ["p:3"])).toEqual(["p:3", "p:2", G, "p:1"]);
  });
  it("the message line shows the newest line you can read", () => {
    expect(latestLine(game)?.text).toBe("no, do you?");
  });
  it("a chat shows only its own lines", () => {
    expect(chatLines(game, "p:1").map((l) => l.text)).toEqual(["do you have a Stone?", "I am NRI."]);
    expect(chatLines(game, G).map((l) => l.text)).toEqual(["vote Golu"]);
    expect(chatLines(game, "p:2").map((l) => [l.text, l.toAll ?? false])).toEqual([["I have the Bhadra Stone.", true], ["no, do you?", false]]);
  });
  it("your own to-all words show in every chat you have; table moments are grey lines in every chat, never unread", () => {
    const g = view([...game.events, ev(9, "say", "You: hello all", { seat: 0 }), ev(10, "play", "Golu plays TALASHI on Tinku.", { seat: 3, target: 1, card: "TALASHI" })]);
    expect(chatLines(g, "p:1").map((l) => l.text)).toEqual(["do you have a Stone?", "I am NRI.", "hello all", "Golu played Talashi on Tinku"]);
    expect(chatLines(g, G).at(-1)).toMatchObject({ table: true, text: "Golu played Talashi on Tinku" });
    expect(unreadCounts(g, {}, 0, null)).toEqual({ "p:1": 2, "p:2": 1, [G]: 1 });
  });
  it("a private result is never a grey line", () => {
    const g = view([{ n: 1, to: [0] as never, type: "play", msg: "x", data: { seat: 0, target: 1, card: "TALASHI" } } as never]);
    expect(chatLines(g, "p:1")).toEqual([]);
  });
});

import { cleanText, typingText } from "@/lib/chatText";
describe("chat text (owner 2026-12-05): text only, 80 letters", () => {
  it("drops emoji and symbols, keeps Hinglish and Hindi", () => {
    expect(cleanText("  Tinku 😂😂 is   lying!! 🔥 ")).toBe("Tinku is lying!!");
    expect(cleanText("tera stone kahan hai? मैं किसान")).toBe("tera stone kahan hai? मैं किसान");
    expect(cleanText("😂🔥")).toBe("");
    expect(cleanText("a".repeat(200))).toHaveLength(80);
    expect(typingText("hi 👋 ")).toBe("hi  ");
  });
});
