// Replay a real game's FINAL vote: why did each villager bot vote who it voted? usage: tsx scripts/replay-vote.mts <game.json> <cutN>
import { readFileSync } from "node:fs";
import { rebuild } from "../src/server/bots";
import { decide } from "../src/rules/brain";
const g = JSON.parse(readFileSync(process.argv[2], "utf8"))[0];
const cut = Number(process.argv[3]);
const s = structuredClone(g.state);
s.events = s.events.slice(0, cut + 1);
s.phase = { kind: "vote", final: true, caller: null, ballots: {}, after: null, opened: 92 };
for (const pl of s.players) if (pl.seat === 3) pl.alive = true;
g.lobby.forEach((p: any, seat: number) => {
  if (!p.bot || !s.players[seat].alive) return;
  const b = rebuild({ seat, name: p.name, skill: p.skill }, s, 0, new Map());
  const r = { rng: 12345 };
  b.read(s, r);
  const p_ = b.p(s);
  console.log(p.name, s.players[seat].role, "p(thief)=", p_.map((x: number) => x.toFixed(2)).join(" "), "stone=", JSON.stringify(b.stone), "accusedMe", JSON.stringify(b.accusedMe), "pointed", JSON.stringify(b.pointed), "liars", [...b.liars]);
  const votes: Record<string, number> = {};
  for (let i = 0; i < 200; i++) { const m: any = decide(b, s, { rng: 1000 + i * 7919 }); votes[m.for] = (votes[m.for] ?? 0) + 1; }
  console.log("   votes over 200 rolls:", JSON.stringify(votes));
});
