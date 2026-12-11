// (owner 2026-12-11, game VXPSY: "I accused Pappu with Lootera and he said I'm thief, why generic") bots name an exact
// role or say nothing about one: never "X is a thief!", never "with the village"
import { describe, expect, it } from "vitest";
import { playGame, SKILLS } from "./brain";
import type { State } from "./game";

describe("bots say exact words", () => {
  it("no bot line is a bare 'thief' or 'with the village', and an accused bot names its role", () => {
    let lines = 0, defended = 0;
    for (const n of [5, 7, 8]) for (let seed = 1; seed <= 12; seed++) {
      let end: State | undefined;
      playGame(n, seed, SKILLS.sharp, undefined, (s) => { end = s; });
      const said = end!.events.filter((e) => e.type === "say" || e.type === "whisper");
      for (const e of said) {
        lines++;
        expect(e.msg, `${n}p seed ${seed}`).not.toMatch(/is a thief|with the village|I am a thief/);
      }
      // an accusation with a role, then the accused's next line names a role ("I am Baba")
      for (const e of said.filter((x) => x.type === "say" && (x.data as { talk: { t: string } }).talk.t === "accuse")) {
        const t = (e.data as { talk: { target: number } }).talk.target;
        const next = said.find((x) => x.n > e.n && x.type === "say" && (x.data as { seat: number }).seat === t);
        if (next && /^.+?: I am /.test(next.msg)) defended++;
      }
    }
    expect(lines).toBeGreaterThan(100);
    expect(defended).toBeGreaterThan(0);
  });
});
