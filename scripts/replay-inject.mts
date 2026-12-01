// Replay the final vote with extra talk injected after event `after`. usage: tsx scripts/replay-inject.mts <game.json> <cutN> <after> '<json talk events>'
import { readFileSync } from "node:fs";
import { rebuild } from "../src/server/bots";
import { decide } from "../src/rules/brain";
const g = JSON.parse(readFileSync(process.argv[2], "utf8"))[0];
const cut = Number(process.argv[3]), after = Number(process.argv[4]);
const extra: { seat: number; talk: any }[] = JSON.parse(process.argv[5]);
const s = structuredClone(g.state);
const head = s.events.slice(0, after + 1), tail = s.events.slice(after + 1, cut + 1);
const ins = extra.map((x) => ({ to: "all", type: "say", msg: "", data: { seat: x.seat, talk: x.talk } }));
s.events = [...head, ...ins, ...tail].map((e: any, i: number) => ({ ...e, n: i }));
s.phase = { kind: "vote", final: true, caller: null, ballots: {}, after: null, opened: s.events.length - 1 };
for (const pl of s.players) if (pl.seat === 3) pl.alive = true;
g.lobby.forEach((p: any, seat: number) => {
  if (!p.bot || !s.players[seat].alive || s.players[seat].side === "T") return;
  const b = rebuild({ seat, name: p.name, skill: p.skill }, s, 0, new Map());
  b.read(s, { rng: 1 });
  const votes: Record<string, number> = {};
  for (let i = 0; i < 200; i++) { const m: any = decide(b, s, { rng: 1000 + i * 7919 }); votes[m.for] = (votes[m.for] ?? 0) + 1; }
  console.log(p.name, "p(thief) Chilly", b.p(s)[3].toFixed(2), "Raju", b.p(s)[4].toFixed(2), "votes", JSON.stringify(votes));
});
