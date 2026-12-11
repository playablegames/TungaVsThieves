// THE CENTRE PANEL (owner 2026-11-19): whose turn it is, and what just happened — announcements and results only.
// Never the draw deck or the pile.
import type { TableView } from "@/server/game";
import { BOX_TOP, PLAY_BOX, W } from "./layout";
import { Fit } from "./Fit";
import { CARD } from "@/lib/cards";
import type { Card } from "@/rules/game";

type View = TableView;
type Ev = View["events"][number];

/** the events worth announcing in the middle of the table */
export const ANNOUNCE = new Set(["play", "pass", "out", "teer_kaman", "dal_badal", "round", "over", "gift", "ballot", "tie"]);

/** the top line — what just happened: "Shyam passed", "Asha played KUNDLI on Om" (card name in gold caps) */
export function Said({ e, names }: { e: Ev; names: string[] }) {
  const d = (e.data ?? {}) as { seat?: number; target?: number; for?: number | null; card?: Card; hit?: boolean; roles?: string[]; role?: string; targets?: number[] };
  const gold = (x: string) => <span className="font-bold text-[#f7bb1f]">{x}</span>;
  // (owner 2026-12-09 "it didn't show whom was targeted, what role was declared, hit or miss") the whole shot, one look
  if (e.type === "teer_kaman" && typeof d.seat === "number" && typeof d.target === "number") {
    const who = names[d.seat], on = names[d.target];
    return (
      <span className="flex flex-col items-center leading-[22px]">
        <span>{who} {gold("TEER KAMAN")} on {on}</span>
        {/* (owner 2026-12-10) the role(s) named, big; then only HIT or MISS. With 2 named, which one stays with the shooter */}
        <span className="text-[17px] font-bold tracking-[.4px] text-[#ffe7a6]">{(d.roles ?? []).map((x, i) => <span key={x}>{i > 0 && <span className="text-[14px] font-semibold text-white/70"> or </span>}{x.toUpperCase()}</span>)}</span>
        <span className="text-[14.5px] text-white/85"><b style={{ color: d.hit ? "#7ee0a1" : "#ff8a7a" }}>{d.hit ? "HIT" : "MISS"}</b> · {d.hit ? on : who} is out</span>
      </span>
    );
  }
  // (owner 2026-12-09 "Dal Badal was a very silent card") the role shown and who swapped
  if (e.type === "dal_badal" && typeof d.seat === "number") {
    const with_ = (d.targets ?? []).map((x) => names[x]);
    return (
      <span className="flex flex-col items-center leading-[22px]">
        <span>{gold("DAL BADAL")} · {names[d.seat]} is <b className="text-[#ff8a7a]">{(d.role ?? "").toUpperCase()}</b></span>
        <span className="text-[14.5px] text-white/85">roles shuffled with {with_.length > 1 ? `${with_.slice(0, -1).join(", ")} and ${with_.at(-1)}` : with_[0]}</span>
      </span>
    );
  }
  // (owner 2026-12-06: "clean simple updates") one plain sentence; the card name in gold
  if (e.type === "play" && typeof d.seat === "number") {
    const who = names[d.seat], on = typeof d.target === "number" ? names[d.target] : undefined;
    const card = d.card ? CARD[d.card]?.name ?? d.card : e.msg.slice(`${who} plays `.length).replace(/\.$/, "").replace(on ? ` on ${on}` : "", "");
    const side = (d as { dir?: number }).dir === -1 ? "right" : (d as { dir?: number }).dir === 1 ? "left" : null;
    return <>{who} played {gold(card)}{on && <> on {on}</>}{side && <> · every card goes {side}</>}</>;
  }
  if (e.type === "pass") return <>{e.msg.replace(/ passes (\d) cards face down\.?$/, " passed $1")}</>;
  // [3.4] open vote: the latest vote, live — "Moon → Munna"
  if (e.type === "ballot" && typeof d.seat === "number") return <>{names[d.seat]} → {typeof d.for === "number" ? names[d.for] : "no vote"}</>;
  return <>{e.msg.replace(/\.$/, "")}</>;
}

