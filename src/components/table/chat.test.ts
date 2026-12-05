import { describe, expect, it } from "vitest";
import type { TableView } from "@/server/game";
import { chatLines, chatPeople, unreadCounts } from "./WhisperPanel";

// you = seat 0; Tinku = 1, Shyam = 2
const ev = (n: number, type: string, msg: string, data: object) => ({ n, to: "all" as const, type, msg, data });
const view = (events: ReturnType<typeof ev>[]) => ({
  you: 0, players: [{ name: "You", alive: true }, { name: "Tinku 🤖", alive: true }, { name: "Shyam 🤖", alive: true }], events,
}) as unknown as TableView;

const game = view([
  ev(1, "whisper", "do you have a Stone?", { seat: 1, to: 0 }),
  ev(2, "say", "Shyam 🤖: I have the Bhadra Stone.", { seat: 2 }),
  ev(3, "whisper", "I am NRI.", { seat: 1, to: 0 }),
  ev(4, "whisper", "secret", { seat: 1, to: 2 }), // not to me: never counted, never shown
  ev(5, "whisper", "no, do you?", { seat: 0, to: 2 }),
]);

describe("chat bubbles (owner 2026-12-05)", () => {
  it("counts whispers per player and table talk in All until opened", () => {
    expect(unreadCounts(game, {}, 0, null)).toEqual({ 1: 2, 0: 1 });
    expect(unreadCounts(game, { 1: 5 }, 0, null)).toEqual({ 0: 1 }); // opened Tinku's chat
    expect(unreadCounts(game, {}, 0, 1)).toEqual({ 0: 1 });          // Tinku's chat is open now
  });
  it("lists chats newest first, plus seats you tapped", () => {
    expect(chatPeople(game)).toEqual([2, 1]);
  });
  it("a chat shows only that pair's whispers; All shows table talk", () => {
    expect(chatLines(game, 1).map((l) => l.text)).toEqual(["do you have a Stone?", "I am NRI."]);
    expect(chatLines(game, 0).map((l) => l.text)).toEqual(["I have the Bhadra Stone."]);
  });
});
