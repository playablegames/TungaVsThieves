"use client";
// Phone-side API + live updates. The phone only ever holds its own token and its own redacted view.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createClient } from "@supabase/supabase-js";
import type { Move, Talk } from "@/rules/game";
import type { ClientState } from "@/server/game";
import type { ChatMessage } from "@/server/store";
import { gamesPlayed } from "./experience";

const KEY = (code: string) => `tunga:${code.toUpperCase()}`;
// per-tab copy first (so several test tabs in one browser can each be a different player), then the phone-wide copy
export const saveToken = (code: string, token: string) => {
  sessionStorage.setItem(KEY(code), token);
  localStorage.setItem(KEY(code), token);
};
export const loadToken = (code: string) =>
  typeof window === "undefined" ? null : sessionStorage.getItem(KEY(code)) ?? localStorage.getItem(KEY(code));

async function call<T>(path: string, init: RequestInit & { token?: string | null; signedIn?: boolean } = {}): Promise<T> {
  // PLAY TO PAY: create/join carry the Google sign-in (if any) so the server can tie the seat to the account
  const bearer = init.signedIn ? await accessToken() : null;
  // (2026-12-01 owner: "the game is hanging") a request on a bad phone network can hang forever and freeze the table
  // behind it: every call gives up after 10 s, so the next poll tries again
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 10_000);
  let res: Response;
  try {
    res = await fetch(path, {
      ...init,
      signal: stop.signal,
      headers: { "Content-Type": "application/json", ...(init.token ? { "x-player-token": init.token } : {}), ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
      cache: "no-store",
    });
  } catch (e) {
    throw new Error((e as Error).name === "AbortError" ? "Slow network — trying again" : "No connection — trying again");
  } finally { clearTimeout(timer); }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((json as { error?: string }).error ?? `Error ${res.status}`);
  return json as T;
}

export const api = {
  /** (owner 2026-11-24) optional phone/email for the Playable Games WhatsApp group; never tied to a game */
  contact: (name: string, phone: string, email: string) => call<{ ok: true }>("/api/contact", { method: "POST", body: JSON.stringify({ name, phone, email }) }),
  create: (name: string) => call<{ code: string; token: string }>("/api/games", { method: "POST", signedIn: true, body: JSON.stringify({ name, games: gamesPlayed() }) }),
  /** Play with bots: you + `bots` bots, dealt and started, in one call (2026-10-14) */
  createWithBots: (name: string, bots: number) => call<{ code: string; token: string }>("/api/games", { method: "POST", signedIn: true, body: JSON.stringify({ name, bots, games: gamesPlayed() }) }),
  /** (2026-11-18) what a code leads to, before you type a name */
  peek: (code: string) => call<{ code: string; open: boolean; players: number; max: number; reason: string | null }>(`/api/games/${code}/peek`),
  join: (code: string, name: string) =>
    call<{ code: string; token: string }>(`/api/games/${code}/join`, { method: "POST", signedIn: true, body: JSON.stringify({ name, games: gamesPlayed() }) }),
  start: (code: string, token: string) => call(`/api/games/${code}/start`, { method: "POST", token }),
  act: (code: string, token: string, m: Move) => call(`/api/games/${code}/act`, { method: "POST", token, body: JSON.stringify(m) }),
  addBot: (code: string, token: string, count = 1) => call(`/api/games/${code}/bots`, { method: "POST", token, body: JSON.stringify({ count }) }),
  removeBot: (code: string, token: string, index: number) =>
    call(`/api/games/${code}/bots`, { method: "DELETE", token, body: JSON.stringify({ index }) }),
  rename: (code: string, token: string, index: number, name: string) =>
    call(`/api/games/${code}/name`, { method: "POST", token, body: JSON.stringify({ index, name }) }),
  reclaim: (code: string, token: string) => call(`/api/games/${code}/reclaim`, { method: "POST", token }),
  /** through the start screens: the first clock starts once everyone is (2026-12-10) */
  ready: (code: string, token: string) => call(`/api/games/${code}/ready`, { method: "POST", token }),
  rematch: (code: string, token: string) => call<{ code: string }>(`/api/games/${code}/rematch`, { method: "POST", token }),
  tick: (code: string) => call<{ applied: boolean }>(`/api/games/${code}/tick`, { method: "POST" }),
  /** host: mute / unmute a player for everyone (2026-10-14) */
  mute: (code: string, token: string, seat: number, muted: boolean) =>
    call(`/api/games/${code}/mute`, { method: "POST", token, body: JSON.stringify({ seat, muted }) }),
  whisper: (code: string, token: string, to: number | number[], text: string) =>
    call(`/api/games/${code}/whisper`, { method: "POST", token, body: JSON.stringify({ to, text }) }),
  /** (2026-11-23) a ready-made whisper — a role or your Stones — to the player beside you, bots included */
  tell: (code: string, token: string, to: number, talk: Talk) =>
    call(`/api/games/${code}/whisper`, { method: "POST", token, body: JSON.stringify({ to, talk }) }),
  chat: (code: string, token: string, text: string) =>
    call(`/api/games/${code}/chat`, { method: "POST", token, body: JSON.stringify({ text }) }),
  /** (owner 2026-12-07) say it to everyone, about one player (or yourself) */
  announce: (code: string, token: string, about: number, text: string) =>
    call(`/api/games/${code}/chat`, { method: "POST", token, body: JSON.stringify({ about, text }) }),
  state: (code: string, token: string, since: number) => call<ClientState>(`/api/games/${code}/state?since=${since}`, { token }),
  log: (code: string, token: string) => call<unknown>(`/api/games/${code}/log`, { token }),
};

