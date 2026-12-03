import { readWords } from "../src/rules/words";
import { SECTIONS } from "../src/rules/words.cases";
const TABLE = ["You", "Riya", "Dev", "Asha", "Kiran", "Om"];
const who = (x: number) => (x === 0 ? "Me" : TABLE[x]);
const short = (k: any) => k.t === "claim" ? `claim ${k.role}` : k.t === "react" ? `react ${k.emoji}` : k.t === "stone" ? `stone ${who(k.target)} ${k.has ? "has" : "none"}${k.which ? " " + k.which.replace("_STONE", "") : ""}` : k.t === "ask" ? `ask ${who(k.target)} ${k.what}` : k.t === "saw_role" ? `saw_role ${who(k.target)} ${k.role}` : k.t === "saw_cards" ? `saw_cards ${who(k.target)} ${k.cards.join("+")}` : `${k.t} ${who(k.target)}${k.role ? " " + k.role : ""}`;
let bad = 0, all = 0;
for (const s of SECTIONS) for (const c of s.cases) {
  all++;
  const got = readWords(c.say, { me: 0, players: TABLE.map((name, seat) => ({ seat, name })), to: c.to ?? null, askedMe: c.asked ?? null, lastSpeaker: c.last?.seat ?? null, lastTalk: (x) => (c.last && c.last.seat === x ? c.last.talk : null) }).map(short);
  if (JSON.stringify(got) !== JSON.stringify(c.hear)) { bad++; if (!process.argv.includes("-q")) console.log(JSON.stringify(c.say), "want", c.hear, "got", got); }
}
console.log(`${all - bad}/${all} understood as listed`);
