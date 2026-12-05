"use client";
// CHAT (owner 2026-12-05): "all chats in separate screens, only bubbles at the bottom". Nothing chat-like sits on the
// table any more: a row of bubbles above your cards (ChatBubbles) — 💬 All first, then everyone you have whispered
// with, newest first, each with its unread count — and every bubble opens its own chat screen (ChatScreen):
//   ←  🔒 Tinku                          (or  ←  💬 Everyone)
//   their messages left, yours right (gold)
//   [Villager][Thief][Tunga][Bhadra]     said OUT LOUD about Tinku (Everyone: about you); tap again = take it back
//   [ whisper…                    ➤ ]   only Tinku reads it; the table sees THAT you whispered
// Tapping a seat opens that player's chat too. Bots read the words (src/rules/words.ts).
import { useEffect, useRef, useState } from "react";
import { play } from "@/lib/sfx";
import type { TableView } from "@/server/game";
import { tagColour, type Tag } from "./ProfileBox";

export const REACTIONS: Tag[] = ["Villager", "Thief", "Tunga", "Bhadra"];

const press = "transition-transform duration-150 ease-out active:scale-[.96] disabled:opacity-45";
const pill = (on: boolean, c: string) => on
  ? { background: `${c}26`, color: c, boxShadow: `inset 0 0 0 2px ${c}` }
  : { background: "linear-gradient(#0d1f4a, #061538)", color: "#ffe7a6", boxShadow: "inset 0 0 0 1px rgba(247,187,31,.45)" };

type Line = { n: number; from: number; text: string };

/** a chat's lines: your whispers with `seat`, or (your own seat) everything said to the whole table */
export function chatLines(view: TableView, seat: number): Line[] {
  const you = view.you;
  const out: Line[] = [];
  for (const e of view.events) {
    const d = (e.data ?? {}) as { seat?: number; to?: number };
    if (typeof d.seat !== "number" || !e.msg) continue;
    if (seat !== you) {
      if (e.type === "whisper" && ((d.seat === you && d.to === seat) || (d.seat === seat && d.to === you)))
        out.push({ n: e.n, from: d.seat, text: e.msg });
    } else if (e.type === "say" || e.type === "chat") {
      const i = e.msg.indexOf(":");
      out.push({ n: e.n, from: d.seat, text: i >= 0 ? e.msg.slice(i + 1).trim() : e.msg });
    }
  }
  return out.slice(-60);
}

/** unread per chat: whispers to you per sender (key = their seat), and table talk by others (key = your seat).
 *  `readTo[k]` = the last event you saw in chat k; before you opened anything, `since` (when you sat down). */
