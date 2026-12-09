"use client";
// CHAT (owner 2026-12-07: "every person's chat is basically their notebook"). A player's chat is your FILE on that
// player, plain lines (no WhatsApp bubbles or pictures) — what they did each round ("Round 1 · Passed 3 cards"), what anyone ANNOUNCED about them,
// what they announced, what they whispered to you, and what only you saw about them (your Kundli, Talashi, ...). So you
// can check a claim against what they said. No times, no emoji, no quick buttons: type, or fill the box from the two
// dropdowns ("Raju is [role]", "has [Stone]").
//   · the dropdowns are in Announce only (owner 2026-12-07: a private chat talks TO them)
//   · tap a seat → Chat (only they read it) or Announce (everyone reads it, in their chat with that player)
//   · your own seat → Announce (about you) or Group
//   · the table stays on top, shrunk in place (Table.tsx); the keyboard never pushes the chat into the table
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { play } from "@/lib/sfx";
import { CHAT_MAX, typingText } from "@/lib/chatText";
import { seatColour } from "@/lib/seats";
import type { Talk } from "@/rules/game";
import type { TableView } from "@/server/game";
import { H } from "./layout";
import { CARD } from "@/lib/cards";
import type { Card } from "@/rules/game";

export const GROUP_MAX = 5; // other players in a group

/** a chat: "me" (your own file: your announcements) · "p:3" (you and seat 3) · "g:0,3,8" (a group, every member incl. you) */
export type ChatKey = string;
export const SELF: ChatKey = "me";
export const personKey = (s: number): ChatKey => `p:${s}`;
export const groupKey = (seats: number[]): ChatKey => `g:${[...new Set(seats)].sort((a, b) => a - b).join(",")}`;
export const personOf = (k: ChatKey) => (k.startsWith("p:") ? Number(k.slice(2)) : null);
export const membersOf = (k: ChatKey) => (k.startsWith("g:") ? k.slice(2).split(",").map(Number) : []);

type Ev = TableView["events"][number];
type D = { seat?: number; to?: number; group?: number[]; talk?: Talk; about?: number; target?: number; for?: number | null; from?: number; targets?: number[]; card?: Card; cards?: Card[]; role?: string; roles?: string[]; hit?: boolean; auto?: boolean; changed?: boolean };

/** said to everyone: an announcement, a bot's out-loud talk, an old to-all line */
const LOUD = new Set(["announce", "say", "chat"]);
/** who an out-loud line is about (null = nobody in particular) */
export function aboutOf(e: Ev): number | null {
  const d = (e.data ?? {}) as D;
  if (typeof d.about === "number") return d.about;
  const k = d.talk as { t?: string; target?: number } | undefined;
  if (k && typeof k.target === "number") return k.target;
  if (k?.t === "claim" && typeof d.seat === "number") return d.seat;
  return null;
}

/** which chat an event makes a bubble with a NEW count in (null = none): whispers to you, others' out-loud lines, and
 *  (owner 2026-12-08 "Raju played Kundli → Raju's bubble lights up, then his claim lights it again") every move a player makes */
export function keyOf(e: Ev, you: number, moves = true): ChatKey | null {
  const d = (e.data ?? {}) as D;
  if (typeof d.seat !== "number" || !e.msg) return null;
  if (moves && d.seat !== you) {
    const m = moveOf(e, () => "");
    // a whisper you are in is already its own words in the chat: its "whispered to" line doesn't count
    const mine = e.type === "whisper_seen" && (d.to === you || (Array.isArray(d.group) && d.group.includes(you)));
    if (m && !mine) return personKey(m.actor);
  }
  if (LOUD.has(e.type)) return d.seat === you ? SELF : personKey(d.seat);
  if (e.type !== "whisper") return null;
  if (Array.isArray(d.group)) return d.group.includes(you) ? groupKey(d.group) : null;
  if (d.seat === you && typeof d.to === "number") return personKey(d.to);
  if (d.to === you) return personKey(d.seat);
  return null;
}

