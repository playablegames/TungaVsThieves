// The Teach me lesson plays to its scripted end on the real rules: every step goes through, the village wins,
// and the table shows what the teacher says at each moment.
import { describe, expect, it } from "vitest";
import { move, type State } from "@/rules/game";
import { botMoves, lessonStart, SCRIPT, YOU } from "./lesson";

function play(upTo = SCRIPT.length) {
  let s: State = lessonStart();
  const at: State[] = [];
  for (const st of SCRIPT.slice(0, upTo)) {
    s = botMoves(s, st);
    const w = st.you;
    if (w?.kind === "play") s = move(s, YOU, { kind: "play", card: w.card as "KUNDLI", target: w.target });
    if (w?.kind === "vote") s = move(s, YOU, { kind: "vote", for: w.for, extra: s.extraVote === YOU });
    if (w?.kind === "keep") s = move(s, YOU, { kind: "give", cards: s.players[YOU].hand.filter((c) => !w.cards.includes(c)) });
    at.push(s);
  }
  return at;
}
const step = (text: string) => SCRIPT.findIndex((x) => x.say.includes(text));

describe("Teach me lesson", () => {
  const at = play();
  it("ends in a village win with both Stones in your hand", () => {
    const end = at.at(-1)!;
    expect(end.phase).toMatchObject({ kind: "over", winner: "V" });
    expect([...end.players[YOU].hand].sort()).toEqual(["BHADRA_STONE", "TUNGA_STONE"]);
  });
  it("Tinku really holds the Tunga Stone when Moon looks", () => {
    expect(at[step("Moon plays TALASHI")].events.some((e) => e.type === "talashi" && String(e.msg).includes("Tunga Stone"))).toBe(true);
  });
  it("Dal Badal: Asha becomes Baba, Pappu Lootera, Raju stays Chor", () => {
    const s = at[step("Asha plays DAL BADAL")];
    expect(s.players.map((p) => p.role).slice(1, 5)).toEqual(["Chor", "Sarpanch", "Lootera", "Baba"]);
  });
  it("your Kundli turn holds exactly one pair: Kundli", () => {
    const s = at[step("YOUR TURN: you hold 2 Kundli") - 1];
    const h = s.players[YOU].hand;
    expect(h.filter((c) => c === "KUNDLI")).toHaveLength(2);
    expect(new Set(h).size).toBe(4);
  });
  it("your Faisla turn holds exactly 2 Faisla and no other pair", () => {
    const h = at[step("YOUR TURN: you hold 2 Faisla") - 1].players[YOU].hand;
    expect(h.filter((c) => c === "FAISLA")).toHaveLength(2);
    expect(new Set(h).size).toBe(4);
  });
  it("Moon's Teer Kaman misses and she gives you the extra vote; Tinku's hits Shyam", () => {
    expect(at[step("Moon plays TEER KAMAN")].extraVote).toBe(YOU);
    const s = at[step("Tinku plays TEER KAMAN")];
    expect(s.players[5].alive).toBe(false);
    expect(s.players[YOU].hand).toContain("TUNGA_STONE");
  });
  it("in round 3 you hold both Stones and no pair", () => {
    const h = at[step("you hold BOTH Stones") - 1].players[YOU].hand;
    expect(h).toHaveLength(5);
    expect(new Set(h).size).toBe(5);
  });
});