export function unreadCounts(view: TableView, readTo: Record<number, number>, since: number, openNow: number | null) {
  const you = view.you;
  const out: Record<number, number> = {};
  for (const e of view.events) {
    const d = (e.data ?? {}) as { seat?: number; to?: number };
    if (typeof d.seat !== "number" || d.seat === you || !e.msg) continue;
    const k = e.type === "whisper" && d.to === you ? d.seat : (e.type === "say" || e.type === "chat") ? you : null;
    if (k === null || k === openNow || e.n <= (readTo[k] ?? since)) continue;
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

/** the chats in the bubble row: everyone you have whispered with (or who whispered you), newest first */
export function chatPeople(view: TableView, extra: number[] = []): number[] {
  const you = view.you;
  const last: Record<number, number> = {};
  for (const e of view.events) {
    const d = (e.data ?? {}) as { seat?: number; to?: number };
    if (e.type !== "whisper" || typeof d.seat !== "number" || typeof d.to !== "number") continue;
    if (d.seat === you) last[d.to] = e.n; else if (d.to === you) last[d.seat] = e.n;
  }
  for (const s of extra) if (s !== you && !(s in last)) last[s] = Infinity;
  return Object.keys(last).map(Number).sort((a, b) => last[b] - last[a]);
}

/** THE BUBBLE ROW above your cards */
export function ChatBubbles({ view, people, unread, onOpen }: {
  view: TableView; people: number[]; unread: Record<number, number>; onOpen: (seat: number) => void;
}) {
  const you = view.you;
  const badge = (k: number) => (unread[k] ?? 0) > 0 && (
    <span className="absolute -right-1 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#e8434b] px-1 text-[11px] font-bold leading-none text-white shadow-[0_0_0_2px_#061538]">{unread[k]}</span>
  );
  const bubble = "relative h-8 shrink-0 rounded-full px-3 text-[13px] font-semibold text-[#ffe7a6] shadow-[inset_0_0_0_1.5px_rgba(247,187,31,.6)] active:scale-95 transition-transform";
  return (
    <div className="no-scrollbar flex gap-2 overflow-x-auto px-3 pb-1 pt-1.5" role="toolbar" aria-label="Chats">
      <button onClick={() => { play("tap"); onOpen(you); }} aria-label={`Chat with everyone${unread[you] ? `, ${unread[you]} new` : ""}`}
        className={bubble} style={{ background: "linear-gradient(#3a2a08, #241804)" }}>
        💬 All{badge(you)}
      </button>
      {people.map((s) => (
        <button key={s} onClick={() => { play("tap"); onOpen(s); }} aria-label={`Chat with ${view.players[s]?.name}${unread[s] ? `, ${unread[s]} new` : ""}`}
          className={`${bubble} max-w-[120px]`} style={{ background: "linear-gradient(#0d1f4a, #061538)", opacity: view.players[s]?.alive ? 1 : 0.55 }}>
          <span className="block truncate">{(view.players[s]?.name ?? "").replace(/\s*🤖/u, "")}</span>{badge(s)}
        </button>
      ))}
    </div>
  );
}

/** ONE CHAT, ON ITS OWN SCREEN */
export function ChatScreen({ view, seat, tags, onTag, onSend, onClose, onMore = null, aboutYou = false, ask = null }: {
  /** the player; your own seat = everyone */
  view: TableView; seat: number;
  /** your reactions now (on that player; on you for Everyone or when answering) */
  tags: Tag[];
  onTag: (t: Tag) => void;
  /** null = can't send (that player is out) */
  onSend: ((text: string) => Promise<boolean>) | null;
  onClose: () => void;
  /** Mute · Report (real people only, Play Store user-content rules) */
  onMore?: (() => void) | null;
  aboutYou?: boolean;
  /** the question they whispered you, still unanswered */
  ask?: string | null;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const you = view.you;
  const everyone = seat === you;
  const name = (s: number) => (view.players[s]?.name ?? "").replace(/\s*🤖/u, "");
  const lines = chatLines(view, seat);
  const list = useRef<HTMLDivElement>(null);
  const last = lines.at(-1)?.n ?? -1;
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [last]);
  const hint = everyone ? "Say to everyone…" : onSend ? `Whisper to ${name(seat)}…` : `${name(seat)} is out`;

  async function send() {
    const t = text.trim();
    if (!t || busy || !onSend) return;
    play("tap"); setBusy(true);
    const ok = await onSend(t);
    setBusy(false);
    if (ok) setText("");
  }

  return (
    <div role="dialog" aria-label={everyone ? "Chat with everyone" : `Chat with ${name(seat)}`}
      className="tt-fade absolute inset-0 z-[12] flex flex-col"
      style={{ background: "radial-gradient(120% 50% at 50% 0%, #0e2458 0%, #041232 50%, #020a1e 100%)" }}>
      <div className="flex h-[60px] shrink-0 items-center gap-2 px-3 shadow-[inset_0_-1.5px_0_rgba(247,187,31,.5)]">
        <button onClick={() => { play("tap"); onClose(); }} aria-label="Back to the table"
          className={`grid size-10 place-items-center rounded-full text-[#f7bb1f] ${press}`}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <p className="min-w-0 flex-1 truncate font-[family-name:var(--font-cinzel)] text-[17px] font-bold tracking-[1px] text-[#f7bb1f]">
          {everyone ? "💬 Everyone" : `🔒 ${name(seat)}`}
        </p>
        {onMore && <button onClick={() => { play("tap"); onMore(); }} className="h-10 shrink-0 px-2 text-[12px] text-[#ffe7a68c] active:underline">Mute · Report</button>}
      </div>

      <div ref={list} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-3 py-3">
        {lines.length === 0 && <p className="m-auto text-[13px] text-[#ffe7a666]">{everyone ? "Nothing said yet" : "No whispers yet"}</p>}
        {lines.map((l) => {
          const mine = l.from === you;
          return (
            <div key={l.n} className={`max-w-[78%] rounded-2xl px-3 py-2 text-[14px] leading-snug ${mine
              ? "self-end rounded-br-md bg-gradient-to-b from-[#f7c94a] to-[#e0a020] text-[#2a1404]"
              : "self-start rounded-bl-md bg-[#0d1f4a] text-white shadow-[inset_0_0_0_1px_rgba(247,187,31,.3)]"}`}>
              {everyone && !mine && <p className="text-[11.5px] font-bold text-[#f7bb1f]">{name(l.from)}</p>}
              <p className="break-words">{l.text}</p>
            </div>
          );
        })}
      </div>

      <div className="flex shrink-0 flex-col gap-2 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-2.5 shadow-[inset_0_1.5px_0_rgba(247,187,31,.5)]">
        {ask && <p className="text-center text-[12.5px] font-semibold text-[#f7bb1f]">{ask}</p>}
        <div className="grid grid-cols-4 gap-2">
          {REACTIONS.map((t) => {
            const on = tags.includes(t);
            return (
              <button key={t} onClick={() => { play("tap"); onTag(t); }} aria-pressed={on} aria-label={`${t}: ${everyone || aboutYou ? "you" : name(seat)}`}
                className={`h-10 rounded-xl text-[13.5px] font-semibold ${press}`} style={pill(on, tagColour(t))}>{t}</button>
            );
          })}
        </div>
        <form className="flex h-[46px] gap-2" onSubmit={(ev) => { ev.preventDefault(); void send(); }}>
          <input value={text} onChange={(ev) => setText(ev.target.value)} maxLength={120} enterKeyHint="send" disabled={!onSend}
            placeholder={hint} aria-label={hint}
            className="min-w-0 flex-1 rounded-2xl bg-[#0a1838] px-4 text-[16px] text-white outline-none shadow-[inset_0_0_0_1.5px_rgba(247,187,31,.45)] placeholder:text-[#ffe7a659] focus:shadow-[inset_0_0_0_2px_#f7bb1f] disabled:opacity-60" />
          <button disabled={!text.trim() || busy || !onSend} aria-label="Send"
            className={`grid w-[50px] place-items-center rounded-2xl bg-gradient-to-b from-[#f7c94a] to-[#e0a020] text-[#2a1404] shadow-[inset_0_1px_0_#ffe7a6,0_3px_0_#8a5a08] ${press}`}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor"><path d="M3 20.5 21 12 3 3.5l.01 6.6L15 12 3.01 13.9z" /></svg>
          </button>
        </form>
      </div>
    </div>
  );
}
