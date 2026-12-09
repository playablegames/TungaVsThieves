"use client";
// ENTERING THE VILLAGE (owner 2026-12-09: "Make an intro like you've entered the village… set the vibe… villagers protect
// the stones, thieves steal the stones, shuffle role cards, shuffle action cards"). On the table, never off it:
//  · game start: night lifts off the courtyard, then the setup in beats over the centre (INTRO_MS on the server holds the
//    first clock just as long); Skip ends it early
//  · each new round: a short banner (ROUND_MS). The cards are dealt once, at the start, so rounds never show a fake shuffle.
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { play } from "@/lib/sfx";
import type { TableView } from "@/server/game";
import { BOX_TOP, CY, HAND_TOP, W } from "./layout";

import { INTRO_BEATS, ROUND_MS } from "./spot";

type Ev = TableView["events"][number];
const MOVES = new Set(["play", "pass", "teer_kaman", "dal_badal", "ballot", "say", "announce", "whisper"]);

/** a game that has only just been dealt: nobody has moved or spoken yet */
export function freshDeal(events: Ev[]): boolean {
  return events.length > 0 && !events.some((e) => MOVES.has(e.type));
}

const BEATS: { text: string; sub?: string; art: "moon" | "tunga" | "thieves" | "stones" | "roles" | "cards" }[] = [
  { text: "You've entered the village…", sub: "Night falls on the courtyard", art: "moon" },
  { text: "Villagers protect the Stones", art: "tunga" },
  { text: "Thieves steal them", art: "thieves" },
  { text: "The Stones are hidden", sub: "Tunga and Bhadra, somewhere in a hand", art: "stones" },
  { text: "Role cards are shuffled", sub: "Yours is on your seat — keep it secret", art: "roles" },
  { text: "Action cards are dealt", sub: "Pairs play · the rest pass on", art: "cards" },
];

function Art({ art }: { art: (typeof BEATS)[number]["art"] }) {
  const img = "drop-shadow-[0_6px_14px_rgba(0,0,0,.7)]";
  switch (art) {
    case "moon": return <span className="block size-[64px] rounded-full bg-[radial-gradient(circle_at_38%_38%,#fff8dc,#f7e3a0_55%,#c9a64a)] shadow-[0_0_40px_14px_rgba(255,236,170,.35)]" />;
    case "tunga": return <img src="/art/badges/tunga.webp" alt="" className={`h-[74px] w-auto ${img}`} />;
    case "thieves": return <img src="/art/badges/thieves.webp" alt="" className={`h-[74px] w-auto ${img}`} />;
    case "stones": return (
      <span className="flex gap-3">
        <img src="/art/v2/stone_tunga-art.webp" alt="" className={`tt-swirl size-[56px] object-contain ${img}`} />
        <img src="/art/v2/stone_bhadra-art.webp" alt="" className={`tt-swirl size-[56px] object-contain ${img}`} style={{ animationDelay: "-.6s" }} />
      </span>
    );
    case "roles": return (
      <span className="relative block h-[78px] w-[120px]">
        {[-1, 0, 1].map((k) => (
          <img key={k} src="/art/cards/back.webp" alt="" className={`tt-shuffle absolute left-1/2 top-0 h-[76px] w-[54px] rounded-[5px] ${img}`}
            style={{ ["--k" as string]: k, animationDelay: `${(k + 1) * 0.12}s` }} />
        ))}
      </span>
    );
    case "cards": return (
      <span className="flex gap-1.5">
        {["/art/v2/kundli-face.webp", "/art/v2/faisla-face.webp", "/art/v2/teer_kaman-face.webp"].map((src, k) => (
          <img key={src} src={src} alt="" className={`tt-deal h-[50px] w-[58px] rounded-[5px] ${img}`} style={{ animationDelay: `${k * 0.15}s` }} />
        ))}
      </span>
    );
  }
}

