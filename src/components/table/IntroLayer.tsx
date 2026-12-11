"use client";
// THE START OF A GAME (owner 2026-12-10, the owner's script and order):
//   1 the Remotion film "Welcome to Tunga Village" (video/Welcome.tsx → public/video/welcome-v5.mp4), Skip ends it
//   2 the table, and over it (see-through, owner: "so you could see the table too") how each side wins
//   3 the roles in play over the table, the same way (RolesSheet)
// Each moves on by itself, so a phone left alone never blocks its player. A film that won't start is skipped.
//  · each new round: a short banner (ROUND_MS). The cards are dealt once, at the start, so rounds never show a fake shuffle.
/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import { playCues } from "@/lib/filmCues";
import { play } from "@/lib/sfx";
import { welcomeSrc } from "@/lib/welcomeFilm";
import type { TableView } from "@/server/game";
import { BOX_TOP, HOLLOWS, W } from "./layout";
import { RolesSheet, SEE_THROUGH } from "./RolesSheet";
import { GOAL_MS, ROLES_MS, ROUND_MS } from "./spot";

type Ev = TableView["events"][number];
const MOVES = new Set(["play", "pass", "teer_kaman", "dal_badal", "ballot"]); // not talk: a bot may speak at the deal

/** a game that has only just been dealt: nobody has moved yet */
export function freshDeal(events: Ev[]): boolean {
  return events.length > 0 && !events.some((e) => MOVES.has(e.type));
}

function Film({ onDone }: { onDone: () => void }) {
  const [src] = useState(welcomeSrc);
  const video = useRef<HTMLVideoElement>(null);
  const started = useRef(false);
  const stop = useRef<() => void>(() => {});
  useEffect(() => {
    // the film always plays to its end (owner 2026-12-10 "you're cutting the film"): no fixed time limit. Only a film that
    // stands still for 4 s on an open screen (slow data, battery saver) is given up, so it can never hold the table.
    let at = -1, still = 0;
    const id = setInterval(() => {
      const v = video.current;
      if (!v || document.visibilityState === "hidden") { still = 0; return; }
      if (v.paused && !v.ended) void v.play().catch(() => {});
      still = v.currentTime === at ? still + 1 : 0;
      at = v.currentTime;
      if (still >= 8) onDone();
    }, 500);
    return () => { clearInterval(id); stop.current(); };
  }, [onDone]);
  return (
    <div className="absolute inset-0 bg-black" role="dialog" aria-label="Welcome to Tunga Village, which contains 2 precious Stones: the Tunga Stone and the Bhadra Stone. We will protect our Stones with our lives. We, the thieves, will do anything to steal them.">
      <video ref={video} src={src} muted playsInline autoPlay preload="auto" className="absolute inset-0 size-full object-cover"
        onPlaying={() => { if (!started.current) { started.current = true; stop.current = playCues("welcome", play); } }}
        onEnded={onDone} onError={onDone} />
      <button onClick={() => { play("tap"); onDone(); }}
        className="absolute right-4 top-[18px] min-h-11 rounded-full bg-[#021230d9] px-5 text-[14px] font-semibold text-[#ffe7a6] shadow-[inset_0_0_0_1px_rgba(247,187,31,.55)] active:scale-95">Skip</button>
    </div>
  );
}

