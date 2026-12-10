// AFTER A DAL BADAL (owner 2026-12-10): bots forget talk about the old role cards, say their new roles when the village is
// losing, name a clash, and never mix their old card with the new one.
import { describe, expect, it } from "vitest";
import { Brain, SKILLS } from "./brain";
import { isThiefRole } from "@/components/table/knowledge";
import { move, newGame, say, type State } from "./game";

/** a fresh game where the thief on turn plays Dal Badal on the next 3 players; `ok` picks the shuffle we want */
function shuffled(ok: (before: State, after: State, four: number[]) => boolean, talk: (s: State, four: number[]) => State = (s) => s) {
  for (let seed = 1; seed < 4000; seed++) {
    let s = newGame(["Moon", "Raju", "Neha", "Kabir", "Asha", "Dev", "Zoya"], seed);
    if (s.phase.kind !== "turn" || s.players[s.phase.seat].side !== "T") continue;
    const a = s.phase.seat, four = [0, 1, 2, 3].map((k) => (a + k) % 7);
    s = structuredClone(s);
    if (!s.players[a].hand.includes("DAL_BADAL")) { for (const p of s.players) p.hand = p.hand.map((c) => (c === "DAL_BADAL" ? "FAISLA" : c)); s.players[a].hand[0] = "DAL_BADAL"; }
    s = talk(s, four);
    let after: State;
    try { after = move(s, a, { kind: "dal_badal", targets: four.slice(1) }); } catch { continue; }
    if (after.phase.kind !== "over" && ok(s, after, four)) return { before: s, after, four };
  }
  throw new Error("no such shuffle");
}
const brain = (s: State, seat: number) => { const b = new Brain(seat, { ...SKILLS.sharp, lies: 1 }, 0.7, s); b.read(s, { rng: 5 }); return b; };
const last = (s: State): State => ({ ...structuredClone(s), round: s.rounds });

describe("bots after a Dal Badal", () => {
  it("a bot whose side changed still reasons: it knows its own new side, and the rest is not a blank", () => {
    const { after, four } = shuffled((b, s, f) => f.slice(1).some((x) => b.players[x].side !== s.players[x].side));
    for (const x of four) {
      const p = brain(after, x).p(after);
      expect(p[x]).toBeCloseTo(after.players[x].side === "T" ? 1 : 0, 5);
    }
  });
  it("old claims and accusations about the shuffled players are forgotten; the others' stay", () => {
    const { after, four } = shuffled(() => true, (s, f) => {
      const out = [4, 5].map((k) => (f[0] + k) % 7);
      s = say(s, f[1], { t: "claim", role: "Baba" }); s = say(s, out[0], { t: "claim", role: "Kisaan" });
      return say(s, out[0], { t: "accuse", target: f[2] });
    });
    const watcher = brain(after, (four[0] + 6) % 7);
    expect(watcher.claims[four[1]]).toBeUndefined();
    expect(watcher.pointed[four[2]] ?? 0).toBe(0);
    expect(watcher.claims[(four[0] + 4) % 7]).toBe("Kisaan");
  });
  it("the village is losing (last round): a shuffled villager says its new role, the true one, once", () => {
    const { after, four } = shuffled((b, s, f) => s.players[f[1]].side === "V" && b.players[f[1]].side === "V");
    let s = last(after);
    let lines = 0;
    for (const x of four.filter((y) => s.players[y].side === "V" )) {
      const b = brain(s, x);
      if (b.db!.was === "T") continue;
      const t = b.afterShuffle(s);
      if (!t) continue;
      lines++;
      expect(t).toEqual({ t: "claim", role: s.players[x].role });
      s = say(s, x, t);
      expect(brain(s, x).afterShuffle(s)).toBeNull();
    }
    expect(lines).toBeGreaterThan(0);
  });
  it("someone claims my new role: the same three answers as ever (quiet, accuse, reveal), by how bold I am", () => {
    const { after, four } = shuffled((b, s, f) => s.players[f[1]].side === "V" && b.players[f[1]].side === "V");
    const me = four[1], liar = four[0], role = after.players[me].role;
    expect(brain(after, me).counter(after)).toBeNull(); // nobody claims it: nothing to answer
    const s = say(after, liar, { t: "claim", role });
    const as = (how: "quiet" | "accuse" | "reveal", x: State) => { const b = brain(x, me); b.answerTo = () => how; return b.counter(x); };
    expect(as("quiet", s)).toBeNull();
    expect(as("accuse", s)).toMatchObject({ t: "accuse", target: liar });
    expect(as("reveal", s)).toEqual({ t: "claim", role });
    expect(as("reveal", say(s, me, { t: "claim", role }))).toMatchObject({ t: "accuse", target: liar });
  });
  it("what I said before the shuffle doesn't count as said: the cards were others then", () => {
    const { after, four } = shuffled((b, s, f) => s.players[f[1]].side === "V" && b.players[f[1]].side === "V", (s, f) => say(s, f[1], { t: "accuse", target: f[0] }));
    const me = four[1], liar = four[0], s = say(after, liar, { t: "claim", role: after.players[me].role });
    const b = brain(s, me); b.answerTo = () => "accuse";
    expect(b.counter(s)).toMatchObject({ t: "accuse", target: liar });
  });
  it("a shuffled thief never names its thief role", () => {
    const { after, four } = shuffled((_, s, f) => f.slice(1).some((x) => s.players[x].side === "T"));
    const t = four.slice(1).find((x) => after.players[x].side === "T")!;
    const s = say(after, (four[0] + 5) % 7, { t: "ask", target: t, what: "role" });
    const line = brain(s, t).afterShuffle(s);
    expect(line?.t).toBe("claim");
    expect(isThiefRole((line as { role: string }).role)).toBe(false);
  });
});
