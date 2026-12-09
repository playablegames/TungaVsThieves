// WHICH PLAYERS LIGHT UP FOR WHICH MOMENT (owner 2026-12-06, playtest: "no films, they take people off the screen",
// "highlight the players playing the cards", "only the card and the player targeted visible, everyone else
// semi-transparent"). Pure: one public event → the seats to light, and the card that flies from one to the other.
// Used by the phone (Spotlight.tsx) and the server (the clock and the bots wait SPOT_MS per moment).
import type { Card } from "@/rules/game";
import type { TableView } from "@/server/game";

type Ev = TableView["events"][number];
export const SPOT_MS = 1600;
/** (owner 2026-12-09) the village intro: 6 beats this long (the server's INTRO_MS holds the first clock for it) */
export const INTRO_BEATS = 2200; // one beat (owner 2026-12-10: not 6 screens)
/** the new-round banner; the clock waits for it */
export const ROUND_MS = 2200;

export interface Spot { key: number; seats: number[]; card?: Card; from?: number; to?: number }

/** the spotlight for this event, or null. `events` = what this phone can see (an "out" right after a Teer Kaman shot is
 *  already lit by the shot) */
export function spotFor(e: Ev, events: Ev[]): Spot | null {
  if (e.to !== "all") return null; // a private result never lights anything
  const d = (e.data ?? {}) as { seat?: number; target?: number; card?: Card; to?: number };
  const s = d.seat;
  if (typeof s !== "number") return null;
  switch (e.type) {
    case "play":
      return typeof d.target === "number"
        ? { key: e.n, seats: [s, d.target], card: d.card, from: s, to: d.target }
        : { key: e.n, seats: [s], card: d.card, from: s };
    case "teer_kaman":
      return typeof d.target === "number" ? { key: e.n, seats: [s, d.target], card: "TEER_KAMAN", from: s, to: d.target } : null;
    case "out": {
      const shot = events.some((x) => x.n < e.n && x.n >= e.n - 3 && x.type === "teer_kaman");
      return shot ? null : { key: e.n, seats: [s] };
    }
    case "dal_badal": return { key: e.n, seats: [s, ...((e.data as { targets?: number[] }).targets ?? [])], card: "DAL_BADAL", from: s };
    case "gift": return typeof d.to === "number" ? { key: e.n, seats: [s, d.to], from: s, to: d.to } : null;
  }
  return null;
}
