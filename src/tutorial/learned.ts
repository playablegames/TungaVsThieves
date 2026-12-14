"use client";
// Has this phone been taught (or said "I know the game")? Read only after hydration: the server can't see storage.
import { coachGames } from "@/lib/coach";

const LEARNED = "tunga:learned";

export function markLearned() { try { localStorage.setItem(LEARNED, "yes"); } catch {} }
/** a phone that finished a game, took the lesson, or said it knows the game */
export function learned(): boolean {
  try { return localStorage.getItem(LEARNED) === "yes" || coachGames() > 0; } catch { return true; }
}
