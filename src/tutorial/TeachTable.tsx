"use client";
// TEACH ME (owner 2026-12-12): the real table, played on this phone only, with a teacher box over the middle. The one
// thing to tap glows gold; every other tap is locked. Bot passes move on by themselves after ~2 s, card plays wait for
// Next. Skip in the corner. Nothing is sent anywhere.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Table, useScale } from "@/components/table/Table";
import { chatFrame, H, HAND_TOP, PLAY_BOX, W } from "@/components/table/layout";
import { move, view, type Move, type State } from "@/rules/game";
import type { TableView } from "@/server/game";
import "./teach.css";
import { botMoves, lessonStart, NAMES, SCRIPT, YOU, type Want } from "./lesson";

const AUTO_MS = 2200;

/** what lights up for your move, in the order you meet it on the screen (button words or aria-labels) */
function glowFor(w: Want | undefined): { text: string[]; label: string[]; prefix: string[] } {
  const none = { text: [], label: [], prefix: [] };
  if (!w) return none;
  switch (w.kind) {
    case "play":
      return w.card === "KUNDLI"
        ? { text: ["Play Kundli", NAMES[w.target!], `Play Kundli on ${NAMES[w.target!]}`], label: ["KUNDLI"], prefix: [] }
        : { text: ["Play Faisla"], label: ["FAISLA"], prefix: [] };
    case "announce": return { text: ["Role", "Chor", "Announce"], label: [], prefix: [`${NAMES[w.about]}: whisper`] };
    case "vote": return { text: [w.extra ? "Use my extra vote (counts 2)" : ""], label: [], prefix: [`${NAMES[w.for]},`] };
    case "keep": return { text: ["Pass 3 cards", `Pass 3 to ${NAMES[3]}`], label: ["TALASHI", "FAISLA", "BHUKAMP"], prefix: [] };
    default: return none;
  }
}

/** replay the lesson up to step k (bots and your moves), so a step can open on its own (?step=) */
function replay(k: number): State {
  let s = lessonStart();
  for (let i = 0; i < k; i++) {
    const st = SCRIPT[i];
    s = botMoves(s, st);
    const w = st.you;
    if (!w) continue;
    if (w.kind === "play") s = move(s, YOU, { kind: "play", card: w.card as "KUNDLI", target: w.target });
    else if (w.kind === "vote") s = move(s, YOU, { kind: "vote", for: w.for, extra: s.extraVote === YOU });
    else if (w.kind === "keep") s = move(s, YOU, { kind: "give", cards: s.players[YOU].hand.filter((c) => !w.cards.includes(c)) });
    else if (w.kind === "announce") s = announce(s, w.about);
  }
  return s;
}
function announce(s: State, about: number): State {
  const t = structuredClone(s);
  t.events.push({ n: t.events.length, to: "all", type: "announce", msg: `${NAMES[about]} is Chor`, data: { seat: YOU, about, tag: { role: "Chor" } } });
  return t;
}

