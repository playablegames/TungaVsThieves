import { describe, expect, it } from "vitest";
import { playGame, SKILLS } from "./brain";
import { stoneSpots, view } from "./game";

describe("THE STONES' JOURNEY (owner 2026-12-09): the server-only record of every Stone hop", () => {
  it("each hop starts where the last one ended, and the last one is where the Stone really is", () => {
    for (let g = 0; g < 40; g++) playGame(5 + (g % 8), 900 + g, SKILLS.average, undefined, (s) => {
      const pos: Record<string, unknown> = {};
      for (const e of s.events) if (e.type === "stone_move") {
        const d = e.data as { card: string; from: unknown; to: unknown; how: string };
        if (d.how !== "deal") expect(d.from).toEqual(pos[d.card]);
        pos[d.card] = d.to;
      }
      expect(pos).toEqual(stoneSpots(s));
      // only the end view carries it
      expect(view(s, 0).events.some((e) => e.type === "stone_move")).toBe(false);
      expect(((view(s, 0) as { story?: { type: string }[] }).story ?? []).some((e) => e.type === "stone_move")).toBe(true);
    });
  });
});
