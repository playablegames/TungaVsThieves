import { describe, expect, it } from "vitest";
import { rectSpots } from "./RectTable";

describe("the chat table (owner 2026-12-07: a rectangle)", () => {
  it("two rows, every seat once, you in the bottom row, clockwise: bottom row leftwards, top row rightwards, back", () => {
    for (const n of [4, 5, 8, 12]) for (const you of [0, 3]) {
      const s = rectSpots(n, you);
      const keys = s.map((x) => `${x.row}:${x.col}`);
      expect(new Set(keys).size).toBe(n);
      expect(s[you].row).toBe(1);
      const top = s.filter((x) => x.row === 0).length;
      expect(top).toBe(n - Math.floor(n / 2));
    }
    // 8 players, you = 0: you at bottom col 1; seat 1 bottom col 0; seats 2-5 top 0..3; seats 6-7 bottom 3, 2
    expect(rectSpots(8, 0).map((x) => `${x.row}${x.col}`)).toEqual(["11", "10", "00", "01", "02", "03", "13", "12"]);
  });
});