const noBot = (t: string) => t.replace(/\s*🤖/gu, ""); // (owner 2026-12-07) chat is text only
const textOf = (e: Ev) => {
  if (e.type !== "say" && e.type !== "chat") return noBot(e.msg);
  const i = e.msg.indexOf(":");
  return noBot(i >= 0 ? e.msg.slice(i + 1).trim() : e.msg);
};
const cn = (c: Card) => CARD[c]?.name ?? c;
const list = (cs: Card[]) => (cs.length ? cs.map(cn).join(", ") : "nothing");
const STONES = new Set<Card>(["TUNGA_STONE", "BHADRA_STONE"]);

export type Kind = "talk" | "move" | "announce" | "secret";
/** a notebook line (owner 2026-12-07): `lead` in the speaker's colour, then `text`, the round at the end —
 *  "Raju passed 3 cards R1", "Raju says: I am Kisaan R1", "Moon claims: Raju is Daku R2", "Only you saw: ... R2" */
export type Line = { n: number; from: number; lead: string; text: string; round: number; key: ChatKey; kind: Kind; ask?: Talk };

/** a public move, told from the one who made it ("Played Kundli on Moon"); the seats it is about; null = not a move */
export function moveOf(e: Ev, name: (s: number) => string): { actor: number; seats: number[]; text: string } | null {
  if (e.to !== "all") return null;
  const d = (e.data ?? {}) as D;
  if (typeof d.seat !== "number") return null;
  const a = d.seat;
  switch (e.type) {
    // (owner 2026-12-08 "Moon played Kundli on Raju, Moon says I'm Kisaan") a move is one plain sentence after the name
    case "play": return d.card ? { actor: a, seats: [a, ...(typeof d.target === "number" ? [d.target] : [])], text: `played ${cn(d.card)}${typeof d.target === "number" ? ` on ${name(d.target)}` : ""}` } : null;
    case "pass": { if (d.auto) return null; return { actor: a, seats: [a], text: "passed" }; }
    case "teer_kaman": return { actor: a, seats: [a, d.target!], text: `played Teer Kaman on ${name(d.target!)}, guessed ${(d.roles ?? []).join(" or ")}: ${d.hit ? "hit" : "missed"}` };
    case "dal_badal": return { actor: a, seats: [a, ...(d.targets ?? [])], text: `played Dal Badal, showed ${d.role}, swapped with ${(d.targets ?? []).map(name).join(" and ")}` };
    case "ballot": return { actor: a, seats: [a, ...(typeof d.for === "number" ? [d.for] : [])], text: `voted ${typeof d.for === "number" ? name(d.for) : "nobody"}` };
    case "out": return { actor: a, seats: [a], text: /voted out/.test(e.msg) ? "was voted out" : "is out" };
    case "gift": return { actor: a, seats: [a, d.to!], text: `gave the vote to ${name(d.to!)}` };
    // (owner 2026-12-07: "every action ... must be visible on his chat") the table sees THAT they whispered
    case "whisper_seen": {
      const others = Array.isArray(d.group) ? d.group.filter((x) => x !== a) : typeof d.to === "number" ? [d.to] : [];
      return { actor: a, seats: [a, ...others], text: `whispered to ${others.map(name).join(", ")}` };
    }
    default: return null;
  }
}

/** what only YOU saw, as a line, and the player it is about */
function secretOf(e: Ev, name: (s: number) => string): { seat: number; text: string } | null {
  if (e.to === "all") return null;
  const d = (e.data ?? {}) as D;
  switch (e.type) {
    case "talashi": return { seat: d.target!, text: `${name(d.target!)} holds ${list(d.cards ?? [])}` };
    case "kundli": case "teer_kaman_shown": return { seat: d.target!, text: `${name(d.target!)} is ${d.role}` };
    case "stole": return { seat: d.target!, text: `You took ${list(d.cards ?? [])} from ${name(d.target!)}` };
    case "robbed": return typeof d.from === "number" ? { seat: d.from, text: `${name(d.from)} took your ${list(d.cards ?? [])}` } : null;
    case "gave": { const st = (d.cards ?? []).filter((c) => STONES.has(c)); return st.length && typeof d.to === "number" ? { seat: d.to, text: `You passed ${list(st)} to ${name(d.to)}` } : null; }
    case "bhukamp_got": return typeof d.from === "number" ? { seat: d.from, text: `${name(d.from)} passed you ${cn(d.card!)}` } : null;
    default: return null;
  }
}

