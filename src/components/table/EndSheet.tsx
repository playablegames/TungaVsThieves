"use client";
// THE END (owner 2026-11-23: "it needs to exactly match the table, no new special screen"): after the winner film the
// game table stays — every role card face up in its seat (Seats reveal), the centre says who won, the one line and
// who held each Stone (Centre). This is only the bottom area where your cards were: Play again, then Share and Home side by side.
import Link from "next/link";
import type { TableView } from "@/server/game";
import { ShareResult } from "@/components/Share";
import { play } from "@/lib/sfx";


export function EndSheet({ view, host, hostName, next, busy, error, onAgain, onFollow }: {
  view: TableView; host: boolean; hostName: string; next: string | null; busy: boolean; error: string | null;
  onAgain: () => void; onFollow: () => void;
}) {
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
        {/* (owner 2026-12-09) Share · Replay · Home */}
        <div className={`grid gap-2 ${me?.role ? "grid-cols-3" : "grid-cols-2"}`}>
          {me?.role && <ShareResult won={won} village={village} role={me.role} thief={me.side === "T"} caught={caught} reason={view.phase.reason} label="Share" className="min-h-[52px] w-full" />}
          {/* (owner 2026-12-09) the "What happened" list is gone: Replay plays the Stones' journey on the table again */}
          <button onClick={() => { play("tap"); window.dispatchEvent(new Event("tt-replay")); }} className="btn-line flex min-h-[52px] w-full items-center justify-center rounded-full px-2 text-[15px] font-semibold leading-tight">Replay</button>
          <Link href="/" className="btn-line flex min-h-[52px] w-full items-center justify-center whitespace-nowrap rounded-full px-4 text-[16px] font-semibold">Home</Link>
        </div>
      </div>
    </div>
  );
}
