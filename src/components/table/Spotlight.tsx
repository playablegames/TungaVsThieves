"use client";
// THE SPOTLIGHT (owner 2026-12-06; replaces the full-screen films). Each NEW public moment lights its players on the
// table for SPOT_MS: everyone else dims (Seats `spot`), the card flies from the player to the target. Nothing covers the
// table and every tap goes through. Moments that come quickly queue (at most 3 waiting; on your own move only the
// newest). Events already there when the table opens stay quiet.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { TableView } from "@/server/game";
import { CardFace } from "./CardSheet";
import { seatSpot } from "./layout";
import { SPOT_MS, spotFor, type Spot } from "./spot";

// is a moment on the table now? (your private result and the end sheet wait for it)
let showing = false;
const subs = new Set<() => void>();
const setShowing = (v: boolean) => { if (showing !== v) { showing = v; subs.forEach((f) => f()); } };
export function useMomentShowing() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => showing, () => false);
}

export function useSpotlight(view: TableView): Spot | null {
  const seen = useRef<number | null>(null);
  const [queue, setQueue] = useState<Spot[]>([]);
  const lastN = view.events.at(-1)?.n ?? 0;
  useEffect(() => {
    if (seen.current === null) { seen.current = lastN; return; } // opening the table: the past stays quiet
    const fresh = view.events.filter((e) => e.n > seen.current!).map((e) => spotFor(e, view.events)).filter((s): s is Spot => s !== null);
    seen.current = lastN;
    // it's MY move: the clock runs for me — only the newest moment shows
    const ph = view.phase as { kind: string; seat?: number; ballots?: Record<string, unknown> };
    const mine = (ph.kind === "turn" || ph.kind === "pass") && ph.seat === view.you
      || (ph.kind === "vote" && view.players[view.you]?.alive && !(String(view.you) in (ph.ballots ?? {})));
    if (fresh.length) setQueue((q) => [...q, ...fresh].slice(mine ? -1 : -4));
  }, [lastN, view.events, view.players, view.phase, view.you]);
  const now = queue[0] ?? null;
  const key = now?.key;
  useEffect(() => {
    if (key === undefined) return;
    const t = setTimeout(() => setQueue((q) => (q[0]?.key === key ? q.slice(1) : q)), SPOT_MS);
    return () => clearTimeout(t);
  }, [key]);
  useEffect(() => setShowing(queue.length > 0), [queue.length]);
  useEffect(() => () => setShowing(false), []);
  return now;
}

/** the card, rising over the player and flying to the target (no target: it rises and fades over the player) */
export function FlyingCard({ spot, you, n }: { spot: Spot | null; you: number; n: number }) {
  if (!spot?.card || spot.from === undefined) return null;
  const a = seatSpot(spot.from, you, n), b = spot.to !== undefined ? seatSpot(spot.to, you, n) : a;
  return (
    <div key={spot.key} className="tt-fly pointer-events-none absolute z-[5]" aria-hidden
      style={{ left: a.x, top: a.y, ["--dx" as string]: `${b.x - a.x}px`, ["--dy" as string]: `${b.y - a.y}px` }}>
      <div className="-translate-x-1/2 -translate-y-1/2 drop-shadow-[0_0_14px_rgba(247,187,31,.8)]"><CardFace c={spot.card} width={64} /></div>
    </div>
  );
}