const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SB_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const realtime = SB_URL && SB_ANON ? createClient(SB_URL, SB_ANON) : null;

// ------------------------------------------------------------------ PLAY TO PAY sign-in (Google, optional)
/** the signed-in player's Supabase access token, or null for a guest */
export async function accessToken(): Promise<string | null> {
  if (!realtime) return null;
  // (2026-12-01) the sign-in check may refresh a token over the network: never let it hold up a game for more than 3 s
  const r = await Promise.race([realtime.auth.getSession().catch(() => null), new Promise<null>((ok) => setTimeout(() => ok(null), 3000))]);
  return r?.data.session?.access_token ?? null;
}
/** (owner 2026-12-03: "no need for the name screen") the first name on the signed-in Google account, or "" */
export async function googleFirstName(): Promise<string> {
  if (!realtime) return "";
  const r = await Promise.race([realtime.auth.getSession().catch(() => null), new Promise<null>((ok) => setTimeout(() => ok(null), 3000))]);
  const u = r?.data.session?.user;
  const m = (u?.user_metadata ?? {}) as Record<string, unknown>;
  const pick = [m.given_name, m.full_name, m.name].find((v) => typeof v === "string" && v.trim()) as string | undefined;
  const first = (pick ?? (u?.email ?? "").split("@")[0]).trim().split(/\s+/)[0] ?? "";
  return [...first].slice(0, 12).join("");
}
/** Instagram, Facebook, TikTok, Snapchat … built-in browsers: Google refuses sign-in there (403 disallowed_useragent) */
export const inAppBrowser = () =>
  typeof navigator !== "undefined" && /Instagram|FBAN|FBAV|FB_IAB|Snapchat|musical_ly|BytedanceWebview|TikTok|Line\//i.test(navigator.userAgent);