/** THE FILE: every line of one chat, oldest first, the whole game.
 *  (owner 2026-12-08 "less text, bigger words") the name then the words ("Raju: I am Kisaan"), moves in a few words with no
 *  name when they are this player's own, a line said again is not shown again. */
export function chatLines(view: TableView, key: ChatKey): Line[] {
  const you = view.you;
  const name = (s: number) => (s === you ? "you" : short(view, s));
  const Name = (s: number) => (s === you ? "You" : short(view, s));
  const p = key === SELF ? you : personOf(key);
  const out: Line[] = [];
  const said = new Set<string>();
  let round = 1, seenRound = false;
  const add = (l: Omit<Line, "key" | "round">) => {
    if (l.kind !== "move") { const k = `${l.from}|${l.text.toLowerCase()}`; if (said.has(k)) return; said.add(k); }
    out.push({ ...l, key, round });
  };
  for (const e of view.events) {
    const d = (e.data ?? {}) as D;
    if (e.type === "round") { if (seenRound) round++; seenRound = true; continue; }
    // a whisper you are in is already in the notebook as words: skip its "whispered to" line
    if (e.type === "whisper_seen" && (d.seat === you || d.to === you || (Array.isArray(d.group) && d.group.includes(you)))) continue;
    if (p !== null) {
      const m = moveOf(e, name);
      if (m) { if (m.seats.includes(p)) add({ n: e.n, from: m.actor, lead: Name(m.actor), text: m.text, kind: "move" }); continue; }
      const sec = key === SELF ? null : secretOf(e, name);
      if (sec) { if (sec.seat === p) add({ n: e.n, from: you, lead: "You saw:", text: sec.text, kind: "secret" }); continue; }
      if (LOUD.has(e.type) && typeof d.seat === "number" && e.msg) {
        if (d.seat === p || aboutOf(e) === p)
          add({ n: e.n, from: d.seat, lead: d.seat === you ? "You say:" : `${Name(d.seat)} says:`, text: textOf(e), kind: "announce", ask: d.talk?.t === "ask" ? d.talk : undefined });
        continue;
      }
    }
    if (e.type === "whisper" && key !== SELF && keyOf(e, you) === key)
      add({ n: e.n, from: d.seat!, lead: d.seat === you ? "You say:" : `${Name(d.seat!)} says:`, text: noBot(e.msg), kind: "talk", ask: d.talk?.t === "ask" ? d.talk : undefined });
  }
  return out;
}

/** unread per chat: lines by OTHERS after `readTo[key]` (before you opened it: after `since`, when you sat down) */
/** (owner 2026-12-09 "tons and tons of notifications… limit the overdose") a badge only for what is FOR you: a whisper
 *  to you (or a group you're in), and words said out loud ABOUT you (accused, asked, your Stone named). Every other
 *  move and line still goes in the chat, quietly — the seat chips and the centre already show them. */
export function forYou(e: Ev, you: number): boolean {
  const d = (e.data ?? {}) as D & { about?: number; talk?: { target?: number }; talks?: { target?: number }[]; target?: number; for?: number | null; targets?: number[] };
  if (d.seat === you) return false;
  // (owner 2026-12-09 "updates related to the person") a move that touches YOU counts too: a card played on you,
  // a vote against you, your role swapped by Dal Badal, an extra vote given to you
  if (e.type === "play" || e.type === "teer_kaman") return d.target === you;
  if (e.type === "ballot") return d.for === you;
  if (e.type === "dal_badal") return Array.isArray(d.targets) && d.targets.includes(you);
  if (e.type === "gift") return d.to === you;
  if (e.type === "heard") return Array.isArray(d.talks) && d.talks.some((t) => t.target === you);
  if (e.type === "whisper") return d.to === you || (Array.isArray(d.group) && d.group.includes(you));
  if (e.type === "announce") return d.about === you;
  if (e.type === "say") return d.talk?.target === you;
  return false;
}

/** (owner 2026-12-09) the GOLD DOT: something new on that person since you last opened their file (any move, any line)
 *  — no number, so updates show without the overload; the red number stays for what is for you */
