"use client";
// THE CHAT SHEET (owner 2026-12-03: "only one chat box and 4 reactions, that's it"; "send to all or send privately —
// privately, then tap a player; if you clicked someone, privately picks them").
//   [ To all ][ Privately: Riya ]                ✕
//   [Villager][Thief][Tunga][Bhadra]   reactions said OUT LOUD about the player you tapped (your own seat: about you);
//                                     tap again = take it back. Bots read them; bots' words show as the same tags.
//   [ Message…                    ➤ ]  to the whole table, or a whisper to that player (bots included — the words are
//                                     read for them by src/rules/words.ts)
// Tapping a seat while this is open picks that player (privately). No message list: everything said pops up as a
// bubble over the speaker's seat. (No Stone dropped from the buttons, owner 2026-12-03.)
import { useState } from "react";
import { play } from "@/lib/sfx";
import type { TableView } from "@/server/game";
import { HAND_TOP } from "./layout";
import { tagColour, type Tag } from "./ProfileBox";

export const WHISPER_TOP = HAND_TOP - 118;
export const REACTIONS: Tag[] = ["Villager", "Thief", "Tunga", "Bhadra"];

const press = "transition-transform duration-150 ease-out active:scale-[.96] disabled:opacity-45";
const pill = (on: boolean, c: string) => on
  ? { background: `${c}26`, color: c, boxShadow: `inset 0 0 0 2px ${c}` }
  : { background: "linear-gradient(#0d1f4a, #061538)", color: "#ffe7a6", boxShadow: "inset 0 0 0 1px rgba(247,187,31,.45)" };
const seg = (on: boolean) => on
  ? "bg-gradient-to-b from-[#f7c94a] to-[#e0a020] text-[#2a1404] shadow-[inset_0_1px_0_#ffe7a6]"
  : "bg-[#0a1838] text-[#ffe7a6b3] shadow-[inset_0_0_0_1px_rgba(247,187,31,.35)]";

export function WhisperPanel({ view, seat, tags, onTag, priv, onPriv, onSend, onClose, aboutYou = false }: {
  /** `seat` = the player you tapped (your own seat: nobody picked yet) */
  view: TableView; seat: number;
  /** your reactions on that player now */
  tags: Tag[];
  onTag: (t: Tag) => void;
  /** privately (to `seat`) or to all */
  priv: boolean;
  onPriv: (p: boolean) => void;
  /** null = can't send yet (privately, nobody picked) */
  onSend: ((text: string) => Promise<boolean>) | null;
  onClose: () => void;
  /** answering their question: the reactions are about you */
  aboutYou?: boolean;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const picked = seat !== view.you;
  const name = view.players[seat]?.name ?? "";
  const hint = !priv ? "Message everyone" : picked ? `Whisper to ${name}` : "Tap a player";

  async function send() {
    const t = text.trim();
    if (!t || busy || !onSend) return;
    play("tap"); setBusy(true);
    const ok = await onSend(t);
    setBusy(false);
    if (ok) setText("");
  }

  return (
    <div className="tt-fade absolute inset-x-0 bottom-0 z-[7] flex flex-col gap-2.5 rounded-t-[24px] px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-16px_34px_rgba(0,0,0,.65),inset_0_1.5px_0_rgba(247,187,31,.7)]"
      style={{ background: "radial-gradient(120% 60% at 50% 0%, #0e2458 0%, #041232 45%, #020a1e 100%)" }}
      role="dialog" aria-label="Chat">
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 gap-1.5" role="radiogroup" aria-label="Send to">
          <button role="radio" aria-checked={!priv} onClick={() => { play("tap"); onPriv(false); }}
            className={`h-9 shrink-0 rounded-full px-4 text-[14px] font-semibold ${seg(!priv)} ${press}`}>To all</button>
          <button role="radio" aria-checked={priv} onClick={() => { play("tap"); onPriv(true); }}
            className={`h-9 min-w-0 truncate rounded-full px-4 text-[14px] font-semibold ${seg(priv)} ${press}`}>
            🔒 {priv && picked ? name : "Privately"}
          </button>
        </div>
        <button onClick={() => { play("tap"); onClose(); }} aria-label="Close"
          className={`grid size-9 shrink-0 place-items-center rounded-full bg-[#0a1838] text-[#f7bb1f] shadow-[inset_0_0_0_1px_rgba(247,187,31,.45)] ${press}`}>
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19" /></svg>
        </button>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {REACTIONS.map((t) => {
          const on = tags.includes(t);
          return (
            <button key={t} onClick={() => { play("tap"); onTag(t); }} aria-pressed={on} aria-label={`${t}: ${picked && !aboutYou ? name : "you"}`}
              className={`h-11 rounded-xl text-[14px] font-semibold ${press}`} style={pill(on, tagColour(t))}>{t}</button>
          );
        })}
      </div>
      <form className="flex h-[48px] shrink-0 gap-2" onSubmit={(ev) => { ev.preventDefault(); void send(); }}>
        <input value={text} onChange={(ev) => setText(ev.target.value)} maxLength={120} enterKeyHint="send" disabled={!onSend}
          placeholder={hint} aria-label={hint}
          className="min-w-0 flex-1 rounded-2xl bg-[#0a1838] px-4 text-[16px] text-white outline-none shadow-[inset_0_0_0_1.5px_rgba(247,187,31,.45)] placeholder:text-[#ffe7a659] focus:shadow-[inset_0_0_0_2px_#f7bb1f] disabled:opacity-70" />
        <button disabled={!text.trim() || busy || !onSend} aria-label="Send"
          className={`grid w-[52px] place-items-center rounded-2xl bg-gradient-to-b from-[#f7c94a] to-[#e0a020] text-[#2a1404] shadow-[inset_0_1px_0_#ffe7a6,0_4px_0_#8a5a08] ${press}`}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M3 20.5 21 12 3 3.5l.01 6.6L15 12 3.01 13.9z" /></svg>
        </button>
      </form>
    </div>
  );
}
