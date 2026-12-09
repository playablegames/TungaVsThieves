"use client";
// TAP A PLAYER (owner 2026-12-07): a small box from the seat you tapped —
//   another player: Chat (only they read it) · Announce (everyone reads it, in their chat with this player) · Report
//   your own seat:  Announce (about you) · Group
// No tags, no quick buttons: everything is said as a message in the chat screen (WhisperPanel).
import { play } from "@/lib/sfx";
import type { TableView } from "@/server/game";
import { H, W, seatSpot } from "./layout";

const btn = "relative h-12 w-full rounded-2xl text-[16px] font-bold transition-transform active:translate-y-0.5 disabled:opacity-45";
const goldBtn = `${btn} bg-gradient-to-b from-[#f7c94a] to-[#e0a020] text-[#2a1404] shadow-[inset_0_1px_0_#ffe7a6,0_4px_0_#8a5a08]`;
const lineBtn = `${btn} bg-[#0a1838] text-[#ffe7a6] shadow-[inset_0_0_0_1.5px_rgba(247,187,31,.6)]`;

/** the box, opening from the seat you tapped (above it, or below it for the seats at the top of the table) */
export function ProfileBox({ view, seat, unread, onChat, onAnnounce, onGroup, onMore, onClose, later = false }: {
  view: TableView; seat: number; unread: number;
  /** (owner 2026-12-09) not your turn: you can read, but talking waits for your turn */
  later?: boolean;
  onChat: (() => void) | null; onAnnounce: (() => void) | null; onGroup: (() => void) | null;
  onMore: (() => void) | null; onClose: () => void;
}) {
  const { x, y } = seatSpot(seat, view.you, view.players.length);
  const below = y < 300;
  const BW = 200;
  const left = Math.max(12, Math.min(W - BW - 12, x - BW / 2));
  const self = seat === view.you;
  const name = view.players[seat]?.name.replace(/\s*🤖/u, "") ?? "";
  return (
    <>
      <div className="absolute inset-0 z-[8]" onClick={onClose} aria-hidden />
      <div role="dialog" aria-label={self ? "You" : name}
        className="tt-pop absolute z-[9] flex flex-col gap-2 rounded-2xl p-3 shadow-[inset_0_0_0_1.5px_#f7bb1f,0_16px_34px_rgba(0,0,0,.7)]"
        style={{ width: BW, left, ...(below ? { top: y + 66 } : { bottom: H - (y - 50) }),
          background: "linear-gradient(rgba(12,44,107,.98), rgba(2,18,48,.98))", transformOrigin: below ? "50% 0" : "50% 100%" }}>
        <p className="truncate text-center font-[family-name:var(--font-cinzel)] text-[14px] font-bold tracking-[1.5px] text-[#f7bb1f]">{self ? "YOU" : name.toUpperCase()}</p>
        {!self && onChat && (
          <button onClick={() => { play("tap"); onChat(); }} className={goldBtn}>
            Chat
            {unread > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-[22px] min-w-[22px] place-items-center rounded-full bg-[#e8434b] px-1 text-[12px] font-bold text-white shadow-[0_0_0_2px_#021230]">{unread}</span>}
          </button>
        )}
        {onAnnounce && <button disabled={later} onClick={() => { play("tap"); onAnnounce(); }} className={self ? goldBtn : lineBtn}>Announce</button>}
        {later && <p className="text-center text-[12px] font-semibold text-[#ffe7a6b3]">Talk on your turn</p>}
        {self && onGroup && <button onClick={() => { play("tap"); onGroup(); }} className={lineBtn}>Group</button>}
        {onMore && (
          <button onClick={() => { play("tap"); onMore(); }} className="h-8 w-full text-[12px] text-[#ffe7a6a6] underline-offset-2 active:underline">Mute · Report</button>
        )}
      </div>
    </>
  );
}
