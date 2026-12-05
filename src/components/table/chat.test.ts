import { describe, expect, it } from "vitest";
import type { TableView } from "@/server/game";
import { chatLines, chatList, groupKey, keyOf, latestLine, unreadCounts } from "./WhisperPanel";

// you = seat 0; Tinku = 1, Shyam = 2, Golu = 3
const ev = (n: number, type: string, msg: string, data: object) => ({ n, to: "all" as const, type, msg, data });
const view = (events: ReturnType<typeof ev>[]) => ({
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

describe("chat (owner 2026-12-05)", () => {
  it("files every line under its chat: a person, a group, everyone", () => {
    expect(game.events.map((e) => keyOf(e, 0))).toEqual(["p:1", "all", "p:1", null, G, null, "p:2", null]);
  });
  it("counts unread per chat, by others only, until opened", () => {
    expect(unreadCounts(game, {}, 0, null)).toEqual({ "p:1": 2, all: 1, [G]: 1 });
    expect(unreadCounts(game, { "p:1": 8 }, 0, G)).toEqual({ all: 1 });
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
    expect(chatLines(game, "all").map((l) => l.text)).toEqual(["I have the Bhadra Stone."]);
  });
});