export function newsOf(view: TableView, readTo: Record<ChatKey, number>, since: number, openNow: ChatKey | null): Set<ChatKey> {
  const out = new Set<ChatKey>();
  for (const e of view.events) {
    const key = keyOf(e, view.you, true);
    if (!key || key === SELF || key === openNow || (e.data as D).seat === view.you || e.n <= (readTo[key] ?? since)) continue;
    out.add(key);
  }
  return out;
}

export function unreadCounts(view: TableView, readTo: Record<ChatKey, number>, since: number, openNow: ChatKey | null, moves = true) {
  const out: Record<ChatKey, number> = {};
  for (const e of view.events) {
    if (!forYou(e, view.you)) continue;
    const key = keyOf(e, view.you, moves);
    if (!key || key === SELF || key === openNow || (e.data as D).seat === view.you || e.n <= (readTo[key] ?? since)) continue;
    out[key] = (out[key] ?? 0) + 1;
  }
  return out;
}

/** the bubbles: every private / group chat with a line in it, plus chats you opened (`extra`), newest first */
export function chatList(view: TableView, extra: ChatKey[] = []): ChatKey[] {
  const last: Record<ChatKey, number> = {};
  for (const e of view.events) { const k = keyOf(e, view.you); if (k && k !== SELF) last[k] = e.n; }
  for (const k of extra) if (k !== SELF && !(k in last)) last[k] = Infinity;
  return Object.keys(last).sort((a, b) => last[b] - last[a]);
}

/** ANNOUNCED ON THE SEAT (owner 2026-12-07): a role or Stone said out loud about a player, with who said it — each
 *  speaker's newest claim of each kind. A lie looks the same as the truth. */
/** THE 3-SLOT SEAT (owner 2026-12-10): under every seat, always in the same place —
 *  1. the last action (Table's `doing`), 2. ROLE, 3. STONE. Each slot shows only the NEWEST thing said or shown;
 *  the one it replaced stays struck through beside it when they clash, so a lie shows. `sure` = confirmed (a Teer
 *  Kaman HIT for the role; for the Stone, your own knowledge — Seats adds it from your notes). */
