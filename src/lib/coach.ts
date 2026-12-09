"use client";
// THE COACH, remembered on this phone (owner 2026-12-09; plan 2026-12-07 item 4): asked once in the first lobby
// ("Coach me" / "Trust me bro, I'm pro"), switchable in Settings, and it goes quiet for good after the 5th finished game.
const PREF = "tunga:coach", GAMES = "tunga:coach-games";
export const COACH_GAMES = 5;

export type CoachPref = "on" | "off";
export function coachPref(): CoachPref | null {
  try { const v = localStorage.getItem(PREF); return v === "on" || v === "off" ? v : null; } catch { return null; }
}
export function setCoachPref(v: CoachPref) { try { localStorage.setItem(PREF, v); if (v === "on") localStorage.setItem(GAMES, "0"); } catch {} }
export function coachGames(): number { try { return Number(localStorage.getItem(GAMES) ?? 0) || 0; } catch { return 0; } }
export function bumpCoachGames() { try { localStorage.setItem(GAMES, String(coachGames() + 1)); } catch {} }
/** the coach talks: switched on, and fewer than 5 finished games since */
export function coachOn(): boolean { return coachPref() !== "off" && coachGames() < COACH_GAMES; } // (owner 2026-12-10) no question screen: on for the first games, Settings turns it off

// read with useSyncExternalStore: the server never sees this phone's choice (no hydration mismatch)
const listeners = new Set<() => void>();
export function subscribeCoach(cb: () => void) { listeners.add(cb); return () => { listeners.delete(cb); }; }
const _set = setCoachPref;
export function setCoachPrefLive(v: CoachPref) { _set(v); for (const l of listeners) l(); }