/** `back`: where Google returns to (default: the points sheet). SIGN-IN REQUIRED (owner 2026-12-01) returns to "/?go=bots" etc. */
export const signInWithGoogle = (back = "/?points=1") =>
  realtime?.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}${back}` } });
export const signOut = () => realtime?.auth.signOut();
export type Offer = { product_id: number; name: string; price: number };
export type Points = { signedIn: true; email: string; points: number; goal: number; won: boolean; ended: boolean;
    pending: { id: number; order: number } | null; offer: Offer }
  | { signedIn: false; ended: boolean };
/** signed-in POST to a Play to Pay route; throws the server's message */
async function pointsPost<T>(path: string, body: unknown): Promise<T> {
  const t = await accessToken();
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json", ...(t ? { Authorization: `Bearer ${t}` } : {}) }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((json as { error?: string }).error ?? `Error ${res.status}`);
  return json as T;
}
export const claimBox = (a: { phone: string; name: string; address: string; pin: string }) => pointsPost<{ order: number }>("/api/points/redeem", a);
export const answerOffer = (choice: "tunga" | "none") => pointsPost<{ ok: true }>("/api/points/offer", { choice });
export async function lookupPin(pin: string): Promise<{ city: string; state: string }> {
  const res = await fetch(`/api/points/pin?pin=${encodeURIComponent(pin)}`);
  return res.ok ? ((await res.json()) as { city: string; state: string }) : { city: "", state: "" };
}
export async function fetchPoints(): Promise<Points> {
  const t = await accessToken();
  const res = await fetch("/api/points", t ? { headers: { Authorization: `Bearer ${t}` }, cache: "no-store" } : { cache: "no-store" });
  return res.ok ? ((await res.json()) as Points) : { signedIn: false, ended: false };
}
/** points for the home line; refreshes when the sign-in changes */
export function usePoints(): Points | null {
  const [p, setP] = useState<Points | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => { void fetchPoints().then((x) => { if (live) setP(x); }); };
    load();
    const sub = realtime?.auth.onAuthStateChange(() => load());
    return () => { live = false; sub?.data.subscription.unsubscribe(); };
  }, []);
  return p;
}

const noop = () => () => {};
/** false during server render and hydration, true once running in the browser */
export const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

/** Live game state: Realtime "version" pings when Supabase is configured, else polling. */
export function useGame(code: string) {
  const hydrated = useHydrated();
  const token = hydrated ? loadToken(code) : null;
  const [state, setState] = useState<ClientState | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const lastMsg = useRef(0);
  const skew = useRef(0);
  /** when the running refresh started (0 = none): a stuck one is ignored after 12 s instead of blocking every update */
  const busy = useRef(0);

  const refresh = useCallback(async () => {
    if (!token || (busy.current && Date.now() - busy.current < 12_000)) return;
    const mine = Date.now();
    busy.current = mine;
    try {
      const s = await api.state(code, token, lastMsg.current);
      skew.current = s.serverNow - Date.now();
      if (s.messages.length) {
        lastMsg.current = Math.max(lastMsg.current, ...s.messages.map((m) => m.id));
        setMessages((old) => [...old, ...s.messages].slice(-300));
      }
      // a late answer from a stuck request must never roll the table back
      setState((old) => (old && (old.version > s.version || (old.version === s.version && !s.messages.length)) ? old : s));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      if (busy.current === mine) busy.current = 0;
    }
  }, [code, token]);

  // PLAY TO PAY: signed in (now or after sitting down) -> tie the account to this seat, once per table per tab
  useEffect(() => {
    if (!token) return;
    const k = `tunga:acct:${code.toUpperCase()}`;
    const tie = async () => {
      if (sessionStorage.getItem(k)) return;
      const t = await accessToken();
      if (!t) return;
      const res = await fetch(`/api/games/${code}/account`, { method: "POST", headers: { "x-player-token": token, Authorization: `Bearer ${t}` } });
      if (res.ok) sessionStorage.setItem(k, "1");
    };
    void tie();
    const sub = realtime?.auth.onAuthStateChange((e) => { if (e === "SIGNED_IN") void tie(); });
    return () => sub?.data.subscription.unsubscribe();
  }, [code, token]);

  useEffect(() => {
    if (!token) return;
    refresh();
    // BATTERY (2026-10-12): no polling while the app is in the background — coming back catches up at once (wake)
    const fallback = setInterval(() => { if (document.visibilityState !== "hidden") refresh(); }, realtime ? 5000 : 1500);
    const ch = realtime?.channel(`game:${code.toUpperCase()}`).on("broadcast", { event: "v" }, () => refresh()).subscribe();
    // back from a phone call or another app: catch up at once instead of waiting for the next poll
    const wake = () => { if (document.visibilityState === "visible") refresh(); };
    document.addEventListener("visibilitychange", wake);
    return () => { clearInterval(fallback); if (ch) realtime?.removeChannel(ch); document.removeEventListener("visibilitychange", wake); };
  }, [code, token, refresh]);

  // when the clock runs out, nudge the server (it checks the deadline itself)
  useEffect(() => {
    if (!state?.deadline) return;
    const ms = state.deadline - (Date.now() + skew.current) + 300;
    let t: ReturnType<typeof setTimeout>;
    let tries = 0;
    // a nudge that lands a little early is refused, so try again rather than stall the table
    const fire = () => api.tick(code).then((r) => (r.applied || ++tries > 10 ? refresh() : void (t = setTimeout(fire, 1000)))).catch(() => {});
    t = setTimeout(fire, Math.max(0, ms));
    return () => clearTimeout(t);
  }, [code, state?.deadline, refresh]);

  const act = useCallback(async (m: Move) => {
    if (!token) return;
    try { await api.act(code, token, m); await refresh(); } catch (e) { setError((e as Error).message); }
  }, [code, token, refresh]);

  const reclaim = useCallback(async () => {
    if (!token) return;
    try { await api.reclaim(code, token); await refresh(); } catch (e) { setError((e as Error).message); }
  }, [code, token, refresh]);

  const say = useCallback(async (text: string) => {
    if (!token) return false;
    try { await api.chat(code, token, text); await refresh(); return true; } catch (e) { setError((e as Error).message); return false; }
  }, [code, token, refresh]);

  const announce = useCallback(async (about: number, text: string) => {
    if (!token) return false;
    try { await api.announce(code, token, about, text); await refresh(); return true; } catch (e) { setError((e as Error).message); return false; }
  }, [code, token, refresh]);

  const whisper = useCallback(async (to: number | number[], text: string) => {
    if (!token) return false;
    try { await api.whisper(code, token, to, text); await refresh(); return true; } catch (e) { setError((e as Error).message); return false; }
  }, [code, token, refresh]);

  const tellTo = useCallback(async (to: number, talk: Talk) => {
    if (!token) return false;
    try { await api.tell(code, token, to, talk); await refresh(); return true; } catch (e) { setError((e as Error).message); return false; }
  }, [code, token, refresh]);

  const now = () => Date.now() + skew.current;
  return { hydrated, token, state, messages, error, setError, act, say, announce, whisper, tellTo, reclaim, refresh, now };
}
