"use client";
// CHAT (owner 2026-12-05). The table is ALWAYS in sight; chat lives in the space of your cards:
//   · the MESSAGE LINE above your cards always shows the newest message (to everyone, a whisper or a group) — tap it
//   · a row of BUBBLES: one per private chat (a person) or group chat (👥), newest first, red = unread
//   · a chat opens as a PANEL over your cards only: messages, the 4 reactions (a person: about them · everyone: about
//     you · groups: none), the type box. ✕ or a tap on the table closes it.
//   · your OWN seat = "Say to everyone" or "Make a group"; a person's chat has 👥+ to make a group with them.
//   · groups work like whispers: only members read the words, the table sees 👥 on the members' seats.
// Bots read the words (src/rules/words.ts).
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { play } from "@/lib/sfx";
import { CHAT_MAX, typingText } from "@/lib/chatText";
import type { Talk } from "@/rules/game";
import type { TableView } from "@/server/game";
import { H, HAND_TOP } from "./layout";
import { tagColour, type Tag } from "./ProfileBox";
import { CARD } from "@/lib/cards";
import type { Card } from "@/rules/game";

export const REACTIONS: Tag[] = ["Villager", "Thief", "Tunga", "Bhadra"];
export const GROUP_MAX = 5; // other players in a group

/** a chat: "all" (everyone) · "p:3" (you and seat 3) · "g:0,3,8" (a group, every member incl. you, sorted) */
export type ChatKey = string;
export const personKey = (s: number): ChatKey => `p:${s}`;
export const groupKey = (seats: number[]): ChatKey => `g:${[...new Set(seats)].sort((a, b) => a - b).join(",")}`;
export const personOf = (k: ChatKey) => (k.startsWith("p:") ? Number(k.slice(2)) : null);
export const membersOf = (k: ChatKey) => (k.startsWith("g:") ? k.slice(2).split(",").map(Number) : []);

type Ev = TableView["events"][number];
type D = { seat?: number; to?: number; group?: number[]; talk?: Talk };

/** which of YOUR chats an event belongs to (null = not a chat line you can read) */
export function keyOf(e: Ev, you: number): ChatKey | null {
  const d = (e.data ?? {}) as D;
  if (typeof d.seat !== "number" || !e.msg) return null;
  // (owner 2026-12-06: "there's no everyone bubble") a to-all message lands in YOUR chat with the one who said it;
  // your own to-all lines live under "all" (your seat → Say to everyone) and show in your chats too (chatLines)
  if (e.type === "say" || e.type === "chat") return d.seat === you ? "all" : personKey(d.seat);
  if (e.type !== "whisper") return null;
  if (Array.isArray(d.group)) return d.group.includes(you) ? groupKey(d.group) : null;
  if (d.seat === you && typeof d.to === "number") return personKey(d.to);
  if (d.to === you) return personKey(d.seat);
  return null;
}

const textOf = (e: Ev) => {
  if (e.type !== "say" && e.type !== "chat") return e.msg;
  const i = e.msg.indexOf(":");
  return i >= 0 ? e.msg.slice(i + 1).trim() : e.msg;
};

export type Line = { n: number; from: number; text: string; key: ChatKey; ask?: Talk; table?: true; toAll?: true };

/** (owner 2026-12-06) what happened at the table, as one plain line — the grey lines in every chat and the centre box.
 *  Public events only (everyone saw them); null = not a table moment. */
export const TABLE_MOMENTS = new Set(["play", "pass", "out", "teer_kaman", "dal_badal", "round", "tie", "gift"]);
export function tableLine(e: Ev, names: string[]): string | null {
  // only what the WHOLE table was told: a private result (Talashi cards, Kundli role, ...) never becomes a grey line
  if (!TABLE_MOMENTS.has(e.type) || e.to !== "all") return null;
  const d = (e.data ?? {}) as { seat?: number; target?: number; card?: Card };
  const who = typeof d.seat === "number" ? names[d.seat] ?? "" : "";
  if (e.type === "play" && d.card) return `${who} played ${CARD[d.card]?.name ?? d.card}${typeof d.target === "number" ? ` on ${names[d.target]}` : ""}`;
  if (e.type === "pass") { const m = /passes (\d+) cards/.exec(e.msg); return `${who} passed ${m?.[1] ?? 3}`; }
  if (e.type === "teer_kaman") return e.msg.replace(" shoots at ", " shot at ").replace(/: HIT\.?$/, " — hit").replace(/: MISS\.?$/, " — miss");
  if (e.type === "dal_badal") return e.msg.replace(/^(.*?) plays Dal Badal — /, "Dal Badal — ").replace(/\.$/, "");
  return e.msg.replace(/\.$/, "");
}

