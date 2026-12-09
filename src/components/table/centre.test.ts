import { describe, expect, it } from "vitest";
import { headline, HOLD_MS } from "./Centre";
import type { TableView } from "@/server/game";

type Ev = TableView["events"][number];
const ev = (n: number, type: string, data: Record<string, unknown> = {}): Ev => ({ n, to: "all", type, msg: type, data } as Ev);

describe("the centre line (owner 2026-12-09: Teer Kaman must show who, the role called, hit or miss)", () => {
  const shot = [ev(1, "play", { seat: 0, card: "TEER_KAMAN", target: 2 }), ev(2, "teer_kaman", { seat: 0, target: 2, hit: false, roles: ["Chor"] }), ev(3, "out", { seat: 0 })];
  it("an out right after the shot is part of the shot", () => {
    expect(headline(shot, null)?.type).toBe("teer_kaman");
  });
  it("a result holds through passes for HOLD_MS, then the newest line shows", () => {
    const after = [...shot, ev(4, "turn", { seat: 1 }), ev(5, "pass", { seat: 1 })];
    expect(headline(after, 1000 + HOLD_MS - 1, () => 1000)?.type).toBe("teer_kaman");
    expect(headline(after, 1000 + HOLD_MS + 1, () => 1000)?.type).toBe("pass");
  });
  it("a new card played takes over at once", () => {
    const after = [...shot, ev(4, "play", { seat: 1, card: "KUNDLI", target: 3 })];
    expect(headline(after, 1001, () => 1000)?.type).toBe("play");
  });
  it("a vote-out on its own still shows", () => {
    expect(headline([ev(1, "ballot", { seat: 0, for: 1 }), ev(2, "out", { seat: 1 })], null)?.type).toBe("out");
  });
});