export function IntroLayer({ view }: { view: TableView }) {
  // only a game that was just dealt when this phone opened it (a reload mid-game stays quiet)
  const [on, setOn] = useState(() => freshDeal(view.events));
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (!on) return;
    play("tap");
    const ids = BEATS.map((_, i) => setTimeout(() => setBeat(i), i * INTRO_BEATS));
    ids.push(setTimeout(() => setOn(false), BEATS.length * INTRO_BEATS));
    return () => ids.forEach(clearTimeout);
  }, [on]);
  if (!on) return null;
  const b = BEATS[beat];
  // the night lifts as the setup goes on
  const dark = Math.max(0, 0.82 - beat * 0.15);
  return (
    <div className="absolute inset-x-0 top-0 z-[25]" style={{ height: HAND_TOP + 234 }} role="status" aria-live="polite">
      <div className="absolute inset-0 transition-[background] duration-[1100ms] ease-out" style={{ background: `rgba(2,6,18,${dark})` }} />
      <div key={beat} className="tt-pop absolute flex min-h-[214px] w-[310px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center gap-2.5 rounded-[18px] px-4 py-4 text-center shadow-[inset_0_0_0_1.5px_#f7bb1f,0_18px_40px_rgba(0,0,0,.75)]"
        style={{ left: W / 2, top: CY + 60, background: "linear-gradient(rgba(12,44,107,.97), rgba(2,18,48,.98))" }}>
        <Art art={b.art} />
        <p className="font-[family-name:var(--font-cinzel)] text-[22px] font-bold leading-tight tracking-[1px] text-[#f7bb1f] [text-shadow:0_2px_10px_rgba(0,0,0,.9)]">{b.text}</p>
        {b.sub && <p className="text-[13.5px] text-[#ffe7a6] [text-shadow:0_1px_6px_#000]">{b.sub}</p>}
      </div>
      <div className="absolute flex -translate-x-1/2 gap-1.5" style={{ left: W / 2, top: CY + 60 + 124 }} aria-hidden>
        {BEATS.map((_, i) => <span key={i} className="size-1.5 rounded-full" style={{ background: i <= beat ? "#f7bb1f" : "rgba(247,187,31,.3)" }} />)}
      </div>
      <button onClick={() => { play("tap"); setOn(false); }}
        className="absolute right-4 rounded-full bg-[#021230d9] px-4 py-2 text-[13px] font-semibold text-[#ffe7a6] shadow-[inset_0_0_0_1px_rgba(247,187,31,.55)] active:scale-95"
        style={{ top: 18 }}>Skip</button>
    </div>
  );
}

/** a new round: "ROUND 2 OF 3 · Villagers protect · Thieves steal", over the centre for ROUND_MS */
export function RoundBanner({ view }: { view: TableView }) {
  const [opened] = useState(() => view.events.at(-1)?.n ?? 0);
  const last = [...view.events].reverse().find((e) => e.type === "round");
  const [gone, setGone] = useState<number | null>(null);
  const fresh = last && last.n > opened && gone !== last.n ? last : null;
  useEffect(() => {
    if (!fresh) return;
    const id = setTimeout(() => setGone(fresh.n), ROUND_MS);
    return () => clearTimeout(id);
  }, [fresh]);
  if (!fresh || view.phase.kind === "over") return null;
  const r = (fresh.data as { round?: number }).round ?? view.round;
  return (
    <div key={fresh.n} className="tt-banner pointer-events-none absolute z-[9] w-[300px] -translate-x-1/2 rounded-2xl px-4 py-3 text-center shadow-[inset_0_0_0_1.5px_#f7bb1f,0_16px_36px_rgba(0,0,0,.7)]"
      style={{ left: W / 2, top: BOX_TOP - 20, background: "linear-gradient(rgba(12,44,107,.97), rgba(2,18,48,.97))" }} role="status" aria-live="polite">
      <p className="font-[family-name:var(--font-cinzel)] text-[24px] font-black tracking-[3px] text-[#f7bb1f]">ROUND {r} OF {view.rounds}</p>
      <div className="mt-1.5 flex items-center justify-center gap-2 text-[13px] text-[#ffe7a6]">
        <img src="/art/badges/tunga.webp" alt="" className="h-[26px] w-auto" /> Villagers protect
        <span className="text-[#f7bb1f]">·</span>
        <img src="/art/badges/thieves.webp" alt="" className="h-[26px] w-auto" /> Thieves steal
      </div>
      {r === view.rounds && <p className="mt-1 text-[12px] font-semibold text-[#ff8a7a]">Last round · the final vote comes next</p>}
    </div>
  );
}