export function chatLines(view: TableView, key: ChatKey): Line[] {
  const out: Line[] = [];
  const names = view.players.map((_, i) => short(view, i));
  for (const e of view.events) {
    // (owner 2026-12-06) every table moment shows in every chat as a small grey line; it never counts as unread
    const t = key !== "all" ? tableLine(e, names) : null;
    if (t) { out.push({ n: e.n, from: -1, text: t, key, table: true }); continue; }
    const k = keyOf(e, view.you);
    const toAll = e.type === "say" || e.type === "chat";
    // your own to-all words belong to every conversation you have (everyone heard them)
    if (k !== key && !(k === "all" && key !== "all" && toAll)) continue;
    const d = e.data as D;
    out.push({ n: e.n, from: d.seat!, text: textOf(e), key, ask: d.talk?.t === "ask" ? d.talk : undefined, ...(toAll ? { toAll: true as const } : {}) });
  }
  return out; // (owner 2026-12-05) each chat keeps its whole history for the game
}

/** the newest chat line you can read, from anyone (yours too) */
export function latestLine(view: TableView): Line | null {
  for (let i = view.events.length - 1; i >= 0; i--) {
    const e = view.events[i], key = keyOf(e, view.you);
    if (!key) continue;
    const d = e.data as D;
    return { n: e.n, from: d.seat!, text: textOf(e), key, ask: d.talk?.t === "ask" ? d.talk : undefined };
  }
  return null;
}

/** unread per chat: lines by OTHERS after `readTo[key]` (before you opened it: after `since`, when you sat down) */
export function unreadCounts(view: TableView, readTo: Record<ChatKey, number>, since: number, openNow: ChatKey | null) {
  const out: Record<ChatKey, number> = {};
  for (const e of view.events) {
    const key = keyOf(e, view.you);
    if (!key || key === openNow || (e.data as D).seat === view.you || e.n <= (readTo[key] ?? since)) continue;
    out[key] = (out[key] ?? 0) + 1;
  }
  return out;
}

/** the bubbles: every private / group chat with a line in it, plus chats you opened (`extra`), newest first */
export function chatList(view: TableView, extra: ChatKey[] = []): ChatKey[] {
  const last: Record<ChatKey, number> = {};
  for (const e of view.events) { const k = keyOf(e, view.you); if (k && k !== "all") last[k] = e.n; }
  for (const k of extra) if (!(k in last)) last[k] = Infinity;
  return Object.keys(last).sort((a, b) => last[b] - last[a]);
}

const short = (view: TableView, s: number) => (view.players[s]?.name ?? "").replace(/\s*🤖/u, "");
export function chatTitle(view: TableView, key: ChatKey): string {
  if (key === "all") return "📢 Everyone";
  const p = personOf(key);
  if (p !== null) return `🔒 ${short(view, p)}`;
  return `👥 ${membersOf(key).filter((s) => s !== view.you).map((s) => short(view, s)).join(", ")}`;
}

/** how far the phone keyboard covers the bottom of the table, in table units (0 = no keyboard) */
function subscribeVV(cb: () => void) {
  const vv = window.visualViewport;
  vv?.addEventListener("resize", cb); vv?.addEventListener("scroll", cb); window.addEventListener("resize", cb);
  return () => { vv?.removeEventListener("resize", cb); vv?.removeEventListener("scroll", cb); window.removeEventListener("resize", cb); };
}
function keyboardCover() {
  const vv = window.visualViewport;
  if (!vv) return 0;
  return Math.max(0, Math.round(window.innerHeight - (vv.height + vv.offsetTop)));
}
export function useKeyboardLift(scale: number) {
  const px = useSyncExternalStore(subscribeVV, keyboardCover, () => 0);
  if (!px || typeof window === "undefined") return 0;
  // the table is centred: its bottom edge sits (innerHeight - H*scale)/2 above the screen's bottom
  const gap = Math.max(0, (window.innerHeight - H * scale) / 2);
  return Math.max(0, (px - gap) / scale);
}