function Goal({ onDone }: { onDone: () => void }) {
  useEffect(() => { const id = setTimeout(onDone, GOAL_MS); return () => clearTimeout(id); }, [onDone]);
  const title = "font-[family-name:var(--font-cinzel)] whitespace-nowrap text-[44px] font-bold leading-none";
  // the two Stones sit in the table's own hollows, between the side that keeps them and the side that steals one
  const stones = [["stone_tunga", "255,180,50"], ["stone_bhadra", "70,140,255"]] as const;
  return (
    <div className="absolute inset-0 text-center" role="dialog" aria-label="How to win"
      style={{ background: SEE_THROUGH, textShadow: "0 2px 8px #000, 0 0 18px #000" }}>
      <div className="tt-pop absolute inset-x-6 flex flex-col items-center" style={{ top: 48 }}>
        <img src="/art/badges/tunga.webp" alt="" className="h-[78px] w-auto" />
        <p className={`mt-3 text-[#ffc933] ${title}`}>Villagers win</p>
        <p className="mt-2 text-[25px] font-bold leading-tight text-white">by protecting both Stones</p>
      </div>
      {stones.map(([art, glow], i) => (
        <span key={art} className="absolute grid size-[104px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full"
          style={{ left: HOLLOWS[i].x, top: HOLLOWS[i].y, background: `radial-gradient(circle, rgba(${glow},.75), transparent 68%)` }}>
          <img src={`/art/v2/${art}-art.webp`} alt="" className="tt-pop size-[68px] object-contain" style={{ animationDelay: `${0.25 + i * 0.15}s` }} />
        </span>
      ))}
      <p className="absolute inset-x-0 font-[family-name:var(--font-cinzel)] text-[44px] font-bold leading-none text-white" style={{ top: 372 }}>&amp;</p>
      <div className="tt-pop absolute inset-x-6 flex flex-col items-center" style={{ top: 440, animationDelay: ".5s" }}>
        <img src="/art/badges/thieves.webp" alt="" className="h-[78px] w-auto" />
        <p className={`mt-3 text-[#ff7d6c] ${title}`}>Thieves win</p>
        <p className="mt-2 text-[25px] font-bold leading-tight text-white">by stealing any one</p>
      </div>
      <button onClick={() => { play("tap"); onDone(); }}
        className="absolute left-1/2 top-[726px] h-[52px] w-[320px] -translate-x-1/2 rounded-2xl text-[19px] font-bold text-[#2a1404] [text-shadow:none] active:brightness-90"
        style={{ background: "linear-gradient(#f7c94a, #e0a020)", boxShadow: "inset 0 1px 0 #ffe7a6, 0 4px 0 #8a5a08" }}>Next</button>
    </div>
  );
}

function Roles({ roles, onDone }: { roles: string[]; onDone: () => void }) {
  useEffect(() => { const id = setTimeout(onDone, ROLES_MS); return () => clearTimeout(id); }, [onDone]);
  return <RolesSheet roles={roles} onClose={onDone} />;
}

const toGoal = (s: number) => Math.max(s, 1), toRoles = (s: number) => Math.max(s, 2), toTable = (s: number) => Math.max(s, 3);

export function IntroLayer({ view, onDone }: { view: TableView; onDone?: () => void }) {
  // only a game that was just dealt when this phone opened it (a reload mid-game stays quiet): 0 film · 1 goal · 2 roles · 3 table
  const [step, setStep] = useState(() => (freshDeal(view.events) ? 0 : 3));
  const [go] = useState(() => ({ goal: () => setStep(toGoal), roles: () => setStep(toRoles), table: () => setStep(toTable) }));
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; }, [onDone]);
  useEffect(() => { if (step === 3) done.current?.(); }, [step]);
  if (step === 3) return null;
  return (
    <div className="absolute inset-0 z-[30]">
      {step === 0 ? <Film onDone={go.goal} /> : step === 1 ? <Goal onDone={go.roles} /> : <Roles roles={view.rolesInPlay} onDone={go.table} />}
    </div>
  );
}

/** a new round: "ROUND 2 OF 3 · Villagers protect · Thieves steal", over the centre for ROUND_MS */
/** (owner 2026-12-11 "there should be a victory screen… no winning moment") the game ends: a big YOU WIN / YOU LOSE over
 *  the table for a few seconds, the winning side's shield on top; then the table (all roles face up, the Stones' journey) */
