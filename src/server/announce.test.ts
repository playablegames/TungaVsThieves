import { describe, expect, it } from "vitest";
import { newGame } from "@/rules/game";
import { announceTag } from "./game";

describe("announce tags (owner 2026-12-09: the two dropdowns add up)", () => {
  const s = newGame(["A", "B", "C", "D", "E", "F"], 3);
  const role = s.rolesInPlay[0];
  it("a role and a Stone in one announcement tag both", () => {
    expect(announceTag(`I am ${role}. I have the Tunga Stone`, s, 0, 0)).toEqual({ role, stone: "TUNGA" });
    expect(announceTag(`B is ${role}. B has no Stone`, s, 0, 1)).toEqual({ role, stone: "NONE" });
  });
  it("one alone still tags, free text does not", () => {
    expect(announceTag(`I am ${role}`, s, 0, 0)).toEqual({ role });
    expect(announceTag("trust me", s, 0, 0)).toBeNull();
  });
});
