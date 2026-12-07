"use client";
// THE TABLE WHILE YOU CHAT (owner 2026-12-07: "make it rectangle or something, why are you just squeezing"): a long
// table at the top, the players in two rows in seat order — clockwise from you: along the bottom row to the left, the
// top row left to right, then back along the bottom row to you. The middle of the table says what just happened and
// whose turn it is. Same light as the round table: the active player lit, everyone else very dim.
/* eslint-disable @next/next/no-img-element */
import { CARD_BACK, roleArt } from "@/components/CardIcon";
import type { TableView } from "@/server/game";
import { ANNOUNCE, next, Said } from "./Centre";
import { isThiefRole, type Note } from "./knowledge";
import { W } from "./layout";

/** where each seat goes: [row (0 top, 1 bottom), column] */
export function rectSpots(n: number, you: number): { row: 0 | 1; col: number; cols: number }[] {
  const bottom = Math.floor(n / 2), top = n - bottom;
  const c = Math.floor((bottom - 1) / 2); // your column in the bottom row
  const order: { row: 0 | 1; col: number; cols: number }[] = [];
  for (let i = c; i >= 0; i--) order.push({ row: 1, col: i, cols: bottom });
  for (let i = 0; i < top; i++) order.push({ row: 0, col: i, cols: top });
  for (let i = bottom - 1; i > c; i--) order.push({ row: 1, col: i, cols: bottom });
  const out: { row: 0 | 1; col: number; cols: number }[] = [];
  for (let k = 0; k < n; k++) out[(you + k) % n] = order[k];
  return out;
}

export function RectTable({ view, height, active, lit, clock, notes, unread, onSeat }: {
  view: TableView; height: number; active: number[]; lit: number[] | null;
  clock: { left: number; total: number } | null; notes: Record<number, Note>; unread: Record<number, number>;
  onSeat: (seat: number) => void;
}) {
  const n = view.players.length, you = view.you;
  const spots = rectSpots(n, you);
  const mid = Math.max(54, Math.min(70, height * 0.26));
  const rowH = (height - mid - 16) / 2;
  const cardH = Math.max(26, rowH - 20), cardW = Math.round(cardH * 0.7);
  const names = view.players.map((p) => p.name);
  const last = [...view.events].reverse().find((e) => ANNOUNCE.has(e.type) && !(e.type === "pass" && (e.data as { auto?: boolean } | undefined)?.auto)) ?? null;
  const nx = next(view);
  return (
    <div className="absolute inset-x-0 top-0 z-[3] overflow-hidden" style={{ height, background: "linear-gradient(rgba(3,6,15,.93), rgba(3,6,15,.96))" }}>
      {/* the long table in the middle */}
      <div className="absolute inset-x-3 flex flex-col items-center justify-center rounded-[14px] px-3 text-center shadow-[inset_0_0_0_1.5px_rgba(247,187,31,.6),0_8px_20px_rgba(0,0,0,.6)]"
        style={{ top: 8 + rowH, height: mid, background: "linear-gradient(#3a2414, #24150b)" }} role="status" aria-live="polite">
        <p className="w-full truncate text-[13px] font-semibold leading-tight text-white">{last ? <Said e={last} names={names} /> : "The game begins"}</p>
        <p className="mt-1 whitespace-nowrap font-[family-name:var(--font-cinzel)] text-[15px] font-bold leading-tight tracking-[1px] text-[#f7bb1f]"
          style={nx.mine ? { textShadow: "0 0 10px rgba(247,187,31,.75)" } : undefined}>
          {nx.big}{clock ? ` · ${Math.ceil(clock.left)}` : ""}
        </p>
      </div>
      {view.players.map((p) => {
        const s = spots[p.seat];
        const colW = (W - 16) / s.cols;
        const x = 8 + colW * (s.col + 0.5);
        const y = s.row === 0 ? 6 : 10 + rowH + mid;
        const on = active.includes(p.seat) && p.alive;
        const dark = Boolean(lit) && !lit!.includes(p.seat);
        const me = p.seat === you;
        const face = me ? roleArt(p.role ?? view.players[you]?.role) : null;
        const known = notes[p.seat]?.role;
        return (
          <button key={p.seat} onClick={() => onSeat(p.seat)} aria-label={`${p.name}: open chat`}
            className="absolute flex -translate-x-1/2 flex-col items-center"
            style={{ left: x, top: y, width: Math.min(colW, 86), opacity: (p.alive ? 1 : 0.4) * (dark ? 0.26 : 1), filter: dark ? "grayscale(.55) brightness(.8)" : undefined, transition: "opacity .45s ease-out, filter .45s ease-out" }}>
            {on && <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ width: 130, height: 110, background: "radial-gradient(closest-side, rgba(255,196,110,.5), rgba(255,150,50,0))" }} />}
            <span className="relative">
              <img src={face ?? CARD_BACK} alt="" draggable={false} className="rounded-[4px] object-cover"
                style={{ width: cardW, height: cardH, boxShadow: on ? "0 0 0 2px #f7bb1f, 0 0 18px rgba(247,187,31,.85)" : "0 0 0 1px rgba(247,187,31,.5)" }} />
              {known && !me && (
                <span className="absolute inset-x-[-8px] bottom-[2px] truncate rounded px-0.5 text-center text-[9.5px] font-bold leading-[13px]"
                  style={isThiefRole(known) ? { background: "#3a0d10f0", color: "#ff8a7a" } : { background: "#2a1d04f0", color: "#f7bb1f" }}>✓ {known}</span>
              )}
              {(unread[p.seat] ?? 0) > 0 && <span className="absolute -right-2 -top-1.5 grid h-[16px] min-w-[16px] place-items-center rounded-full bg-[#e8434b] px-1 text-[10px] font-bold text-white">{unread[p.seat]}</span>}
            </span>
            <span className="relative mt-0.5 max-w-full truncate rounded-full px-1.5 text-[11px] font-semibold leading-[16px]"
              style={{ color: me ? "#f7bb1f" : on ? "#ffe7a6" : "#fff", background: "#021230e6"}}>
              {me ? "You" : p.name.replace(/\s*🤖/u, "")}
            </span>
          </button>
        );
      })}
    </div>
  );
}