export interface Slot { now?: string; was?: string; sure?: boolean }
export interface Slots { role?: Slot; stone?: Slot }
const NOT = "Not ";
function roleSlot(h: string[]): Slot | undefined {
  if (!h.length) return undefined;
  const pos = h.filter((x) => !x.startsWith("=") && !x.startsWith(NOT));
  const conf = [...h].reverse().find((x) => x.startsWith("="));
  if (conf) { // confirmed: it stays; a claim that said otherwise is the lie, struck
    const now = conf.slice(1), lie = [...pos].reverse().find((x) => !now.split("/").includes(x));
    return { now, sure: true, was: lie };
  }
  const now = h[h.length - 1];
  if (now.startsWith(NOT)) { // a MISS: a claim it rules out is struck
    const out = now.slice(NOT.length).split("/");
    return { now, was: [...pos].reverse().find((x) => out.includes(x)) };
  }
  const before = pos.slice(0, -1).reverse().find((x) => x !== now);
  return { now, was: before };
}
function stoneSlot(h: string[]): Slot | undefined {
  if (!h.length) return undefined;
  const now = h[h.length - 1];
  const prev = h.slice(0, -1).reverse().find((x) => x !== now);
  return { now, was: prev };
}
export function seatClaims(view: TableView): Record<number, Slots> {
  // (owner 2026-12-08) ONLY the role / Stone named, never who said it
  const roles: Record<number, string[]> = {}, stones: Record<number, string[]> = {};
  const put = (t: number, kind: "role" | "stone", text: string) => {
    const h = ((kind === "role" ? roles : stones)[t] ??= []);
    const i = h.lastIndexOf(text); if (i >= 0) h.splice(i, 1); h.push(text);
  };
  const stone = (w?: string, has?: boolean) => (!has ? "No Stone" : w === "TUNGA_STONE" || w === "TUNGA" ? "Tunga" : w === "BHADRA_STONE" || w === "BHADRA" ? "Bhadra" : "Stone");
  for (const e of view.events) {
    const d = (e.data ?? {}) as D & { tag?: { role?: string; stone?: string } };
    if (typeof d.seat !== "number") continue;
    // (owner 2026-12-09) a Teer Kaman result stays on the target: HIT = confirmed ("="), MISS = "Not X"
    if (e.type === "teer_kaman" && typeof (d as { target?: number }).target === "number" && Array.isArray((d as { roles?: string[] }).roles)) {
      const x = d as { target: number; roles: string[]; hit?: boolean };
      put(x.target, "role", x.hit ? `=${x.roles.join("/")}` : `${NOT}${x.roles.join("/")}`);
      continue;
    }
    if (e.type === "announce" && d.tag && typeof d.about === "number") {
      if (d.tag.role) put(d.about, "role", d.tag.role);
      // (owner 2026-12-10 "game shouldn't add the tags, the players should") only what players SAY tags a seat —
      // a Hera Pheri moves nothing: the robbed player announces "X has the Tunga Stone" and "I have no Stone" themselves
      if (d.tag.stone) put(d.about, "stone", d.tag.stone === "NONE" ? "No Stone" : stone(d.tag.stone, true));
    } else if ((e.type === "say" && d.talk) || (e.type === "heard" && Array.isArray((d as { talks?: unknown[] }).talks))) {
      for (const k of (e.type === "say" ? [d.talk] : (d as { talks: unknown[] }).talks) as { t: string; target?: number; role?: string; has?: boolean; which?: string }[]) {
        if (k.t === "claim" && k.role) put(d.seat, "role", k.role);
        else if ((k.t === "accuse" || k.t === "saw_role") && k.role && typeof k.target === "number") put(k.target, "role", k.role);
        else if (k.t === "stone" && typeof k.target === "number") put(k.target, "stone", stone(k.which, k.has));
      }
    }
  }
  const out: Record<number, Slots> = {};
  for (const t of new Set([...Object.keys(roles), ...Object.keys(stones)].map(Number))) {
    const r = roleSlot(roles[t] ?? []), st = stoneSlot(stones[t] ?? []);
    if (r || st) out[t] = { ...(r ? { role: r } : {}), ...(st ? { stone: st } : {}) };
  }
  return out;
}

/** for the coach only (never a tag): who used Hera Pheri on a player whose last Stone claim was a Stone */
export function stoneTakers(view: TableView): Record<number, string> {
  const said: Record<number, string> = {}, took: Record<number, string> = {};
  for (const e of view.events) {
    const d = (e.data ?? {}) as { seat?: number; about?: number; card?: string; target?: number; tag?: { stone?: string } };
    if (e.type === "announce" && d.tag?.stone && typeof d.about === "number") said[d.about] = d.tag.stone;
    if (e.type === "play" && d.card === "HERA_PHERI" && typeof d.target === "number" && typeof d.seat === "number"
      && (said[d.target] === "TUNGA" || said[d.target] === "BHADRA")) took[d.seat] = said[d.target] === "TUNGA" ? "Tunga" : "Bhadra";
  }
  return took;
}

