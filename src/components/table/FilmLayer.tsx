"use client";
// THE FILMS ON THE TABLE (owner 2026-11-20). Each NEW public moment plays its ~2 s film over the table (src/components/
// table/films.ts picks it); the phone plays the film's sounds on cue (src/lib/filmCues.ts); the line ("Raju robs Pappu")
// is written under it as plain text. A tap skips. Moments that come quickly queue up (at most 3 waiting). Events that
// were already there when the table opened stay quiet. The game clock keeps running — a film never blocks a move.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { playCues } from "@/lib/filmCues";
import { play } from "@/lib/sfx";
import type { TableView } from "@/server/game";
import { filmFor, PRELOAD, type Film } from "./films";

const MAX_WAITING = 3;

// PRELOAD: each film is fetched once, one at a time, in the background, and kept in memory (≈7 MB) — the video then
// starts at once from the phone instead of waiting on the network
const ready = new Map<string, string>();
let loading = false;
async function preload() {
  if (loading) return;
  // (2026-12-01 freeze hunt) on slow mobile data or Data Saver, 7 MB of films fights the game's own requests: skip it
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (c?.saveData || (c?.effectiveType && c.effectiveType !== "4g")) return;
  loading = true;
  for (const f of PRELOAD) {
    if (ready.has(f)) continue;
    try {
      const r = await fetch(`/video/${f}.mp4`, { priority: "low" } as RequestInit);
      if (r.ok) ready.set(f, URL.createObjectURL(await r.blob()));
    } catch { /* offline for a moment: that film streams when it plays */ }
  }
  loading = false;
}
const srcOf = (f: string) => ready.get(f) ?? `/video/${f}.mp4`;

// is a film on screen? (the end sheet waits for the winner film — owner 2026-11-21)
let playing = false;
const subs = new Set<() => void>();
const setPlaying = (v: boolean) => { if (playing !== v) { playing = v; subs.forEach((f) => f()); } };
export function useFilmPlaying() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => playing, () => false);
}

export function FilmLayer({ view }: { view: TableView }) {
  const seen = useRef<number | null>(null);
  const stop = useRef<() => void>(() => {});
  const [queue, setQueue] = useState<Film[]>([]);
  const lastN = view.events.at(-1)?.n ?? 0;

  useEffect(() => {
    if (seen.current === null) { seen.current = lastN; return; } // opening the table: the past stays quiet
    const name = (seat: number) => view.players[seat]?.name ?? "";
    const fresh = view.events.filter((e) => e.n > seen.current!).map((e) => filmFor(e, view.events, name)).filter((f): f is Film => f !== null);
    seen.current = lastN;
    // (2026-12-01) it's MY move (turn, vote, pass, pick): the clock is running for me — only the newest film plays
    const ph = view.phase as { kind: string; seat?: number; ballots?: Record<string, unknown> };
    const mine = (ph.kind === "turn" || ph.kind === "pass") && ph.seat === view.you
      || (ph.kind === "vote" && view.players[view.you]?.alive && !(String(view.you) in (ph.ballots ?? {})));
    const keep = mine ? 1 : MAX_WAITING + 1;
    if (fresh.length) setQueue((q) => [...q, ...fresh].slice(-keep));
    else if (mine) setQueue((q) => q.slice(0, 1));
  }, [lastN, view.events, view.players, view.phase, view.you]);

  // the film on screen stops its sounds if it is skipped or the table closes
  useEffect(() => () => { stop.current(); setPlaying(false); }, []);
  useEffect(() => { void preload(); }, []);
  useEffect(() => setPlaying(queue.length > 0), [queue.length]);

  // (2026-12-01 owner: "the game is hanging") a film must NEVER hold the table: if the video hasn't started in 1.5 s
  // (slow network, autoplay blocked by battery/data saver) it is skipped, and none stays on screen longer than 4 s
  const started = useRef(false);
  const nowKey = queue[0]?.key;
  useEffect(() => {
    if (nowKey === undefined) return;
    started.current = false;
    const skip = () => { stop.current(); stop.current = () => {}; setQueue((q) => (q[0]?.key === nowKey ? q.slice(1) : q)); };
    const notStarted = setTimeout(() => { if (!started.current) skip(); }, 1500);
    const tooLong = setTimeout(skip, 4000);
    return () => { clearTimeout(notStarted); clearTimeout(tooLong); };
  }, [nowKey]);

  const now = queue[0];
  if (!now) return null;
  const next = () => { stop.current(); stop.current = () => {}; setQueue((q) => q.slice(1)); };

  return (
    <div className="absolute inset-0 z-30 cursor-pointer bg-[#15142c]" onClick={next} role="dialog" aria-label={now.line}>
      <video key={now.key} src={srcOf(now.file)} muted playsInline autoPlay preload="auto"
        className="absolute inset-0 size-full object-cover"
        onPlaying={() => { started.current = true; stop.current(); stop.current = playCues(now.cues, play); }}
        onEnded={next} onError={next} onStalled={next} />
      {now.line && <p className="tt-pop absolute inset-x-6 text-center text-[19px] font-semibold leading-snug text-[#ffe7a6]"
        style={{ top: 744, animationDelay: ".5s", textShadow: "0 2px 12px rgba(0,0,0,.95)" }}>{now.line}</p>}
      <p className="absolute inset-x-0 bottom-6 text-center text-[11px] text-[#ffe7a680]">Tap to skip</p>
    </div>
  );
}