/** big results stay in the box at least HOLD_MS, even when passes and turns follow (owner 2026-12-09) */
export const HOLD_MS = 4500;
const BIG = new Set(["teer_kaman", "dal_badal", "out", "tie"]);
const quiet = (e: Ev) => e.type === "pass" && Boolean((e.data as { auto?: boolean } | undefined)?.auto);
/** when this phone first saw each event */
const SEEN = new Map<number, number>();

/** the event the "what happened" line shows. An "out" right after a Teer Kaman is part of the shot (the shot line
 *  says who is out); a big result holds HOLD_MS while only small moves (passes, votes, rounds) come after it. */
export function headline(events: Ev[], now: number | null, seen: (n: number) => number | undefined = (n) => SEEN.get(n)): Ev | null {
  const list = events.filter((e) => ANNOUNCE.has(e.type) && !quiet(e));
  const folded = list.filter((e, i) => !(e.type === "out" && list.slice(Math.max(0, i - 2), i).some((x) => x.type === "teer_kaman" && x.n >= e.n - 3)));
  const last = folded.at(-1) ?? null;
  if (!last || BIG.has(last.type) || now === null) return last;
  for (let i = folded.length - 1; i >= 0; i--) {
    const e = folded[i];
    if (e.type === "play" || e.type === "gift") return last; // a newer real move: the result has had its time
    if (BIG.has(e.type)) { const at = seen(e.n); return at !== undefined && now - at < HOLD_MS ? e : last; }
  }
  return last;
}

/** the bottom line — who the game waits on now, big; plus a small hint when it helps (owner 2026-11-24 sketch) */
export function next(v: View): { big: string; hint?: string; mine: boolean } {
  const ph = v.phase, nm = (s: number) => (v.players[s]?.name ?? "").toUpperCase();
  const living = v.players.filter((p) => p.alive).length;
  switch (ph.kind) {
    case "turn": return ph.seat === v.you ? { big: "YOUR TURN", mine: true } : { big: `${nm(ph.seat)}'S TURN`, mine: false };
    case "pass": return ph.seat === v.you ? { big: "PASS 3 CARDS", mine: true } : { big: `${nm(ph.seat)} IS PASSING 3`, mine: false };
    case "vote": return { big: ph.final ? "VOTE ONE OUT" : "FAISLA · VOTE NOW", hint: `${Object.keys(ph.ballots).length} of ${living} voted`, mine: false };
    case "bhukamp": return ph.actor === v.you ? { big: `PASS 1 CARD ${ph.dir === -1 ? "RIGHT" : "LEFT"}`, hint: "Which of your cards?", mine: true } // (owner 2026-12-10) step 2 asks
      : { big: `${nm(ph.actor)} PICKS A CARD`, hint: `everyone's ${ph.dir === -1 ? "right" : "left"} card goes ${ph.dir === -1 ? "right" : "left"}`, mine: false };
    case "aim": return ph.shooter === v.you ? { big: "YOU ARE AIMING", mine: true } : { big: `${nm(ph.shooter)} IS AIMING`, mine: false };
    case "gift": return ph.seat === v.you ? { big: "GIVE YOUR VOTE", mine: true } : { big: `${nm(ph.seat)} GIVES A VOTE`, mine: false };
    case "over": return { big: "GAME OVER", mine: false };
  }
}

/** THE END (owner 2026-11-23: "exactly the table, no new special screen"): the centre says who won, the one line,
 *  and where the two Stones ended. (2026-12-08) The Stones and who held them now show ON THE ALTAR (Altar.tsx), each
 *  in its hollow (or gone from it, if stolen) with the holder's role above it; the box keeps the winner and the line. */