export function TeachTable({ startAt = 0, onDone }: { startAt?: number; onDone: (finished: boolean) => void }) {
  const [i, setI] = useState(startAt);
  const [s, setS] = useState<State>(() => botMoves(replay(startAt), SCRIPT[startAt]));
  const st = SCRIPT[i];
  const want = st.you;
  const go = useCallback(() => {
    const k = i + 1;
    if (k >= SCRIPT.length) { onDone(true); return; }
    setI(k);
    setS((x) => botMoves(x, SCRIPT[k]));
  }, [i, onDone]);
  // bot passes move on by themselves
  useEffect(() => {
    if (!st.auto) return;
    const id = setTimeout(go, AUTO_MS);
    return () => clearTimeout(id);
  }, [st, go]);

  // YOUR MOVE: only the one the teacher asked for goes through
  const onMove = (m: Move) => {
    if (!want) return;
    if (want.kind === "play" && m.kind === "play" && m.card === want.card && (want.target === undefined || m.target === want.target)) {
      setS((x) => move(x, YOU, m)); go(); return;
    }
    if (want.kind === "vote" && m.kind === "vote" && m.for === want.for) {
      setS((x) => move(x, YOU, m));
      if (!want.extra || m.extra) setTimeout(go, 900);
      return;
    }
    if (want.kind === "keep" && m.kind === "give" && m.cards.every((c) => !want.cards.includes(c))) { setS((x) => move(x, YOU, m)); go(); }
  };
  const onAnnounce = async (about: number, text: string) => {
    if (want?.kind !== "announce" || about !== want.about || !/chor/i.test(text)) return false;
    setS((x) => announce(x, about)); setTimeout(go, 600);
    return true;
  };

  // THE GLOW + THE LOCK: light the next thing to tap; a tap anywhere else does nothing
  const root = useRef<HTMLDivElement>(null);
  const glow = useMemo(() => glowFor(want), [want]);
  // a private result card (Kundli, Bhukamp, Faisla) is up in the middle: the teacher moves down so "Got it" stays tappable
  const [secret, setSecret] = useState(false);
  useEffect(() => {
    const el = root.current; if (!el) return;
    const mark = () => {
      setSecret(Boolean(el.querySelector(".z-20[role=dialog]")));
      el.querySelectorAll(".tt-teach-glow").forEach((x) => x.classList.remove("tt-teach-glow"));
      if (!want) return;
      for (const b of el.querySelectorAll<HTMLElement>("button, [role=button]")) {
        if (b.closest("[data-teach]")) continue;
        const text = (b.textContent ?? "").trim(), label = b.getAttribute("aria-label") ?? "";
        if (glow.text.includes(text) || glow.label.includes(label) || glow.prefix.some((p) => p && label.startsWith(p))) b.classList.add("tt-teach-glow");
      }
    };
    mark();
    const id = setInterval(mark, 200);
    const lock = (e: Event) => {
      const t = e.target as HTMLElement;
      if (t.closest("[data-teach]") || t.closest(".tt-teach-glow") || t.closest(".z-20[role=dialog]")) return;
      if (want?.kind === "announce" && t.closest("textarea")) return;
      e.stopPropagation(); e.preventDefault();
    };
    el.addEventListener("click", lock, true);
    return () => { clearInterval(id); el.removeEventListener("click", lock, true); };
  }, [want, glow]);

  const v = view(s, YOU) as TableView;
  const [deadline] = useState<number | null>(null);
  const now = useCallback(() => Date.now(), []);
  const bottom = want?.kind === "announce" || st.low === true || secret;
  return (
    <div ref={root} className="tt-teach">
      <Table view={v} deadline={deadline} now={now} intro={false} bots={[]} coachAllowed={false} onMove={onMove} onAnnounce={onAnnounce}
        onWhisper={async () => false} onChat={async () => false} onTell={async () => false} />
      <TeachBox step={i} part={st.part ?? ""} say={st.say} next={!want && !st.auto} last={i === SCRIPT.length - 1} bottom={bottom} wait={Boolean(st.auto)}
        onNext={go} onSkip={() => onDone(false)} />
    </div>
  );
}

/** the teacher: one short line at a time, over the middle of the table (at the bottom while the chat is open) */
function TeachBox({ step, part, say, next, last, bottom, wait, onNext, onSkip }: {
  step: number; part: string; say: string; next: boolean; last: boolean; bottom: boolean; wait: boolean; onNext: () => void; onSkip: () => void;
}) {
  const scale = useScale();
  const f = chatFrame(NAMES.length);
  // over the middle it covers the centre box (whose turn) — the teacher speaks instead
  const box = bottom ? { left: 10, width: W - 20, top: HAND_TOP + 8 } : { left: f.left - 14, width: f.width + 28, top: PLAY_BOX.top - 24, minHeight: PLAY_BOX.h + 48 };
  return (
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      <div className="absolute left-1/2 top-1/2 origin-center" style={{ width: W, height: H, transform: `translate(-50%,-50%) scale(${scale})`, fontFamily: "var(--font-poppins), Poppins, sans-serif" }}>
        <button data-teach onClick={onSkip} className="pointer-events-auto absolute right-3.5 top-3 h-[40px] rounded-xl bg-[#021230d1] px-3.5 text-[13px] font-semibold text-[#ffe7a6b3] shadow-[inset_0_0_0_1.5px_rgba(247,187,31,.45)] active:scale-95">
          Skip
        </button>
        <div data-teach data-step={step} key={step} className="tt-fade pointer-events-auto absolute flex flex-col gap-2 rounded-[18px] px-4 pb-3 pt-2.5"
          style={{ ...box, background: "linear-gradient(#1c1404, #0e0a02)", boxShadow: "inset 0 0 0 2px #f7bb1f, 0 18px 40px rgba(0,0,0,.7)" }}>
          <p className="font-[family-name:var(--font-cinzel)] text-[11px] font-bold tracking-[2px] text-[#f7bb1fb3]">{part}</p>
          {say.split("\n").map((l, k) => (
            <p key={k} className={`${k === 0 ? "text-[16px] font-semibold text-[#fff7e0]" : "text-[14px] text-[#ffe7a6d9]"} leading-[1.35]`}>{l}</p>
          ))}
          {next && (
            <button onClick={onNext} className="mt-1 h-[42px] rounded-2xl bg-gradient-to-b from-[#f7c94a] to-[#e0a020] text-[16px] font-bold text-[#2a1404] shadow-[inset_0_1px_0_#ffe7a6,0_4px_0_#8a5a08] active:translate-y-0.5">
              {last ? "Play a real game" : "Next"}
            </button>
          )}
          {wait && <div className="mt-1 h-1 overflow-hidden rounded-full bg-[#f7bb1f33]"><div className="tt-teach-wait h-full bg-[#f7bb1f]" /></div>}
        </div>
      </div>
    </div>
  );
}