export function WinBanner({ view }: { view: TableView }) {
  const [gone, setGone] = useState(false);
  const over = view.phase.kind === "over";
  useEffect(() => {
    if (!over) return;
    const id = setTimeout(() => setGone(true), WIN_MS);
    return () => clearTimeout(id);
  }, [over]);
  if (view.phase.kind !== "over" || gone) return null;
  const village = view.phase.winner === "V";
  const me = view.players[view.you];
  const won = me?.side === view.phase.winner;
  return (
    <div className="tt-banner pointer-events-none absolute z-[25] w-[320px] -translate-x-1/2 rounded-3xl px-5 pb-5 pt-12 text-center shadow-[inset_0_0_0_2px_#f7bb1f,0_20px_48px_rgba(0,0,0,.8)]"
      style={{ animationDuration: `${WIN_MS}ms`, left: W / 2, top: BOX_TOP - 60, background: "linear-gradient(rgba(12,44,107,.98), rgba(2,18,48,.98))" }} role="status" aria-live="assertive">
      {/* eslint-disable-next-line @next/next/no-img-element -- static art */}
      <img src={village ? "/art/badges/tunga.webp" : "/art/badges/thieves.webp"} alt="" draggable={false}
        className="tt-pop absolute -top-[46px] left-1/2 h-[88px] w-auto -translate-x-1/2 drop-shadow-[0_6px_12px_rgba(0,0,0,.8)]" />
      <p className="font-[family-name:var(--font-cinzel)] text-[34px] font-black leading-none tracking-[2px]" style={{ color: won ? "#f7bb1f" : "#ff8a7a" }}>
        {me?.role ? (won ? "YOU WIN!" : "YOU LOSE") : village ? "VILLAGE WINS" : "THIEVES WIN"}
      </p>
      {me?.role && <p className="mt-2 font-[family-name:var(--font-cinzel)] text-[16px] font-bold tracking-[1px] text-[#ffe7a6]">{village ? "The village wins" : "The thieves win"}</p>}
      <p className="mt-1.5 text-[13px] leading-snug text-white/90">{view.phase.reason}</p>
    </div>
  );
}
const WIN_MS = 3800;

export function RoundBanner({ view }: { view: TableView }) {
  const [opened] = useState(() => view.events.at(-1)?.n ?? 0);
  // (owner 2026-12-11) the mandatory vote gets the same banner: before it, nothing said the last round was over
  const last = [...view.events].reverse().find((e) => e.type === "round" || (e.type === "vote" && (e.data as { final?: boolean })?.final));
  const [gone, setGone] = useState<number | null>(null);
  const fresh = last && last.n > opened && gone !== last.n ? last : null;
  useEffect(() => {
    if (!fresh) return;
    const id = setTimeout(() => setGone(fresh.n), ROUND_MS);
    return () => clearTimeout(id);
  }, [fresh]);
  if (!fresh || view.phase.kind === "over") return null;
  const r = (fresh.data as { round?: number }).round ?? view.round;
  const final = fresh.type === "vote";
  return (
    <div key={fresh.n} className="tt-banner pointer-events-none absolute z-[20] w-[300px] -translate-x-1/2 rounded-2xl px-4 py-3 text-center shadow-[inset_0_0_0_1.5px_#f7bb1f,0_16px_36px_rgba(0,0,0,.7)]"
      style={{ left: W / 2, top: BOX_TOP - 20, background: "linear-gradient(rgba(12,44,107,.97), rgba(2,18,48,.97))" }} role="status" aria-live="polite">
      {final ? <>
        <p className="font-[family-name:var(--font-cinzel)] text-[24px] font-black tracking-[2px] text-[#f7bb1f]">MANDATORY VOTE</p>
        <p className="mt-1 text-[15px] font-semibold text-[#ffe7a6]">Vote one player out</p>
      </> : <>
      <p className="font-[family-name:var(--font-cinzel)] text-[24px] font-black tracking-[3px] text-[#f7bb1f]">ROUND {r} OF {view.rounds}</p>
      <div className="mt-1.5 flex items-center justify-center gap-2 text-[13px] text-[#ffe7a6]">
        <img src="/art/badges/tunga.webp" alt="" className="h-[26px] w-auto" /> Villagers protect
        <span className="text-[#f7bb1f]">·</span>
        <img src="/art/badges/thieves.webp" alt="" className="h-[26px] w-auto" /> Thieves steal
      </div>
      {r === view.rounds && <p className="mt-1 text-[12px] font-semibold text-[#ff8a7a]">Last round · mandatory vote next</p>}
      </>}
    </div>
  );
}