function EndCentre({ view }: { view: View }) {
  if (view.phase.kind !== "over") return null;
  const village = view.phase.winner === "V";
  const col = village ? "#f7bb1f" : "#ff8a7a";
  return (
    // (owner 2026-12-08) below the altar's hollows, so the Stones coming home (or being stolen) stay in sight
    <div className="absolute z-[2] w-[204px] rounded-[14px] px-3 pb-2.5 pt-[9px] text-center shadow-[inset_0_0_0_1px_rgba(247,187,31,.55),0_10px_24px_rgba(0,0,0,.55)]"
      style={{ left: W / 2, top: BOX_TOP + 22, transform: "translateX(-50%)", background: "linear-gradient(rgba(12,44,107,.94), rgba(2,18,48,.96))" }} role="status" aria-live="polite">
      {/* (owner 2026-12-08, box art) the winning side's shield sits on the top edge, in place of the gold diamond */}
      <span className="absolute -top-[30px] left-1/2 -translate-x-1/2" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element -- static art */}
        <img src={village ? "/art/badges/tunga.webp" : "/art/badges/thieves.webp"} alt="" draggable={false}
          className="tt-pop block h-[52px] w-auto drop-shadow-[0_4px_8px_rgba(0,0,0,.75)]" />
      </span>
      <span className="absolute -bottom-[5px] left-1/2 size-2.5 -translate-x-1/2 rotate-45 bg-[#f7bb1f]" aria-hidden />
      <p className="mt-[16px] font-[family-name:var(--font-cinzel)] text-[16px] font-bold leading-tight tracking-[1px]" style={{ color: col }}>
        {village ? "THE VILLAGE WINS" : "THE THIEVES WIN"}
      </p>
      <p className="mt-1 text-[12.5px] leading-snug text-white/90">{view.phase.reason}</p>
      {/* the altar shows the Stones' holders as pictures; screen readers hear them here */}
      <span className="sr-only">{(["TUNGA_STONE", "BHADRA_STONE"] as const).map((c) => `${c === "TUNGA_STONE" ? "Tunga" : "Bhadra"} Stone: ${view.players.find((p) => (p.hand ?? []).includes(c))?.role ?? "the village"}.`).join(" ")}</span>
    </div>
  );
}

export interface Words { who: string; text: string; kind: "say" | "whisper" | "seen"; key: number }

/** (owner 2026-12-09) the newest words open in the centre, just above the box */
function WordsLine({ w }: { w: Words }) {
  const style = w.kind === "say" ? { background: "#fff7e0", color: "#2a1404" }
    : w.kind === "whisper" ? { background: "#2d1f4a", color: "#f2ecff", boxShadow: "inset 0 0 0 1.5px #cbb8ff" }
    : { background: "rgba(2,18,48,.92)", color: "#ffe7a6cc", boxShadow: "inset 0 0 0 1px rgba(247,187,31,.45)" };
  // (owner 2026-12-11) INSIDE the box, in the "what just happened" slot: floating above the box it covered the words
  // under the top seats
  return (
    <div className="pointer-events-none flex min-h-0 w-full flex-1 items-center justify-center">
      <p key={w.key} className="tt-pop max-w-full rounded-2xl [overflow-wrap:anywhere] px-3 py-1.5 text-center text-[14px] font-semibold leading-[18px]" style={style}>
        {w.kind === "seen" ? <span className="line-clamp-3 italic">{w.text}</span>
          : <span className="line-clamp-3"><b className={w.kind === "say" ? "text-[#8a4a08]" : "text-[#cbb8ff]"}>{w.who}{w.kind === "whisper" ? " whispers to you" : ""}:</b> {w.text}</span>}
      </p>
    </div>
  );
}

/** (owner 2026-12-10) Bhukamp step 1: the box ASKS what you want from everyone, before the side buttons */
export const ASK_SIDE = { big: "LEFT OR RIGHT?", hint: "What must everyone pass?", mine: true };

