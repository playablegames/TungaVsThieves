import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addressKey, awardTable, claimSeat, setPointsClient, tableResult } from "./points";
import { actLimit, limit, setLimitsClient } from "./limits";
import type { GameRow } from "./store";

// by default every seat played its own game (5 moves, no missed timers) and the game took 15 minutes
type Seat = { side: "V" | "T"; uid?: string; bot?: boolean; away?: boolean; moves?: number; missed?: number };
const NOW = 1_800_000_000_000;
function table(seats: Seat[], winner: "V" | "T" = "V", status: GameRow["status"] = "over", mins = 15): GameRow {
  return {
    code: "ABCDE", version: 9, status, hostToken: "h", deadline: null, timers: {} as GameRow["timers"], createdAt: "",
    startedAt: NOW - mins * 60_000,
    lobby: seats.map((s, i) => ({ name: `P${i}`, token: `t${i}`, moves: s.moves ?? 5, missed: s.missed ?? 0,
      ...(s.uid ? { uid: s.uid } : {}), ...(s.bot ? { bot: true } : {}), ...(s.away ? { away: true } : {}) })),
    state: { phase: status === "over" ? { kind: "over", winner, reason: "" } : { kind: "turn" }, players: seats.map((s, seat) => ({ seat, side: s.side })) } as unknown as GameRow["state"],
  };
}
const res = (row: GameRow) => tableResult(row, NOW);

describe("PLAY TO PAY: who earns at a finished table", () => {
  it("4 signed-in players: the winning side earns", () => {
    const r = res(table([{ side: "V", uid: "a" }, { side: "V", uid: "b" }, { side: "T", uid: "c" }, { side: "V", uid: "d" }, { side: "T", bot: true }]));
    expect(r).toMatchObject({ real: 4, winners: ["a", "b", "d"], secs: 900 });
    expect(r?.players).toEqual([{ uid: "a", won: true }, { uid: "b", won: true }, { uid: "c", won: false }, { uid: "d", won: true }]);
  });
  it("bots and guests don't count toward the 4", () => {
    expect(res(table([{ side: "V", uid: "a" }, { side: "V", uid: "b" }, { side: "T", uid: "c" }, { side: "V" }, { side: "T", bot: true, uid: "x" }]))?.real).toBe(3);
  });
  it("a player a stand-in is covering at the end neither counts nor earns", () => {
    expect(res(table([{ side: "V", uid: "a", away: true }, { side: "V", uid: "b" }, { side: "T", uid: "c" }, { side: "V", uid: "d" }])))
      .toMatchObject({ real: 3, winners: ["b", "d"] });
  });
  it("one account in two seats counts once", () => {
    expect(res(table([{ side: "V", uid: "a" }, { side: "V", uid: "a" }, { side: "T", uid: "c" }, { side: "V", uid: "d" }]))?.real).toBe(3);
  });
  it("thieves' win pays the thieves", () => {
    expect(res(table([{ side: "V", uid: "a" }, { side: "T", uid: "b" }, { side: "T", uid: "c" }, { side: "V", uid: "d" }], "T"))?.winners).toEqual(["b", "c"]);
  });
  it("a game still running pays nobody", () => {
    expect(res(table([{ side: "V", uid: "a" }], "V", "playing"))).toBeNull();
  });
  it("anti-fraud: a seat that barely moved (under 3 moves) doesn't count", () => {
    expect(res(table([{ side: "V", uid: "a", moves: 2 }, { side: "V", uid: "b" }, { side: "T", uid: "c" }, { side: "V", uid: "d" }]))?.real).toBe(3);
  });
  it("anti-fraud: a seat that let 2+ timers run out doesn't count", () => {
    expect(res(table([{ side: "V", uid: "a", missed: 1 }, { side: "V", uid: "b", missed: 2 }, { side: "T", uid: "c" }, { side: "V", uid: "d" }]))?.real).toBe(3);
  });
  it("anti-fraud: the game's length goes to the database (which pays only real-length games)", () => {
    expect(res(table([{ side: "V", uid: "a" }], "V", "over", 0.25))?.secs).toBe(15);
    const old = table([{ side: "V", uid: "a" }]); delete old.startedAt;
    expect(res(old)?.secs).toBe(0); // no deal time = not a real game
  });

  it("awardTable records every qualifying table (won or lost) via pp_award_game", async () => {
    const rpc = vi.fn().mockResolvedValue({ data: 2, error: null });
    setPointsClient({ rpc } as unknown as SupabaseClient);
    await awardTable(table([{ side: "V", bot: true }, { side: "T", bot: true }]));
    expect(rpc).not.toHaveBeenCalled(); // nobody signed in = nothing to record
    // (owner 2026-12-03) a table of bots counts: one signed-in player is enough
    await awardTable(table([{ side: "V", uid: "a" }, { side: "V", bot: true }, { side: "T", bot: true }]));
    expect(rpc).toHaveBeenLastCalledWith("pp_award_game", expect.objectContaining({ p_players: [{ uid: "a", won: true }] }));
    const n = await awardTable(table([{ side: "V", uid: "a" }, { side: "V", uid: "b" }, { side: "T", uid: "c" }, { side: "T", uid: "d" }]));
    expect(n).toBe(2);
    expect(rpc).toHaveBeenCalledWith("pp_award_game", expect.objectContaining({ p_game: "tunga", p_code: "ABCDE",
      p_players: [{ uid: "a", won: true }, { uid: "b", won: true }, { uid: "c", won: false }, { uid: "d", won: false }] }));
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
  it("one address however it is typed", () => {
    expect(addressKey("Room 12, B-Wing, Hostel 3", "411007")).toBe(addressKey("room 12 b wing hostel-3", "411007"));
    expect(addressKey("Room 12", "411007")).not.toBe(addressKey("Room 12", "411008"));
  });
});

describe("RATE LIMITS", () => {
  const req = (ip: string) => new Request("http://x/api", { headers: { "x-real-ip": ip } });
  it("asks the database per IP and per account, and refuses with 429 when over", async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ data: true, error: null }).mockResolvedValueOnce({ data: false, error: null });
    setLimitsClient({ rpc } as unknown as SupabaseClient);
    await expect(limit(req("1.2.3.4"), "create", "u1")).rejects.toMatchObject({ status: 429 });
    expect(rpc).toHaveBeenNthCalledWith(1, "rl_hit", { p_key: "create:ip:1.2.3.4", p_window_secs: 3600, p_max: 60 });
    expect(rpc).toHaveBeenNthCalledWith(2, "rl_hit", { p_key: "create:user:u1", p_window_secs: 3600, p_max: 20 });
    setLimitsClient(null);
  });
  it("a database hiccup lets the player through", async () => {
    setLimitsClient({ rpc: vi.fn().mockResolvedValue({ data: null, error: { message: "down" } }) } as unknown as SupabaseClient);
    await expect(limit(req("1.2.3.4"), "join")).resolves.toBeUndefined();
    setLimitsClient(null);
  });
  it("moves: 10 a second per seat, the 11th is refused", () => {
    for (let i = 0; i < 10; i++) actLimit("seat-x");
    expect(() => actLimit("seat-x")).toThrow();
    expect(() => actLimit("seat-y")).not.toThrow();
  });
});
