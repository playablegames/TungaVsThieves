// (2026-12-05) game HBNPU check: at a point in a saved game, what does one bot want to say after scheme()?
// usage: tsx scripts/replay-urgent.mts <game.json> <botSeat> <lastEvent>
import { readFileSync } from "node:fs";
import { rebuild } from "../src/server/bots";
const g = JSON.parse(readFileSync(process.argv[2], "utf8")).game;
const [bot, last] = process.argv.slice(3).map(Number);
const s = structuredClone(g.state);
s.events = s.events.slice(0, last + 1);
for (const pl of s.players) pl.alive = !s.events.some((e: any) => e.type === "out" && e.data.seat === pl.seat);
s.phase = { kind: "vote", ballots: {}, final: true } as any;
const p = g.lobby[bot];
const b = rebuild({ seat: bot, name: p.name, skill: p.skill }, s, 0, new Map());
b.read(s, { rng: 1 });
b.out.splice(0);
b.scheme(s, { rng: 1 });
console.log(p.name, "round", s.round, "of", s.rounds, "wants to say:", JSON.stringify(b.out));