export function Centre({ view, onRoles, now = null, words = null, askSide = false }: { view: View; onRoles?: () => void; now?: number | null; words?: Words | null; askSide?: boolean }) {
  if (now !== null) for (const e of view.events) if (BIG.has(e.type) && !SEEN.has(e.n)) SEEN.set(e.n, now);
  if (view.phase.kind === "over") return <EndCentre view={view} />;
  const names = view.players.map((p) => p.name);
  const last = headline(view.events, now);
  const n: ReturnType<typeof next> = askSide ? ASK_SIDE : next(view);
  return (
    <>
    {/* (owner 2026-12-10) over the altar, framed by its ring */}
    <div className="absolute z-[2] flex flex-col rounded-[18px] px-3.5 pb-3 pt-3 text-center shadow-[inset_0_0_0_1px_rgba(247,187,31,.55),0_10px_24px_rgba(0,0,0,.55)]"
      style={{ left: W / 2, top: PLAY_BOX.top, width: PLAY_BOX.w, height: PLAY_BOX.h, transform: "translateX(-50%)", background: "linear-gradient(rgba(12,44,107,.94), rgba(2,18,48,.96))" }} role="status" aria-live="polite"
      onClick={onRoles}>
      <span className="absolute -top-[5px] left-1/2 size-2.5 -translate-x-1/2 rotate-45 bg-[#f7bb1f]" aria-hidden />
      <span className="absolute -bottom-[5px] left-1/2 size-2.5 -translate-x-1/2 rotate-45 bg-[#f7bb1f]" aria-hidden />
      {/* the round lives here (owner 2026-11-23); tap = roles */}
      {/* (owner 2026-12-07) ROLES lives here, in the middle */}
      <p className="flex items-center justify-between font-[family-name:var(--font-cinzel)] text-[12px] font-bold tracking-[1.2px] text-[#f7bb1f]">
        <span className={`whitespace-nowrap ${view.round > view.rounds ? "tracking-[0.2px]" : ""}`}>{view.round > view.rounds ? "MANDATORY VOTE" : `ROUND ${view.round}/${view.rounds}`}</span>
        <span className="rounded-full px-2 py-[1px] text-[10.5px] tracking-[1px] text-[#ffe7a6] shadow-[inset_0_0_0_1px_rgba(247,187,31,.7)]" aria-label="Roles in play">ROLES</span>
      </p>
      {/* what just happened: takes the room that is left and always fits it (Fit.tsx), so the box keeps its size */}
      {words ? <div className="mt-1 flex min-h-0 flex-1"><WordsLine w={words} /></div> : (
      <div key={last?.n ?? -1} className="tt-pop mt-1 flex min-h-0 flex-1 text-[17px] font-semibold leading-[23px] text-white">
        <Fit id={`${last?.n ?? -1}|${n.hint ?? ""}`} className="flex-1">{last ? <Said e={last} names={names} /> : <span className="text-white/60">The game begins</span>}</Fit>
      </div>)}
      <div className="my-1 flex shrink-0 items-center gap-1.5" aria-hidden>
        <span className="h-px flex-1 bg-[#f7bb1f66]" /><span className="size-1.5 rotate-45 bg-[#f7bb1f]" /><span className="h-px flex-1 bg-[#f7bb1f66]" />
      </div>
      {/* who we wait on now: the biggest thing in the box */}
      <div key={n.big} className="tt-pop shrink-0 font-[family-name:var(--font-cinzel)] text-[21px] font-bold leading-[26px] tracking-[1px] text-[#f7bb1f]"
        style={n.mine ? { textShadow: "0 0 10px rgba(247,187,31,.75), 0 0 2px rgba(247,187,31,.9)" } : undefined}>
        <Fit id={n.big} line className="h-[32px]">{n.big}</Fit>
      </div>
      {n.hint && <div className="shrink-0 text-[13px] leading-[17px] text-[#ffe7a6cc]"><Fit id={n.hint} line className="h-[18px]">{n.hint}</Fit></div>}
    </div>
    </>
  );
}