const press = "transition-transform duration-150 ease-out active:scale-[.96] disabled:opacity-45";
const pill = (on: boolean, c: string) => on
  ? { background: `${c}26`, color: c, boxShadow: `inset 0 0 0 2px ${c}` }
  : { background: "linear-gradient(#0d1f4a, #061538)", color: "#ffe7a6", boxShadow: "inset 0 0 0 1px rgba(247,187,31,.45)" };
const gold = "bg-gradient-to-b from-[#f7c94a] to-[#e0a020] text-[#2a1404] shadow-[inset_0_1px_0_#ffe7a6,0_3px_0_#8a5a08]";
const PANEL_TOP = HAND_TOP - 26;
const panelBg = { background: "linear-gradient(#0c245a, #020c22)" };

function X({ onClose }: { onClose: () => void }) {
  return (
    <button onClick={() => { play("tap"); onClose(); }} aria-label="Close"
      className={`grid size-9 shrink-0 place-items-center rounded-full bg-[#0a1838] text-[#f7bb1f] shadow-[inset_0_0_0_1px_rgba(247,187,31,.45)] ${press}`}>
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19" /></svg>
    </button>
  );
}

/** the panel frame: over your cards only, the table above stays in sight; rises above the phone keyboard */
function Panel({ lift, label, children, onClose }: { lift: number; label: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <>
      {/* a tap on the table closes it (the table stays visible, not dimmed) */}
      <div className="absolute inset-0 z-[11]" onClick={() => { play("tap"); onClose(); }} aria-hidden />
      <div role="dialog" aria-label={label}
        className="tt-fade absolute inset-x-2 z-[12] flex flex-col gap-2 rounded-t-[22px] rounded-b-[14px] px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-12px_30px_rgba(0,0,0,.6),inset_0_0_0_1.5px_rgba(247,187,31,.75)]"
        style={{ ...panelBg, top: Math.max(120, PANEL_TOP - lift), bottom: 6 + lift }}>
        {children}
      </div>
    </>
  );
}

/** THE MESSAGE LINE: the newest message, always in sight above your cards; tap = open that chat */
export function MessageLine({ view, line, unread, forYou, onTap }: {
  view: TableView; line: Line | null; unread: number; forYou: boolean; onTap: () => void;
}) {
  if (!line) return null;
  const who = line.from === view.you ? "You" : short(view, line.from);
  const where = line.key === "all" ? "" : line.key.startsWith("p:") ? "🔒 " : "👥 ";
  return (
    <button onClick={() => { play("tap"); onTap(); }} aria-label={`Newest message: ${who}: ${line.text}. Open the chat`}
      className="flex h-6 w-full items-center gap-1.5 px-4 text-left text-[12.5px] leading-none active:opacity-70">
      <span className="min-w-0 flex-1 truncate [text-shadow:0_1px_3px_#000]">
        <span className={forYou ? "font-bold text-[#f7bb1f]" : "font-semibold text-[#ffe7a6]"}>{where}{who}: </span>
        <span className={forYou ? "font-semibold text-[#f7bb1f]" : "text-white/90"}>{line.text}</span>
      </span>
      {unread > 0 && <span className="grid h-[16px] min-w-[16px] place-items-center rounded-full bg-[#e8434b] px-1 text-[10.5px] font-bold text-white">{unread}</span>}
      <span className="text-[#f7bb1f]">›</span>
    </button>
  );
}

/** a player's initials for a round bubble: "Babu Rao" → BR, "Kabir" → KA; 3 letters when two players would clash */
export function initials(names: string[], seat: number): string {
  const of = (n: string, len: number) => {
    const w = n.replace(/\s*🤖/u, "").trim().split(/\s+/).filter(Boolean);
    return (w.length > 1 && len === 2 ? w[0][0] + w[1][0] : w.join("").slice(0, len)).toUpperCase();
  };
  const two = of(names[seat] ?? "", 2);
  const clash = names.some((n, i) => i !== seat && of(n, 2) === two);
  return clash ? of(names[seat] ?? "", 3) : two;
}

