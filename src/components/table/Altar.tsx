"use client";
// THE ALTAR (owner 2026-12-08: "missing the wow factor"): the box's stone altar with its marigold garland, seen from
// above, in the middle of the courtyard. The Stones pass SECRETLY, so they are shown on it only at the two moments the
// story needs them, and never where they are during play:
//   start  — both Stones glow in their hollows, then rise and fly off into the night (to nobody in particular)
//   play   — the two hollows are empty, each with a faint glow of its Stone's colour
//   end    — a Stone the village kept flies from whoever held it back home into its hollow (light burst, garland lit);
//            a Stone a living thief got away with leaves its hollow for the thief's seat, and the hollow turns red
/* eslint-disable @next/next/no-img-element -- static art */
import { useEffect, useRef, useState } from "react";
import type { TableView } from "@/server/game";
import { isThiefRole } from "./knowledge";
import { ALTAR_CY, ALTAR_H, ALTAR_W, HOLLOWS, HOLLOW_R, W, seatSpot } from "./layout";

const STONES = [
  { card: "TUNGA_STONE", art: "/art/v2/stone_tunga-art.webp", glow: "255,190,60" },
  { card: "BHADRA_STONE", art: "/art/v2/stone_bhadra-art.webp", glow: "90,150,255" },
] as const;
const SIZE = 44;

/** the very start of a game: nobody has played or passed yet */
const atStart = (v: TableView) => v.phase.kind !== "over" && v.round === 1 && !v.events.some((e) => e.type === "play" || e.type === "pass");

const still = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** the altar itself: moonlight on it, its shadow on the ground, the stone and garland */
function AltarBase() {
  return (
    <>
      <div className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: W / 2, top: ALTAR_CY, width: ALTAR_W + 90, height: ALTAR_H + 90, background: "radial-gradient(closest-side, rgba(120,160,255,.22), rgba(120,160,255,0))" }} />
      <div className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: W / 2 + 4, top: ALTAR_CY + 10, width: ALTAR_W, height: ALTAR_H, background: "radial-gradient(closest-side, rgba(0,0,0,.6) 85%, rgba(0,0,0,0))" }} />
      <img src="/art/altar.webp" alt="" draggable={false} className="absolute -translate-x-1/2 -translate-y-1/2"
        style={{ left: W / 2, top: ALTAR_CY, width: ALTAR_W, height: ALTAR_H, filter: "brightness(.85)" }} />
    </>
  );
}

/** THE LOBBY (owner 2026-12-08): the same altar, waiting — the two hollows breathe, no Stones yet */
export function AltarStill() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-[1]">
      <AltarBase />
      {STONES.map(({ glow }, i) => (
        <div key={i} className="tt-hollow absolute rounded-full"
          style={{ left: HOLLOWS[i].x - HOLLOW_R * 1.8, top: HOLLOWS[i].y - HOLLOW_R * 1.8, width: HOLLOW_R * 3.6, height: HOLLOW_R * 3.6,
            background: `radial-gradient(closest-side, rgba(${glow},.32), rgba(${glow},.1) 55%, rgba(${glow},0))`, animationDelay: `-${i * 1.3}s` }} />
      ))}
    </div>
  );
}

