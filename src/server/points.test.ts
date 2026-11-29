import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { awardTable, claimSeat, setPointsClient, tableResult } from "./points";
import type { GameRow } from "./store";

type Seat = { side: "V" | "T"; uid?: string; bot?: boolean; away?: boolean };
function table(seats: Seat[], winner: "V" | "T" = "V", status: GameRow["status"] = "over"): GameRow {
  return {
    code: "ABCDE", version: 9, status, hostToken: "h", deadline: null, timers: {} as GameRow["timers"], createdAt: "",
    lobby: seats.map((s, i) => ({ name: `P${i}`, token: `t${i}`, ...(s.uid ? { uid: s.uid } : {}), ...(s.bot ? { bot: true } : {}), ...(s.away ? { away: true } : {}) })),
    state: { phase: status === "over" ? { kind: "over", winner, reason: "" } : { kind: "turn" }, players: seats.map((s, seat) => ({ seat, side: s.side })) } as unknown as GameRow["state"],
  };
}

describe("PLAY TO PAY: who earns at a finished table", () => {
  it("4 signed-in players: the winning side earns", () => {
    const r = tableResult(table([{ side: "V", uid: "a" }, { side: "V", uid: "b" }, { side: "T", uid: "c" }, { side: "V", uid: "d" }, { side: "T", bot: true }]));
    expect(r).toEqual({ real: 4, winners: ["a", "b", "d"] });
  });
  it("bots and guests don't count toward the 4", () => {
    expect(tableResult(table([{ side: "V", uid: "a" }, { side: "V", uid: "b" }, { side: "T", uid: "c" }, { side: "V" }, { side: "T", bot: true, uid: "x" }]))?.real).toBe(3);
  });
  it("a player a stand-in is covering at the end neither counts nor earns", () => {
    const r = tableResult(table([{ side: "V", uid: "a", away: true }, { side: "V", uid: "b" }, { side: "T", uid: "c" }, { side: "V", uid: "d" }]));
    expect(r).toEqual({ real: 3, winners: ["b", "d"] });
  });
  it("one account in two seats counts once", () => {
    expect(tableResult(table([{ side: "V", uid: "a" }, { side: "V", uid: "a" }, { side: "T", uid: "c" }, { side: "V", uid: "d" }]))?.real).toBe(3);
  });
  it("thieves' win pays the thieves", () => {
    expect(tableResult(table([{ side: "V", uid: "a" }, { side: "T", uid: "b" }, { side: "T", uid: "c" }, { side: "V", uid: "d" }], "T"))?.winners).toEqual(["b", "c"]);
  });
  it("a game still running pays nobody", () => {
    expect(tableResult(table([{ side: "V", uid: "a" }], "V", "playing"))).toBeNull();
  });

  it("awardTable calls pp_award only for a qualifying table", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 2, error: null });
    setPointsClient({ rpc } as unknown as SupabaseClient);
    await awardTable(table([{ side: "V", uid: "a" }, { side: "V", uid: "b" }, { side: "T", uid: "c" }]));
    expect(rpc).not.toHaveBeenCalled();
    const n = await awardTable(table([{ side: "V", uid: "a" }, { side: "V", uid: "b" }, { side: "T", uid: "c" }, { side: "T", uid: "d" }]));
    expect(n).toBe(2);
    expect(rpc).toHaveBeenCalledWith("pp_award", { p_game: "tunga", p_code: "ABCDE", p_real: 4, p_winners: ["a", "b"] });
    setPointsClient(null);
  });

  it("signing in after sitting down ties the account to that seat", () => {
    const row = claimSeat(table([{ side: "V" }, { side: "T", uid: "b" }]), 0, "a");
    expect(row.lobby[0].uid).toBe("a");
  });
  it("a seat never moves to another account, and one account can't take a second seat", () => {
    expect(claimSeat(table([{ side: "V", uid: "a" }]), 0, "z").lobby[0].uid).toBe("a");
    expect(claimSeat(table([{ side: "V" }, { side: "T", uid: "a" }]), 0, "a").lobby[0].uid).toBeUndefined();
    expect(claimSeat(table([{ side: "V", bot: true }]), 0, "a").lobby[0].uid).toBeUndefined();
  });
});
