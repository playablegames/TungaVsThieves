// How a bot's suspicion of one seat moved, event by event, in a real game. usage: tsx scripts/replay-trace.mts <game.json> <botSeat> <watchSeat> <lastN>
import { readFileSync } from "node:fs";
import { rebuild } from "../src/server/bots";
const g = JSON.parse(readFileSync(process.argv[2], "utf8"))[0];
const [bot, watch, last] = process.argv.slice(3).map(Number);
let prev = -1;
for (let n = 6; n <= last; n++) {
  const s = structuredClone(g.state);
  s.events = s.events.slice(0, n + 1);
  for (const pl of s.players) pl.alive = !s.events.some((e: any) => e.type === "out" && e.data.seat === pl.seat);
  s.phase = { kind: "turn", seat: 0, step: "start" } as any;
  const p = g.lobby[bot];
  const b = rebuild({ seat: bot, name: p.name, skill: p.skill }, s, 0, new Map());
  b.read(s, { rng: 1 });
  const v = b.p(s)[watch];
  if (Math.abs(v - prev) > 0.02) console.log(String(n).padStart(3), v.toFixed(2), "raju", b.p(s)[4].toFixed(2), " ", s.events[n].msg.slice(0, 70));
  prev = v;
}