export const short = (view: TableView, s: number) => (view.players[s]?.name ?? "").replace(/\s*🤖/u, "");
export function chatTitle(view: TableView, key: ChatKey): string {
  if (key === SELF) return "You";
  const p = personOf(key);
  if (p !== null) return short(view, p);
  return membersOf(key).filter((s) => s !== view.you).map((s) => short(view, s)).join(", ");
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
const gold = "bg-gradient-to-b from-[#f7c94a] to-[#e0a020] text-[#2a1404] shadow-[inset_0_1px_0_#ffe7a6,0_3px_0_#8a5a08]";
const panelBg = { background: "linear-gradient(#0c245a, #020c22)" };
const PANEL_TOP = 560;

function X({ onClose }: { onClose: () => void }) {
  return (
    <button onClick={() => { play("tap"); onClose(); }} aria-label="Close"
      className={`grid size-9 shrink-0 place-items-center rounded-full bg-[#0a1838] text-[#f7bb1f] shadow-[inset_0_0_0_1px_rgba(247,187,31,.45)] ${press}`}>
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19" /></svg>
    </button>
  );
}

/** a player's letter for a round bubble: "Raju" → R; two players starting alike → the later one gets 2 letters (R, RI) */
export function initials(names: string[], seat: number): string {
  const clean = (n: string) => n.replace(/\s*🤖/u, "").trim().toUpperCase();
  const me = clean(names[seat] ?? "");
  const clash = names.some((n, i) => i < seat && clean(n)[0] === me[0]);
  return clash ? me.replace(/\s+/g, "").slice(0, 2) : me.slice(0, 1);
}

/** THE BUBBLES (owner 2026-12-07: big, one letter): one per private or group chat, newest first */
export function ChatBubbles({ view, keys, unread, news, onOpen }: {
  view: TableView; keys: ChatKey[]; unread: Record<ChatKey, number>; news?: Set<ChatKey>; onOpen: (k: ChatKey) => void;
}) {
  if (!keys.length) return null;
  const names = view.players.map((p) => p.name);
  return (
    <div className="no-scrollbar flex gap-2.5 overflow-x-auto px-3 pb-1 pt-1" role="toolbar" aria-label="Chats">
      {keys.map((k) => {
        const p = personOf(k);
        const label = p !== null ? initials(names, p) : membersOf(k).filter((s) => s !== view.you).slice(0, 3).map((s) => initials(names, s)[0]).join("");
        const dim = p !== null && !view.players[p]?.alive;
        return (
          <button key={k} onClick={() => { play("tap"); onOpen(k); }} aria-label={`${chatTitle(view, k)}${unread[k] ? `, ${unread[k]} new` : ""}`}
            className="relative grid size-[52px] shrink-0 place-items-center rounded-full font-[family-name:var(--font-cinzel)] font-black text-[#ffe7a6] shadow-[inset_0_0_0_2px_rgba(247,187,31,.75),0_4px_10px_rgba(0,0,0,.5)] transition-transform active:scale-95"
            style={{ background: p === null ? "linear-gradient(#3a2a08, #241804)" : "linear-gradient(#0d1f4a, #061538)", opacity: dim ? 0.55 : 1 }}>
            <span className={label.length > 1 ? "text-[17px]" : "text-[24px]"}>{label}</span>
            {(unread[k] ?? 0) > 0 && <span className="absolute -right-1 -top-1 grid h-[20px] min-w-[20px] place-items-center rounded-full bg-[#e8434b] px-1 font-[family-name:var(--font-poppins)] text-[11.5px] font-bold leading-none text-white shadow-[0_0_0_2px_#061538]">{unread[k]}</span>}
            {/* (owner 2026-12-09) gold dot = new updates on this person, no number */}
            {!(unread[k] ?? 0) && news?.has(k) && <span aria-hidden className="absolute right-0 top-0 size-[12px] rounded-full bg-[#f7bb1f] shadow-[0_0_0_2px_#061538]" />}
          </button>
        );
      })}
    </div>
  );
}

/** ONE CHAT, WhatsApp style. `top` = where the shrunk table ends; `lift` = the keyboard */
export function ChatPanel({ view, chat, mode, top, lift, frame = null, closed = null, onSend, onClose, onMore = null, onGroup = null, ask = null, draft, setDraft }: {
  view: TableView; chat: ChatKey; mode: "chat" | "announce"; top: number; lift: number;
  /** (owner 2026-12-09) the chat sits in the centre of the round table, in this box (no frame: full width from `top`) */
  frame?: { left: number; width: number; height: number } | null;
  /** why you can't send now (owner 2026-12-09: "Talk on your turn") */
  closed?: string | null;
  /** null = you can't send here (out of the game, or they are) */
  onSend: ((text: string) => Promise<boolean>) | null;
  onClose: () => void;
  onMore?: (() => void) | null;
  onGroup?: (() => void) | null;
  ask?: string | null;
  draft: string; setDraft: (t: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const you = view.you;
  const person = chat === SELF ? you : personOf(chat);
  const group = chat.startsWith("g:");
  const lines = chatLines(view, chat);
  const aboutYou = new Set(view.events.filter((e) => forYou(e, you)).map((e) => e.n));
  const box = useRef<HTMLDivElement>(null);
  const last = lines.at(-1)?.n ?? -1;
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [last, lift, top]);
  const loud = mode === "announce";
  const title = chatTitle(view, chat);
  const hint = !onSend ? closed ?? "Out of the game — read only" : loud ? "Tell everyone…" : group ? "Message the group" : frame ? `To ${title}…` : `Message ${title}…`;
  const typing = lift > 0;
  const roles = [...new Set(view.rolesInPlay)];
  const self = person === you;
  const isWord = self ? "I am" : `${short(view, person ?? you)} is`;
  const hasWord = self ? "I have" : `${short(view, person ?? you)} has`;
  // (owner 2026-12-09 "I claimed Baba…") the two dropdowns ADD UP: a role sentence and a Stone sentence, each replacing
  // only its own kind — before, picking a Stone wiped the role
  const claim = (lead: string, sentence: string) => {
    const parts = draft.split(/\.\s*/).map((x) => x.trim()).filter((x) => x && !x.startsWith(`${lead} `));
    const all = [...parts, sentence];
    setDraft(all.sort((a, b) => Number(b.startsWith(`${isWord} `)) - Number(a.startsWith(`${isWord} `))).join(". "));
  };

  async function send() {
    const t = draft.trim();
    if (!t || busy || !onSend) return;
    play("tap"); setBusy(true);
    const ok = await onSend(t);
    setBusy(false);
    if (ok) setDraft("");
  }

  const select = "h-9 min-w-0 flex-1 rounded-full bg-[#0a1838] px-3 text-[14px] text-[#ffe7a6] outline-none shadow-[inset_0_0_0_1px_rgba(247,187,31,.45)]";
  return (
    <div role="dialog" aria-label={title} className={`tt-fade absolute z-[12] flex flex-col ${frame ? "overflow-hidden rounded-[14px]" : "inset-x-0"}`}
      style={frame ? { top, left: frame.left, width: frame.width, height: frame.height, background: "linear-gradient(rgba(12,44,107,.96), rgba(2,18,48,.97))", boxShadow: "inset 0 0 0 1px rgba(247,187,31,.6), 0 12px 28px rgba(0,0,0,.6)" }
        : { top, bottom: lift, background: "rgba(4,10,28,.9)", boxShadow: "0 -1px 0 rgba(247,187,31,.6)" }}>
      {/* (owner 2026-12-07) a NOTEBOOK on this player, not WhatsApp: the name, then plain lines */}
      <div className={`flex shrink-0 items-center gap-2 border-b border-[#f7bb1f33] ${frame ? "h-[38px] px-2.5" : "h-[48px] px-3"}`}>
        <p className={`min-w-0 flex-1 truncate font-[family-name:var(--font-cinzel)] ${frame ? "text-[14px]" : "text-[17px]"} font-bold tracking-[1.5px]`} style={{ color: person !== null && !self ? seatColour(person).hex : "#f7bb1f" }}>
          {title.toUpperCase()}{loud && <span className="ml-1.5 font-[family-name:var(--font-poppins)] text-[12px] font-semibold tracking-normal text-[#ffe7a6b3]">· to everyone</span>}
        </p>
        {onGroup && <button onClick={() => { play("tap"); onGroup(); }} className={`h-8 shrink-0 rounded-full px-3 text-[12.5px] font-semibold text-[#ffe7a6] shadow-[inset_0_0_0_1px_rgba(247,187,31,.45)] ${press}`}>+ Group</button>}
        {onMore && <button onClick={() => { play("tap"); onMore(); }} className="h-8 shrink-0 px-1 text-[11.5px] text-[#ffe7a68c] active:underline">Report</button>}
        <X onClose={onClose} />
      </div>
      <div ref={box} className={`flex min-h-0 flex-1 flex-col overflow-y-auto ${frame ? "gap-[4px] px-2.5 py-1.5" : "gap-[7px] px-3.5 py-2.5"}`}>
        {lines.length === 0 && <p className="m-auto text-[13px] text-[#ffe7a680]">Nothing yet</p>}
        {lines.map((l, i) => (
          <div key={l.n}>
            {/* (owner 2026-12-08) the round as a small header, once */}
            {(i === 0 || lines[i - 1].round !== l.round) && <p className="mb-1 mt-1.5 text-center text-[12px] font-semibold tracking-[2px] text-white/40">ROUND {l.round}</p>}
            <p className={`leading-[1.3] ${frame ? (l.kind === "move" ? "text-[12.5px] text-white/55" : "text-[14.5px] text-white") : l.kind === "move" ? "text-[16px] text-white/55" : "text-[18px] text-white"}`}>
              {l.lead && <span className="font-bold" style={{ color: l.kind === "secret" ? "#cbb8ff" : l.from === you ? "#f7bb1f" : seatColour(l.from).hex }}>{l.lead} </span>}
              <span className={l.kind === "secret" ? "text-[#e6dcff]" : ""}>{l.text}</span>
              {/* (owner 2026-12-09) a line about YOU is marked */}
              {aboutYou.has(l.n) && <span aria-label="about you" className="ml-1.5 inline-block size-[8px] rounded-full bg-[#e8434b] align-middle" />}
            </p>
          </div>
        ))}
      </div>
      {ask && <p className="shrink-0 px-3 pb-1 text-center text-[12.5px] font-semibold text-[#f7bb1f]">{ask}</p>}
      {/* (owner 2026-12-07) the dropdowns only when announcing; hidden while the keyboard is up */}
      {!typing && loud && onSend && person !== null && (
        // (owner 2026-12-09) one full-width row per dropdown, so "Role" and "Stone" read in full
        <div className="grid shrink-0 grid-cols-[auto_1fr] items-center gap-x-2 gap-y-1.5 px-2.5 pb-1.5 text-[13px] text-[#ffe7a6]">
          <span className="shrink-0">{isWord}</span>
          <select aria-label={isWord} className={select} value="" onChange={(e) => { if (e.target.value) claim(isWord, `${isWord} ${e.target.value}`); }}>
            <option value="">Role</option>
            {roles.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <span className="shrink-0">{self ? "I have" : "has"}</span>
          <select aria-label={hasWord} className={select} value="" onChange={(e) => { const v = e.target.value; if (v) claim(hasWord, v === "none" ? `${hasWord} no Stone` : `${hasWord} the ${v}`); }}>
            <option value="">Stone</option>
            <option value="Tunga Stone">Tunga Stone</option>
            <option value="Bhadra Stone">Bhadra Stone</option>
            <option value="none">No Stone</option>
          </select>
        </div>
      )}
      {/* (owner 2026-12-07) a 2-line box so a whole sentence fits; Enter sends */}
      <form className={`flex shrink-0 items-end gap-2 px-2 ${frame ? "pb-2" : "pb-[max(8px,env(safe-area-inset-bottom))]"}`} onSubmit={(ev) => { ev.preventDefault(); void send(); }}>
        <textarea value={draft} rows={frame ? 1 : 2} onChange={(ev) => setDraft(typingText(ev.target.value))} maxLength={CHAT_MAX} enterKeyHint="send" disabled={!onSend}
          onKeyDown={(ev) => { if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); void send(); } }}
          placeholder={hint} aria-label={hint}
          className={`${frame ? "h-[44px] px-3 py-[11px] text-[15px] leading-[1.35] [scrollbar-width:none]" : "h-[64px] px-4 py-2 text-[16px]"} min-w-0 flex-1 resize-none rounded-2xl bg-[#14224a] leading-[1.35] text-white outline-none shadow-[inset_0_0_0_1px_rgba(247,187,31,.35)] placeholder:text-[#ffe7a666] focus:shadow-[inset_0_0_0_1.5px_#f7bb1f] disabled:opacity-60`} />
        <button disabled={!draft.trim() || busy || !onSend} aria-label={loud ? "Announce" : "Send"}
          className={`grid ${frame ? "size-[44px]" : "size-[48px]"} shrink-0 place-items-center rounded-full ${loud ? gold : "bg-[#2a3d73] text-[#f7bb1f]"} ${press}`}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M3 20.5 21 12 3 3.5l.01 6.6L15 12 3.01 13.9z" /></svg>
        </button>
      </form>
    </div>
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
          <p className="min-w-0 flex-1 truncate font-[family-name:var(--font-cinzel)] text-[15px] font-bold tracking-[1px] text-[#f7bb1f]">New group</p>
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
