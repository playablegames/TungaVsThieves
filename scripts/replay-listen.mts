// Final vote of a real game: bots vote, then the human speaks — do the bots move? usage: tsx scripts/replay-listen.mts <game.json> '<talks json>'
import { readFileSync } from "node:fs";
import { rebuild } from "../src/server/bots";
import { reconsider } from "../src/rules/brain";
const g = JSON.parse(readFileSync(process.argv[2], "utf8"))[0];
const talks: any[] = JSON.parse(process.argv[3] ?? "[]");
const s = structuredClone(g.state);
s.events = s.events.slice(0, 97); // up to Raju's ballot (bots voted Chilly)
for (const pl of s.players) if (pl.seat === 3) pl.alive = true;
s.phase = { kind: "vote", final: true, caller: null, ballots: { 0: { for: 3, extra: false }, 1: { for: 3, extra: false }, 4: { for: 3, extra: true } }, after: null, opened: 92 };
for (const t of talks) s.events.push({ n: s.events.length, to: "all", type: "say", msg: "", data: { seat: 3, talk: t } });
for (const seat of [0, 1]) {
  const p = g.lobby[seat];
  const b = rebuild({ seat, name: p.name, skill: p.skill }, s, 0, new Map());
  b.read(s, { rng: 1 });
  console.log(p.name, "p Chilly", b.p(s)[3].toFixed(2), "Raju", b.p(s)[4].toFixed(2), "->", JSON.stringify(reconsider(b, s)));
}
