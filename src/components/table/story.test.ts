import { describe, expect, it } from "vitest";
import { move, newGame, view, type State } from "@/rules/game";
import { playGame, SKILLS } from "@/rules/brain";
import { story } from "./story";

describe("the end story (owner 2026-12-09: who was who and what happened)", () => {
  it("a full game tells the deal, every round and the result; the end view never carries whispers", () => {
    let end: State | null = null;
    playGame(8, 7, SKILLS.average, undefined, (s) => { end = s; });
    expect(end).not.toBeNull();
    const s = end! as State;
    s.events.push({ n: s.events.length, to: [0, 1], type: "whisper", msg: "secret plan", data: { seat: 0, to: 1 } });
    const v = view(s, 3);
    expect(v.story?.some((e) => e.type === "whisper")).toBe(false);
    expect(v.events.some((e) => e.to !== "all" && !e.to.includes(3))).toBe(false); // the table's own events stay yours only
    const lines = story(v.story!, v.players.map((p) => p.name));
    expect(lines[0].tone).toBe("head");
    expect(lines[0].text).toMatch(/^At the deal/);
    for (const p of v.players) expect(lines[0].text).toContain(p.name);
    expect(lines.at(-1)!.text).toBe(s.phase.kind === "over" ? s.phase.reason : "");
  });
  it("before the end there is no story in the view", () => {
    const s = newGame(["A", "B", "C", "D", "E"], 3);
    expect(view(s, 0).story).toBeUndefined();
    void move;
  });
});
