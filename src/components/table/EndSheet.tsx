"use client";
// THE END (owner 2026-11-23: "it needs to exactly match the table, no new special screen"): after the winner film the
// game table stays — every role card face up in its seat (Seats reveal), the centre says who won, the one line and
// who held each Stone (Centre). This is only the bottom area where your cards were: Play again, then Share and Home side by side.
import Link from "next/link";
import type { TableView } from "@/server/game";
import { useState } from "react";
import { ShareResult } from "@/components/Share";
import { play } from "@/lib/sfx";
import { story, type Tone } from "./story";


export function EndSheet({ view, host, hostName, next, busy, error, onAgain, onFollow }: {
  view: TableView; host: boolean; hostName: string; next: string | null; busy: boolean; error: string | null;
  onAgain: () => void; onFollow: () => void;
}) {
  const [told, setTold] = useState(false);
  if (view.phase.kind !== "over") return null;
  const village = view.phase.winner === "V";
  const me = view.players[view.you];
  const won = me?.side === view.phase.winner;
  const caught = view.players.filter((p) => p.side === "T" && !p.alive).length;
  return (
    <div className="tt-fade fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-3 text-[#ffe7a6]"
      style={{ fontFamily: "var(--font-poppins), Poppins, sans-serif" }}>
      <div className="flex w-full max-w-[420px] flex-col gap-2">
        {error && <p role="alert" className="rounded-xl bg-[#5a1010e6] px-3 py-2 text-center text-[13px] text-white">{error}</p>}
        {/* Play again on top, full width; Share and Home side by side below (owner 2026-12-07) */}
        {host ? (
          <button disabled={busy} onClick={onAgain} className="btn-gold flex min-h-14 w-full items-center justify-center whitespace-nowrap rounded-full px-6 text-[18px] font-semibold disabled:opacity-50">
            {busy ? "One moment…" : "Play again"}
          </button>
        ) : next ? (
          <button onClick={onFollow} className="btn-gold flex min-h-14 w-full items-center justify-center whitespace-nowrap rounded-full px-6 text-[18px] font-semibold">Play again</button>
        ) : <p className="grid min-h-14 place-items-center text-center text-[14px] opacity-80">{hostName} can start the next game</p>}
        {/* (owner 2026-12-07 plan) Share + Home side by side under Play again; Buy now removed (owner 2026-12-07) */}
        {/* (owner 2026-12-09) Share · What happened · Home */}
        <div className={`grid gap-2 ${me?.role ? "grid-cols-3" : "grid-cols-2"}`}>
          {me?.role && <ShareResult won={won} village={village} role={me.role} thief={me.side === "T"} caught={caught} reason={view.phase.reason} label="Share" className="min-h-[52px] w-full" />}
          <button onClick={() => { play("tap"); setTold(true); }} className="btn-line flex min-h-[52px] w-full items-center justify-center rounded-full px-2 text-[14px] font-semibold leading-tight">What happened</button>
          <Link href="/" className="btn-line flex min-h-[52px] w-full items-center justify-center whitespace-nowrap rounded-full px-4 text-[16px] font-semibold">Home</Link>
        </div>
      </div>
      {told && <StoryPanel view={view} onClose={() => { play("tap"); setTold(false); }} />}
    </div>
  );
}

const TONE: Record<Tone, string> = {
  plain: "text-white/90", good: "text-[#7ee0a1]", bad: "text-[#ff8a7a]", dal: "text-[#e6dcff]", stone: "text-[#9fc3ff]",
  head: "text-[#ffe7a6]",
};

/** THE STORY (owner 2026-12-09): the whole game, round by round, now that every secret can be told */
function StoryPanel({ view, onClose }: { view: TableView; onClose: () => void }) {
  const lines = story(view.story ?? view.events, view.players.map((p) => p.name));
  return (
    <div role="dialog" aria-label="What happened" className="tt-fade fixed inset-x-0 bottom-0 z-40 flex justify-center">
      <div className="flex max-h-[62vh] w-full max-w-[440px] flex-col rounded-t-[20px] shadow-[0_-14px_34px_rgba(0,0,0,.7),inset_0_0_0_1.5px_rgba(247,187,31,.7)]"
        style={{ background: "linear-gradient(#0c245a, #020c22)" }}>
        <div className="flex h-[52px] shrink-0 items-center border-b border-[#f7bb1f33] px-4">
          <p className="flex-1 font-[family-name:var(--font-cinzel)] text-[16px] font-bold tracking-[1.5px] text-[#f7bb1f]">WHAT HAPPENED</p>
          <button onClick={onClose} aria-label="Close" className="grid size-9 place-items-center rounded-full bg-[#0a1838] text-[#f7bb1f] shadow-[inset_0_0_0_1px_rgba(247,187,31,.45)]">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19" /></svg>
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-2">
          {lines.map((l, i) => (
            <div key={i}>
              {l.tone !== "head" && (i === 0 || lines[i - 1].round !== l.round || lines[i - 1].tone === "head") && (
                <p className="mb-1 mt-3 text-center text-[12px] font-semibold tracking-[2px] text-white/40">ROUND {l.round}</p>
              )}
              <p className={`py-[3px] text-[14.5px] leading-snug ${TONE[l.tone]} ${l.tone === "head" ? "mt-1 font-semibold" : ""}`}>{l.text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
