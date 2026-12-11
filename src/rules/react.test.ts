// (owner 2026-12-11: "when someone played Talashi, the bot should react that he found a Stone or found nothing or found
// Dal Badal. Do this for all the action cards and Dal Badal and Stones"; "each reaction must be a beat")
import { describe, expect, it } from "vitest";
import { playGame, SKILLS } from "./brain";
import { findOf, type Card, type State, type Talk } from "./game";

type Ev = State["events"][number];
const games: { n: number; seed: number; s: State }[] = [];
for (const n of [5, 7, 8]) for (let seed = 1; seed <= 10; seed++) {
  let end: State | undefined;
  playGame(n, seed, SKILLS.sharp, undefined, (s) => { end = s; });
  games.push({ n, seed, s: end! });
}
const data = (e: Ev) => (e.data ?? {}) as { seat?: number; target?: number; card?: string; re?: number; talk?: Talk; cards?: Card[]; from?: number; targets?: number[] };
const reacts = (s: State, re: number) => s.events.filter((e) => e.type === "say" && data(e).re === re);

describe("bots react to every card, each line its own beat", () => {
  it("every bot Talashi gets the searcher's 'found' line, and a villager's matches what it saw", () => {
    let checked = 0;
    for (const { n, seed, s } of games) for (const e of s.events.filter((x) => x.type === "play" && data(x).card === "TALASHI")) {
      const seat = data(e).seat!, saw = s.events.find((x) => x.n > e.n && x.type === "talashi");
      if (!saw) continue;
      const line = reacts(s, e.n).find((x) => data(x).seat === seat);
      expect(line, `${n}p seed ${seed} n${e.n}`).toBeDefined();
      const t = data(line!).talk as Extract<Talk, { t: "found" }>;
      expect(t.t).toBe("found");
      if (s.players[seat].side === "V" && !s.events.some((x) => x.type === "dal_badal" && x.n < e.n)) expect(t.what).toBe(findOf(data(saw).cards!));
      checked++;
    }
    expect(checked).toBeGreaterThan(5);
  });

  it("a Hera Pheri gets the robber's 'got' line; a villager robbed of a Stone says so", () => {
    let robbers = 0, cries = 0;
    for (const { s } of games) for (const e of s.events.filter((x) => x.type === "play" && data(x).card === "HERA_PHERI")) {
      const lines = reacts(s, e.n);
      if (lines.some((x) => data(x).seat === data(e).seat && data(x).talk!.t === "got")) robbers++;
      const robbed = s.events.find((x) => x.n > e.n && x.type === "robbed");
      if (robbed && data(robbed).cards!.some((c) => c.endsWith("_STONE")) && s.players[data(e).target!].side === "V"
        && !s.events.some((x) => x.type === "dal_badal" && x.n < e.n)) {
        expect(lines.some((x) => data(x).seat === data(e).target && data(x).talk!.t === "lost")).toBe(true);
        cries++;
      }
    }
    expect(robbers).toBeGreaterThan(3);
    expect(cries).toBeGreaterThan(0);
  });

  it("the robber speaks before the robbed; at most 4 reaction lines per card; only players the card touched react", () => {
    for (const { s } of games) {
      const byRe = new Map<number, Ev[]>();
      for (const e of s.events) if (e.type === "say" && typeof data(e).re === "number") byRe.set(data(e).re!, [...(byRe.get(data(e).re!) ?? []), e]);
      for (const [re, lines] of byRe) {
        const card = s.events.find((x) => x.n === re)!;
        expect(lines.length).toBeLessThanOrEqual(4);
        if (card.type === "play" && data(card).target !== undefined) {
          const touched = [data(card).seat, data(card).target];
          for (const l of lines) expect(touched).toContain(data(l).seat);
          const first = lines.find((l) => data(l).seat === data(card).seat), second = lines.find((l) => data(l).seat === data(card).target);
          if (first && second) expect(first.n).toBeLessThan(second.n);
        }
      }
    }
  });

  it("reactions are short: at most 4 words in the bubble", () => {
    for (const { s } of games) for (const e of s.events.filter((x) => x.type === "say" && typeof data(x).re === "number")) {
      const words = e.msg.slice(e.msg.indexOf(":") + 1).trim().split(/\s+/);
      expect(words.length, e.msg).toBeLessThanOrEqual(4); // "Bhadra Stone to Raju."
    }
  });
});
