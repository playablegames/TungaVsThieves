// (owner 2026-12-10, game LKTGJ) a player claims a villager bot's role: quiet / accuse as a thief role / reveal, at any time
import { describe, expect, it } from "vitest";
import { Brain, reconsider, SKILLS, voteEvidence } from "./brain";
import { move, newGame, type State } from "./game";

const names = ["A", "B", "C", "D", "E", "F", "G"];
const say = (s: State, seat: number, role: string) => move(s, seat, { kind: "say", talk: { t: "claim", role } });
/** a villager off turn, and somebody else who claims their role */
function clash(seed: number, talky: number, round = 1) {
  let s = newGame(names, seed);
  const on = (s.phase as { seat: number }).seat;
  const me = s.players.find((p) => p.side === "V" && p.seat !== on)!, liar = s.players.find((p) => p.side === "T" && p.seat !== on)!;
  s.round = round;
  s = say(s, liar.seat, me.role);
  const b = new Brain(me.seat, SKILLS.sharp, talky, s);
  b.read(s, { rng: 1 });
  return { s, b, me, liar };
}
describe("someone claims my role", () => {
  it("all three answers happen, hotter and more talkative = bolder", () => {
    const count = (talky: number, round: number) => { const c = { quiet: 0, accuse: 0, reveal: 0 }; for (let i = 1; i <= 60; i++) { const x = clash(i, talky, round); c[x.b.answerTo(x.s, x.liar.seat)]++; } return c; };
    const calm = count(0.45, 1), hot = count(0.9, 3);
    expect(calm.quiet).toBeGreaterThan(0); expect(calm.reveal).toBe(0);
    expect(hot.reveal).toBeGreaterThan(30); expect(hot.quiet).toBe(0);
    expect(count(0.7, 2).accuse).toBeGreaterThan(0);
  });
  it("quiet says nothing, accuse hides my role, reveal says it and then names them, each once, off turn too", () => {
    const seen = new Set<string>();
    for (let i = 1; i <= 60; i++) for (const [talky, round] of [[0.45, 1], [0.7, 2], [0.9, 3]]) {
      const { s, b, me, liar } = clash(i, talky, round), how = b.answerTo(s, liar.seat), t = b.counter(s);
      seen.add(how);
      if (how === "quiet") { expect(t).toBeNull(); continue; }
      if (how === "accuse") { expect(t).toMatchObject({ t: "accuse", target: liar.seat }); expect(["Chor", "Lootera", "Gunda", "Daku"]).toContain((t as { role: string }).role); }
      else expect(t).toEqual({ t: "claim", role: me.role });
      const s2 = move(s, me.seat, { kind: "say", talk: t! }), t2 = b.counter(s2);
      if (how === "accuse") expect(t2).toBeNull();
      else { expect(t2).toMatchObject({ t: "accuse", target: liar.seat }); expect(b.counter(move(s2, me.seat, { kind: "say", talk: t2! }))).toBeNull(); }
    }
    expect(seen.size).toBe(3);
  });
});
describe("votes", () => {
  const voteState = () => { const s = newGame(names, 3); s.events.push({ n: s.events.length, to: "all", type: "vote", msg: "", data: { final: false } } as State["events"][number]); return s; };
  it("a Stone found by Talashi is told at a vote by a talkative bot, once; not after a Bhukamp", () => {
    const s = voteState(), me = s.players.find((p) => p.side === "V" && !p.hand.includes("TUNGA_STONE"))!, x = s.players.find((p) => p.seat !== me.seat)!;
    s.phase = { kind: "vote", final: false, caller: 0, ballots: {}, after: null, opened: s.events.length } as unknown as State["phase"];
    s.events.push({ n: s.events.length, to: [me.seat], type: "talashi", msg: "", data: { target: x.seat, cards: ["TUNGA_STONE", "FAISLA"] } } as State["events"][number]);
    const b = new Brain(me.seat, SKILLS.sharp, 0.9, s); b.read(s, { rng: 1 });
    const t = voteEvidence(b, s);
    expect(t).toEqual({ t: "stone", target: x.seat, has: true, which: "TUNGA_STONE" });
    expect(b.foundStone(move(s, me.seat, { kind: "say", talk: t! }))).toBeNull();
    s.events.push({ n: s.events.length, to: "all", type: "bhukamp_done", msg: "", data: { dir: 1 } } as State["events"][number]);
    b.read(s, { rng: 1 }); expect(b.foundStone(s)).toBeNull();
  });
  it("a villager never leaves a suspect who is going out for one it suspects no more", () => {
    for (let seed = 1; seed < 80; seed++) {
      const s = newGame(names, seed), me = s.players.find((p) => p.side === "V")!, o = s.players.filter((p) => p.seat !== me.seat).map((p) => p.seat);
      const ballots: Record<number, { for: number }> = { [me.seat]: { for: o[0] }, [o[1]]: { for: o[0] }, [o[2]]: { for: o[0] }, [o[3]]: { for: o[0] }, [o[0]]: { for: o[1] }, [o[4]]: { for: o[1] }, [o[5]]: { for: o[1] } };
      s.phase = { kind: "vote", final: false, caller: o[4], ballots, after: null, opened: s.events.length - 1 } as unknown as State["phase"];
      const b = new Brain(me.seat, SKILLS.casual, 0.6, s); b.read(s, { rng: 1 });
      expect(reconsider(b, s)).toBeNull();
    }
  });
});