/** THE BUBBLES (owner 2026-12-06: round, bigger, initials): one per private or group chat, newest first */
export function ChatBubbles({ view, keys, unread, onOpen }: {
  view: TableView; keys: ChatKey[]; unread: Record<ChatKey, number>; onOpen: (k: ChatKey) => void;
}) {
  if (!keys.length) return null;
  const names = view.players.map((p) => p.name);
  return (
    <div className="no-scrollbar flex gap-2.5 overflow-x-auto px-3 pb-1 pt-1" role="toolbar" aria-label="Chats">
      {keys.map((k) => {
        const p = personOf(k);
        const label = p !== null ? initials(names, p) : membersOf(k).filter((s) => s !== view.you).slice(0, 3).map((s) => initials(names, s)[0]).join("·");
        const dim = p !== null && !view.players[p]?.alive;
        return (
          <button key={k} onClick={() => { play("tap"); onOpen(k); }} aria-label={`${chatTitle(view, k)}${unread[k] ? `, ${unread[k]} new` : ""}`}
            className="relative grid size-11 shrink-0 place-items-center rounded-full font-bold text-[#ffe7a6] shadow-[inset_0_0_0_2px_rgba(247,187,31,.75),0_4px_10px_rgba(0,0,0,.5)] transition-transform active:scale-95"
            style={{ background: p === null ? "linear-gradient(#3a2a08, #241804)" : "linear-gradient(#0d1f4a, #061538)", opacity: dim ? 0.55 : 1 }}>
            {p === null
              ? <span className="flex flex-col items-center leading-none"><span className="text-[11px]">👥</span><span className="mt-0.5 text-[12px]">{label}</span></span>
              : <span className={label.length > 2 ? "text-[13px]" : "text-[16px]"}>{label}</span>}
            {(unread[k] ?? 0) > 0 && <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#e8434b] px-1 text-[11px] font-bold leading-none text-white shadow-[0_0_0_2px_#061538]">{unread[k]}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** ONE CHAT (a person, a group, or everyone) */
export function ChatPanel({ view, chat, lift, tags, onTag, onSend, onClose, onMore = null, onGroup = null, ask = null, draft, setDraft }: {
  view: TableView; chat: ChatKey; lift: number;
  /** your reactions now (person: on them · everyone / answering: on you); null = no reactions (groups) */
  tags: Tag[] | null;
  onTag: (t: Tag) => void;
  /** null = you can't send here (you or they are out) */
  onSend: ((text: string) => Promise<boolean>) | null;
  onClose: () => void;
  onMore?: (() => void) | null;
  /** 👥+ : make a group starting with this person */
  onGroup?: (() => void) | null;
  ask?: string | null;
  draft: string; setDraft: (t: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const you = view.you;
  const lines = chatLines(view, chat);
  const list = useRef<HTMLDivElement>(null);
  const last = lines.at(-1)?.n ?? -1;
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [last, lift]);
  const group = chat.startsWith("g:");
  const hint = !onSend ? "Out of the game — read only" : chat === "all" ? "Say to everyone…" : group ? "Message the group…" : `Whisper to ${short(view, personOf(chat)!)}…`;

  async function send() {
    const t = draft.trim();
    if (!t || busy || !onSend) return;
    play("tap"); setBusy(true);
    const ok = await onSend(t);
    setBusy(false);
    if (ok) setDraft("");
  }

  return (
    <Panel lift={lift} label={chatTitle(view, chat)} onClose={onClose}>
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate font-[family-name:var(--font-cinzel)] text-[15px] font-bold tracking-[1px] text-[#f7bb1f]">{chatTitle(view, chat)}</p>
        {onMore && <button onClick={() => { play("tap"); onMore(); }} className="h-9 shrink-0 px-1 text-[11px] text-[#ffe7a68c] active:underline">Mute · Report</button>}
        {onGroup && <button onClick={() => { play("tap"); onGroup(); }} aria-label={chat.startsWith("g:") ? "Add members (a new group)" : "Make a group with them"}
          className={`h-9 shrink-0 rounded-full bg-[#0a1838] px-3 text-[13px] font-semibold text-[#ffe7a6] shadow-[inset_0_0_0_1px_rgba(247,187,31,.45)] ${press}`}>👥+</button>}
        <X onClose={onClose} />
      </div>
      <div ref={list} className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto rounded-xl bg-[#020a1e]/60 px-2 py-2">
        {!lines.some((l) => !l.table) && <p className="m-auto text-[12.5px] text-[#ffe7a666]">{chat === "all" ? "Nothing said yet" : "No messages yet"}</p>}
        {lines.map((l) => {
          if (l.table) return (
            <div key={l.n} className="flex items-center gap-2 py-0.5 text-[11.5px] leading-tight text-white/45">
              <span className="h-px flex-1 bg-white/15" /><span className="max-w-[85%] text-center">{l.text}</span><span className="h-px flex-1 bg-white/15" />
            </div>
          );
          const mine = l.from === you;
          return (
            <div key={l.n} className={`max-w-[80%] rounded-2xl px-3 py-1.5 text-[13.5px] leading-snug ${mine
              ? "self-end rounded-br-md bg-gradient-to-b from-[#f7c94a] to-[#e0a020] text-[#2a1404]"
              : "self-start rounded-bl-md bg-[#0d1f4a] text-white shadow-[inset_0_0_0_1px_rgba(247,187,31,.3)]"}`}>
              {!mine && chat !== `p:${l.from}` && <p className="text-[11px] font-bold text-[#f7bb1f]">{short(view, l.from)}</p>}
              {l.toAll && chat !== "all" && <p className={`text-[10.5px] font-semibold ${mine ? "text-[#2a1404]/70" : "text-[#ffe7a6]/70"}`}>📢 to all</p>}
              <p className="break-words">{l.text}</p>
            </div>
          );
        })}
      </div>
      {ask && <p className="text-center text-[12px] font-semibold text-[#f7bb1f]">{ask}</p>}
      {tags && (
        <div className="grid grid-cols-4 gap-1.5">
          {REACTIONS.map((t) => {
            const on = tags.includes(t);
            const about = chat === "all" || ask ? "you" : short(view, personOf(chat)!);
            return (
              <button key={t} onClick={() => { play("tap"); onTag(t); }} aria-pressed={on} aria-label={`${t}: ${about}`}
                className={`h-9 rounded-xl text-[13px] font-semibold ${press}`} style={pill(on, tagColour(t))}>{t}</button>
            );
          })}
        </div>
      )}
      <form className="flex h-[44px] shrink-0 gap-2" onSubmit={(ev) => { ev.preventDefault(); void send(); }}>
        <input value={draft} onChange={(ev) => setDraft(typingText(ev.target.value))} maxLength={CHAT_MAX} enterKeyHint="send" disabled={!onSend}
          placeholder={hint} aria-label={hint}
          className="min-w-0 flex-1 rounded-xl bg-[#0a1838] px-3 text-[16px] text-white outline-none shadow-[inset_0_0_0_1.5px_rgba(247,187,31,.45)] placeholder:text-[#ffe7a659] focus:shadow-[inset_0_0_0_2px_#f7bb1f] disabled:opacity-60" />
        <button disabled={!draft.trim() || busy || !onSend} aria-label="Send" className={`grid w-[48px] place-items-center rounded-xl ${gold} ${press}`}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M3 20.5 21 12 3 3.5l.01 6.6L15 12 3.01 13.9z" /></svg>
        </button>
      </form>
    </Panel>
  );
}

/** YOUR OWN SEAT: say to everyone, or make a group; the reactions are about you */
export function SelfPanel({ lift, tags, onTag, onEveryone, onGroup, onClose, canGroup }: {
  lift: number; tags: Tag[]; onTag: (t: Tag) => void; onEveryone: () => void; onGroup: () => void; onClose: () => void; canGroup: boolean;
}) {
  return (
    <Panel lift={lift} label="You" onClose={onClose}>
      <div className="flex items-center">
        <p className="flex-1 font-[family-name:var(--font-cinzel)] text-[15px] font-bold tracking-[1.5px] text-[#f7bb1f]">YOU</p>
        <X onClose={onClose} />
      </div>
      <div className="flex flex-1 flex-col justify-center gap-2">
        <button onClick={() => { play("tap"); onEveryone(); }} className={`h-12 rounded-2xl text-[16px] font-bold ${gold} ${press}`}>📢 Say to everyone</button>
        <button onClick={() => { play("tap"); onGroup(); }} disabled={!canGroup}
          className={`h-12 rounded-2xl bg-[#0a1838] text-[16px] font-bold text-[#ffe7a6] shadow-[inset_0_0_0_1.5px_rgba(247,187,31,.6)] ${press}`}>👥 Make a group</button>
      </div>
      <p className="text-center text-[11px] text-[#ffe7a68c]">Tell everyone about you</p>
      <div className="grid grid-cols-4 gap-1.5">
        {REACTIONS.map((t) => (
          <button key={t} onClick={() => { play("tap"); onTag(t); }} aria-pressed={tags.includes(t)} aria-label={`${t}: you`}
            className={`h-9 rounded-xl text-[13px] font-semibold ${press}`} style={pill(tags.includes(t), tagColour(t))}>{t}</button>
        ))}
      </div>
    </Panel>
  );
}

/** MAKING A GROUP (owner 2026-12-05: "a button saying Add members, then a prompt to tap members to add"):
 *  step 1 — the New group panel: who is in it, [+ Add members], [Start group chat]
 *  step 2 — Add members: a small prompt at the bottom, the table free to tap (picked seats glow), [Done] */
export function GroupPickPanel({ view, picked, tapping, onAdd, onDone, onStart, onClose }: {
  view: TableView; picked: number[]; tapping: boolean;
  onAdd: () => void; onDone: () => void; onStart: () => void; onClose: () => void;
}) {
  const names = picked.map((s) => short(view, s));
  const ok = picked.length >= 2 && picked.length <= GROUP_MAX;
  const frame = "tt-fade absolute inset-x-2 bottom-1.5 z-[12] flex flex-col gap-2 rounded-[18px] px-3 pb-[max(10px,env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-12px_30px_rgba(0,0,0,.6),inset_0_0_0_1.5px_rgba(247,187,31,.75)]";
  if (tapping) return (
    <div role="dialog" aria-label="Add members" className={frame} style={panelBg}>
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 text-[15px] font-bold text-[#f7bb1f]">Tap players to add</p>
        <button onClick={() => { play("tap"); onDone(); }} className={`h-10 shrink-0 rounded-xl px-5 text-[15px] font-bold ${gold} ${press}`}>Done</button>
      </div>
      <p className="truncate text-[13px] text-white/90">{names.length ? names.join(", ") : <span className="text-[#ffe7a68c]">Nobody yet · tap again to remove</span>}</p>
      {picked.length > GROUP_MAX && <p className="text-[11.5px] font-semibold text-[#ff8a7a]">At most {GROUP_MAX} players</p>}
    </div>
  );
  return (
    <>
      <div className="absolute inset-0 z-[11]" onClick={() => { play("tap"); onClose(); }} aria-hidden />
      <div role="dialog" aria-label="New group" className={frame} style={{ ...panelBg, top: PANEL_TOP }}>
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 truncate font-[family-name:var(--font-cinzel)] text-[15px] font-bold tracking-[1px] text-[#f7bb1f]">👥 New group</p>
          <X onClose={onClose} />
        </div>
        <div className="flex flex-1 flex-col items-center justify-center gap-1 rounded-xl bg-[#020a1e]/60 px-3">
          <p className="text-center text-[14px] leading-snug text-white">{names.length ? `You, ${names.join(", ")}` : "Only you so far"}</p>
          <p className="text-[11.5px] text-[#ffe7a68c]">{picked.length > GROUP_MAX ? `At most ${GROUP_MAX} players` : "2 to 5 players"}</p>
        </div>
        <button onClick={() => { play("tap"); onAdd(); }}
          className={`h-11 rounded-2xl bg-[#0a1838] text-[15px] font-bold text-[#ffe7a6] shadow-[inset_0_0_0_1.5px_rgba(247,187,31,.6)] ${press}`}>+ Add members</button>
        <button onClick={() => { play("tap"); onStart(); }} disabled={!ok} className={`h-12 rounded-2xl text-[16px] font-bold ${gold} ${press}`}>Start group chat</button>
      </div>
    </>
  );
}
