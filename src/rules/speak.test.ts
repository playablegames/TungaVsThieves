import { describe, expect, it } from "vitest";
import { canSpeak, move, newGame, say, tell } from "./game";

describe("talk on your own turn = a BOT rule (owner 2026-12-09); people talk any time", () => {
  const s = newGame(["A", "B", "C", "D", "E", "F"], 11);
  const on = s.phase.kind === "turn" ? s.phase.seat : -1;
  const off = (on + 1) % 6;
  it("on a turn only that player may talk", () => {
    expect(canSpeak(s, on)).toBe(true);
    expect(canSpeak(s, off)).toBe(false);
    expect(say(s, off, { t: "claim", role: "Kisaan" }).events.at(-1)?.type).toBe("say"); // a person may, off turn
    expect(tell(s, off, on, { t: "claim", role: "Kisaan" }).events.some((e) => e.type === "whisper")).toBe(true);
    expect(say(s, on, { t: "claim", role: "Kisaan" }).events.at(-1)?.type).toBe("say");
  });
  it("in a vote everyone may talk, out players too", () => {
    const hand = s.players[on].hand;
    const x = structuredClone(s);
    x.players[on].hand = ["FAISLA", "FAISLA", ...hand.slice(0, 1)];
    const v = move(x, on, { kind: "play", card: "FAISLA" });
    expect(v.phase.kind).toBe("vote");
    v.players[off].alive = false;
    for (const p of v.players) expect(canSpeak(v, p.seat)).toBe(true);
  });
  it("an out player is quiet outside votes", () => {
    const x = structuredClone(s); x.players[on].alive = false;
    expect(canSpeak(x, on)).toBe(false);
  });
});