export function Altar({ view, go = true }: { view: TableView; go?: boolean }) {
  // (owner 2026-12-09) at the end the Stones' journey plays first; the altar's flight waits for it (go)
  const over = view.phase.kind === "over" && go;
  // the opening plays once, when the table opens at the very start (a table opened mid-game stays quiet)
  const [opening] = useState(() => atStart(view));
  const stone = useRef<(HTMLImageElement | null)[]>([]);
  const hollow = useRef<(HTMLDivElement | null)[]>([]);
  const garland = useRef<HTMLDivElement | null>(null);

  // where each Stone ended, and whether a living thief got away with it
  const n = view.players.length;
  const ends = STONES.map(({ card }) => {
    const holder = over ? view.players.find((p) => (p.hand ?? []).includes(card)) : undefined;
    const stolen = Boolean(holder && holder.alive && holder.role && isThiefRole(holder.role));
    // the Stones above a seat at the end (Seats draws them ~60 above the seat's middle); no holder = from the night
    const from = holder ? (({ x, y }) => ({ x, y: y - 64 }))(seatSpot(holder.seat, view.you, n)) : { x: W / 2, y: -40 };
    // (moved here from the centre box) the role that held it at the end
    return { stolen, from, held: holder?.role ?? "the village" };
  });
  const village = over && view.phase.kind === "over" && view.phase.winner === "V";

  useEffect(() => {
    if (!opening || still()) return;
    STONES.forEach((_, i) => {
      const el = stone.current[i];
      if (!el) return;
      const drift = i === 0 ? -60 : 60;
      el.animate([
        { opacity: 0, transform: "scale(.5)" },
        { opacity: 1, transform: "scale(1)", offset: 0.18 },
        { opacity: 1, transform: "scale(1)", offset: 0.5 },
        { opacity: 1, transform: "translateY(-26px) scale(1.25)", offset: 0.66 },
        { opacity: 0, transform: `translate(${drift}px, -330px) scale(.35)` },
      ], { duration: 2800, easing: "cubic-bezier(.45,0,.3,1)", fill: "backwards" });
      hollow.current[i]?.animate([{ opacity: 1, transform: "scale(1.3)" }, { opacity: 1, transform: "scale(1.3)", offset: 0.55 }, { opacity: 0.5, transform: "scale(1)" }],
        { duration: 2800, easing: "ease-out" });
    });
  }, [opening]);

  useEffect(() => {
    if (!over || still()) return;
    ends.forEach(({ stolen, from }, i) => {
      const el = stone.current[i];
      if (!el) return;
      const h = HOLLOWS[i];
      const dx = from.x - h.x, dy = from.y - h.y;
      const delay = 500 + i * 450;
      if (stolen) {
        // it was in the altar's keeping, and now it is gone: up out of its hollow and off to the thief
        el.animate([
          { opacity: 1, transform: "scale(1)" },
          { opacity: 1, transform: "translateY(-14px) scale(1.2)", offset: 0.25 },
          { opacity: 1, transform: `translate(${dx}px, ${dy}px) scale(.75)`, offset: 0.85 },
          { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(.75)` },
        ], { duration: 1500, delay, easing: "cubic-bezier(.5,0,.3,1)", fill: "backwards" });
        hollow.current[i]?.animate([{ opacity: 0.4 }, { opacity: 0.4, offset: 0.5 }, { opacity: 1 }], { duration: 1500, delay, fill: "backwards" });
      } else {
        // home: from whoever held it, an arc back into its hollow, then a burst of light
        el.animate([
          { opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(.75)` },
          { opacity: 1, transform: `translate(${dx}px, ${dy}px) scale(.75)`, offset: 0.12 },
          { opacity: 1, transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 50}px) scale(1.15)`, offset: 0.6 },
          { opacity: 1, transform: "scale(1)" },
        ], { duration: 1400, delay, easing: "cubic-bezier(.4,0,.2,1)", fill: "backwards" });
        hollow.current[i]?.animate([{ opacity: 0.3, transform: "scale(.8)" }, { opacity: 0.3, transform: "scale(.8)", offset: 0.85 }, { opacity: 1, transform: "scale(1.9)", offset: 0.92 }, { opacity: 1, transform: "scale(1.15)" }],
          { duration: 1900, delay, easing: "ease-out", fill: "backwards" });
      }
    });
    if (village) garland.current?.animate([{ opacity: 0 }, { opacity: 0, offset: 0.6 }, { opacity: 1 }], { duration: 2400, fill: "backwards" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the game ends
  }, [over]);

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-[1]">
      <AltarBase />
      {village && (
        <div ref={garland} className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{ left: W / 2, top: ALTAR_CY - 6, width: ALTAR_W * 0.8, height: ALTAR_W * 0.8, boxShadow: "0 0 26px 8px rgba(255,170,40,.55), inset 0 0 26px 6px rgba(255,170,40,.45)" }} />
      )}
      {STONES.map(({ art, glow }, i) => {
        const h = HOLLOWS[i];
        const { stolen } = ends[i];
        // the hollow's light: faint and breathing in play, bright when its Stone is home, red when it was stolen
        const light = over ? (stolen ? "232,67,75" : glow) : glow;
        return (
          <div key={i}>
            <div ref={(el) => { hollow.current[i] = el; }} className={`absolute rounded-full ${over ? "" : "tt-hollow"}`}
              style={{ left: h.x - HOLLOW_R * 1.8, top: h.y - HOLLOW_R * 1.8, width: HOLLOW_R * 3.6, height: HOLLOW_R * 3.6,
                background: `radial-gradient(closest-side, rgba(${light},${over ? 0.75 : 0.32}), rgba(${light},${over ? 0.25 : 0.1}) 55%, rgba(${light},0))`,
                animationDelay: `-${i * 1.3}s` }} />
            {over && (
              // who held this Stone at the end, above its hollow (the centre box used to show this)
              <span className="tt-pop absolute max-w-[86px] -translate-x-1/2 truncate whitespace-nowrap rounded-full bg-[#021230f0] px-1.5 py-[1px] text-[10.5px] font-bold leading-[16px] text-white"
                style={{ left: h.x + (i === 0 ? -9 : 9), top: h.y - HOLLOW_R - 26, boxShadow: `inset 0 0 0 1.5px rgba(${light},.9)`, animationDelay: "1.6s" }}>{ends[i].held}</span>
            )}
            {(opening || over) && (
              <img ref={(el) => { stone.current[i] = el; }} src={art} alt="" draggable={false} className="absolute object-contain drop-shadow-[0_3px_6px_rgba(0,0,0,.7)]"
                style={{ left: h.x - SIZE / 2, top: h.y - SIZE / 2, width: SIZE, height: SIZE,
                  // what stays after the moment: home Stones in their hollows; a stolen Stone and the opening Stones are gone
                  opacity: over && !stolen ? 1 : 0 }} />
            )}
          </div>
        );
      })}
    </div>
  );
}
