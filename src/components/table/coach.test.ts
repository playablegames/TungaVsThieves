import { describe, expect, it } from "vitest";
import { newGame, view, type Card, type State } from "@/rules/game";
import type { TableView } from "@/server/game";
import { coachTip } from "./coach";

const names = (n: number) => Array.from({ length: n }, (_, i) => `P${i}`);
function table(hand: Card[], side: "V" | "T") {
  const s = newGame(names(6), 3);
  const me = s.phase.kind === "turn" ? s.phase.seat : 0;
  s.players[me].hand = hand;
  const role = side === "T" ? "Chor" : "Kisaan";
  for (const p of s.players) if (p.role === role && p.seat !== me) { p.role = s.players[me].role; p.side = s.players[me].side; }
  s.players[me].role = role; s.players[me].side = side;
  return { s, me };
}
const v = (s: State, me: number) => view(s, me) as TableView;
const ev = (s: State, type: string, msg: string, data: Record<string, unknown>) => s.events.push({ n: s.events.length, to: "all", type, msg, data });

describe("the coach (owner 2026-12-09): only what this phone knows", () => {
  it("on your turn: a pair you can play (rules, any table)", () => {
    const { s, me } = table(["KUNDLI", "KUNDLI", "TALASHI", "FAISLA", "BHUKAMP"], "V");
    expect(coachTip(v(s, me), false)?.text).toBe("You can play Kundli (you hold 2).");
  });
  it("a thief at a bot table: rob the player who claimed a Stone", () => {
    const { s, me } = table(["HERA_PHERI", "HERA_PHERI", "TALASHI", "FAISLA", "BHUKAMP"], "T");
    const x = (me + 2) % 6;
    ev(s, "say", "P: I have the Bhadra Stone.", { seat: x, talk: { t: "stone", target: x, has: true, which: "BHADRA_STONE" } });
    const t = coachTip(v(s, me), true)!;
    expect(t.kind).toBe("plan");
    expect(t.text).toContain("Hera Pheri");
    expect(coachTip(v(s, me), false)?.kind).toBe("rule"); // people at the table: rules only
  });
  it("never uses a secret the phone doesn't have", () => {
    const { s, me } = table(["KUNDLI", "KUNDLI", "TALASHI", "FAISLA", "BHUKAMP"], "V");
    const tip = JSON.stringify(coachTip(v(s, me), true));
    for (const p of s.players) if (p.seat !== me) expect(tip).not.toContain(p.role);
  });
  it("your own Kundli found a thief: say it", () => {
    const { s, me } = table(["TALASHI", "FAISLA", "BHUKAMP", "TEER_KAMAN", "KUNDLI"], "V");
    const x = (me + 1) % 6;
    s.events.push({ n: s.events.length, to: [me], type: "kundli", msg: "", data: { target: x, role: "Daku" } });
    expect(coachTip(v(s, me), true)?.text).toBe(`Announce: P${x} is Daku.`);
  });
});
