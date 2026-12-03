// prints docs/CHAT_WORDS.md from src/rules/words.cases.ts (every line there is tested by words.test.ts)
import { writeFileSync } from "node:fs";
import { SECTIONS } from "../src/rules/words.cases";
const T = ["You", "Riya", "Dev", "Asha", "Kiran", "Om"];
const plain = (h: string) => h
  .replace(/^accuse (\w+) (\w+)$/, "$1 is $2").replace(/^accuse (\w+)$/, "$1 is a thief")
  .replace(/^vouch (\w+)$/, "$1 is with the village").replace(/^claim (\w+)$/, "I am $1")
  .replace(/^stone (\w+) has (TUNGA|BHADRA)$/, (_, w, s) => `${w} has the ${s[0] + s.slice(1).toLowerCase()} Stone`)
  .replace(/^stone (\w+) none (TUNGA|BHADRA)$/, (_, w, s) => `${w} does not have the ${s[0] + s.slice(1).toLowerCase()} Stone`)
  .replace(/^stone (\w+) has$/, "$1 has a Stone").replace(/^stone (\w+) none$/, "$1 has no Stone")
  .replace(/^ask (\w+) role$/, "$1, what is your role?").replace(/^ask (\w+) stone$/, "$1, do you have a Stone?")
  .replace(/^saw_role (\w+) (\w+)$/, "My Kundli: $1 is $2").replace(/^saw_cards (\w+) (.+)$/, (_, w, c) => `My Talashi: ${w} holds ${c.split("+").map((x: string) => x.replace("_", " ").toLowerCase()).join(" + ")}`)
  .replace(/^react (\w+)$/, (_, e) => ({ cheer: "😁", cry: "😭", shock: "😱", doubt: "🙄", angry: "😤", shh: "🤫" } as Record<string, string>)[e])
  .replace(/^Me is a thief$/, "I am a thief").replace(/^Me is with/, "I am with").replace(/^Me has/, "I have")
  .replace(/^Me does not have/, "I do not have").replace(/\bMe\b/g, "I");
const ctx = (c: (typeof SECTIONS)[number]["cases"][number]) => c.asked ? `after ${T[c.asked.from]} asked your ${c.asked.what}` : c.last ? `after ${T[c.last.seat]} said something` : c.to != null ? `whispering to ${T[c.to]}` : "";
let n = 0;
const out = [
  "# Tunga online — what bots understand in typed chat",
  "",
  "Printed from `src/rules/words.cases.ts` by `npx tsx scripts/chat-words-doc.mts`. Every line below is a test (`src/rules/words.test.ts`).",
  "People always read the exact words. Bots read the meaning on the right. \"—\" = bots hear nothing (people still read it).",
  "The table in every example: You, Riya, Dev, Asha, Kiran, Om.",
  "",
];
for (const s of SECTIONS) {
  out.push(`## ${s.title}`, "", "| Typed | When | Bots hear |", "|---|---|---|");
  for (const c of s.cases) { n++; out.push(`| ${c.say.replace(/\|/g, "\|")} | ${ctx(c)} | ${c.hear.length ? c.hear.map(plain).join(" · ") : "—"} |`); }
  out.push("");
}
out.splice(5, 0, `${n} lines, English and Hinglish.`, "");
writeFileSync("docs/CHAT_WORDS.md", out.join("\n"));
console.log(n, "lines");
