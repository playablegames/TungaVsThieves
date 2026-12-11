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

// (2026-12-11) the reaction beats that have started (or were skipped): their bubble may show now
const started = new Set<number>();
export const beatStarted = (n: number) => started.has(n);

export function useSpotlight(view: TableView): Spot | null {
  const seen = useRef<number | null>(null);
  const [queue, setQueue] = useState<Spot[]>([]);
  const lastN = view.events.at(-1)?.n ?? 0;
  useEffect(() => {
    if (seen.current === null) { seen.current = lastN; return; } // opening the table: the past stays quiet
    const fresh = view.events.filter((e) => e.n > seen.current!).map((e) => spotFor(e, view.events)).filter((s): s is Spot => s !== null)
      // (2026-12-11) a card's reactions come straight after the card, before the pass that ends the turn
      .sort((a, b) => (a.re ?? a.key) - (b.re ?? b.key) || a.key - b.key);
    seen.current = lastN;
    // it's MY move: the clock runs for me — only the newest moment shows
    const ph = view.phase as { kind: string; seat?: number; ballots?: Record<string, unknown> };
    const mine = (ph.kind === "turn" || ph.kind === "pass") && ph.seat === view.you
      || (ph.kind === "vote" && view.players[view.you]?.alive && !(String(view.you) in (ph.ballots ?? {})));
    if (fresh.length) setQueue((q) => {
      const all = [...q, ...fresh], keep = all.slice(mine ? -1 : -7);
      for (const x of all) if (!keep.includes(x)) started.add(x.key); // dropped: its words show at once
      return keep;
    });
  }, [lastN, view.events, view.players, view.phase, view.you]);
  const now = queue[0] ?? null;
  const key = now?.key, ms = now?.ms ?? SPOT_MS;
  if (key !== undefined) started.add(key);
  useEffect(() => {
    if (key === undefined) return;
    const t = setTimeout(() => setQueue((q) => (q[0]?.key === key ? q.slice(1) : q)), ms);
    return () => clearTimeout(t);
  }, [key, ms]);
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

/** THE LIGHT (owner 2026-12-07 "make the game cinematic"): a warm pool of lamp light on the ground under each lit
 *  player; it slides to the next player when the turn moves */
export function LightPools({ seats, you, n }: { seats: number[]; you: number; n: number }) {
  return (
    <>
      {seats.slice(0, 4).map((s, i) => {
        const { x, y } = seatSpot(s, you, n);
        return (
          <div key={i} aria-hidden className="pointer-events-none absolute z-[1] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{ left: x, top: y + 22, width: 320, height: 270, transition: "left .6s cubic-bezier(.3,.7,.3,1), top .6s cubic-bezier(.3,.7,.3,1)",
              background: "radial-gradient(farthest-side, rgba(255,205,120,.7), rgba(255,165,65,.5) 45%, rgba(255,135,40,.22) 72%, rgba(255,120,30,0) 100%)" }} />
        );
      })}
    </>
  );
}
