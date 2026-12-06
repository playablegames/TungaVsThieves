import { describe, expect, it } from "vitest";
import { spotFor } from "./spot";

const ev = (type: string, data: Record<string, unknown>, to: "all" | number[] = "all") => ({ n: 10, to, type, msg: "", data }) as never;

describe("spotlight (owner 2026-12-06: no films, light the players on the table)", () => {
  it("a card played on someone lights both and flies from the player to the target", () => {
    expect(spotFor(ev("play", { seat: 1, target: 4, card: "TALASHI" }), [])).toEqual({ key: 10, seats: [1, 4], card: "TALASHI", from: 1, to: 4 });
  });
  it("a card played on nobody lights only the player", () => {
    expect(spotFor(ev("play", { seat: 2, card: "FAISLA" }), [])?.seats).toEqual([2]);
  });
  it("a private result never lights anything", () => {
    expect(spotFor(ev("play", { seat: 1, target: 4, card: "TALASHI" }, [1]), [])).toBeNull();
    expect(spotFor(ev("talashi", { target: 4 }, [1]), [])).toBeNull();
  });
  it("an out right after a Teer Kaman shot is already lit by the shot", () => {
    const shot = { n: 9, to: "all", type: "teer_kaman", msg: "", data: { seat: 1, target: 3 } } as never;
    expect(spotFor(ev("out", { seat: 3 }), [shot])).toBeNull();
    expect(spotFor(ev("out", { seat: 3 }), [])?.seats).toEqual([3]);
  });
  it("talk never lights anything", () => {
    expect(spotFor(ev("say", { seat: 1 }), [])).toBeNull();
    expect(spotFor(ev("pass", { seat: 1 }), [])).toBeNull();
  });
});
