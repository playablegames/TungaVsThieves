"use client";
// THE STONES' JOURNEY (owner 2026-12-09: "B, full journey replay … avoid the lines 'I took your stones' and all"). At the
// end, on the table itself: both Stones appear where they were dealt, then hop seat to seat in the order they really
// moved (a pass, a Hera Pheri, a Bhukamp, a vote…) — only a small chip names what moved them. No sentences. Then the
// altar takes over (Stones fly home / to the thief). The hops come from the server-only "stone_move" record, which the
// end view opens up (view.story).
import { useEffect, useState } from "react";
import type { TableView } from "@/server/game";
import type { Card } from "@/rules/game";
import { CardIcon } from "@/components/CardIcon";
import { CARD } from "@/lib/cards";
import { play } from "@/lib/sfx";
import { CY, W, seatSpot } from "./layout";

type Spot = number | "pile" | "deck" | "discard";
interface Hop { card: "TUNGA_STONE" | "BHADRA_STONE"; from: Spot | null; to: Spot; how: string }
const ART = { TUNGA_STONE: "/art/v2/stone_tunga-art.webp", BHADRA_STONE: "/art/v2/stone_bhadra-art.webp" } as const;
const DEAL_MS = 1100, HOP_MS = 1150;

export function stoneHops(view: TableView): Hop[] {
  return ((view as { story?: TableView["events"] }).story ?? []).filter((e) => e.type === "stone_move").map((e) => e.data as unknown as Hop);
}
export const replayMs = (hops: Hop[]) => (hops.length ? DEAL_MS + hops.filter((h) => h.how !== "deal").length * HOP_MS + 600 : 0);

const label = (how: string) => (how === "pass" ? "Passed" : how in CARD ? CARD[how as Card].name : how === "FAISLA" ? "Voted out" : how);

export function StoneReplay({ view, onDone }: { view: TableView; onDone: () => void }) {
  const hops = stoneHops(view);
  const moves = hops.filter((h) => h.how !== "deal");
  const [step, setStep] = useState(-1); // -1 = the deal fading in, then one hop per step
  const n = view.players.length;
  const at = (s: Spot | null) => (typeof s === "number" ? (({ x, y }) => ({ x, y: y - 64 }))(seatSpot(s, view.you, n)) : { x: W / 2, y: CY + 40 });

  useEffect(() => {
    if (!hops.length) { onDone(); return; }
    const id = setTimeout(() => { if (step >= moves.length - 1) onDone(); else { setStep(step + 1); play("tap"); } }, step < 0 ? DEAL_MS : HOP_MS);
    return () => clearTimeout(id);
  }, [step, hops.length, moves.length, onDone]);

  if (!hops.length) return null;
  // where each Stone is after `step` hops
  const where: Record<string, Spot> = {};
  for (const h of hops) if (h.how === "deal") where[h.card] = h.to;
  moves.slice(0, step + 1).forEach((h) => { where[h.card] = h.to; });
  const now = step >= 0 ? moves[step] : null;

  return (
    <div className="pointer-events-none absolute inset-0 z-[6]" aria-label="How the Stones moved" role="img">
      {(Object.keys(ART) as (keyof typeof ART)[]).filter((c) => where[c] !== undefined).map((c) => {
        const p = at(where[c]);
        return (
          <div key={c} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: p.x, top: p.y, transition: "left .85s cubic-bezier(.45,0,.3,1), top .85s cubic-bezier(.45,0,.3,1)" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ART[c]} alt="" className={`size-[38px] drop-shadow-[0_0_10px_rgba(255,220,120,.9)] ${step < 0 ? "tt-pop" : ""}`} />
            {now?.card === c && (
              <span key={step} className="tt-pop absolute left-1/2 top-[40px] flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-[#021230f0] px-2 py-[2px] text-[11.5px] font-semibold text-[#ffe7a6] shadow-[inset_0_0_0_1px_rgba(247,187,31,.7)]">
                {now.how in CARD && <CardIcon c={now.how as Card} className="size-[14px]" />}{label(now.how)}
              </span>
            )}
          </div>
        );
      })}
      <p className="absolute inset-x-0 text-center font-[family-name:var(--font-cinzel)] text-[13px] font-bold tracking-[3px] text-[#f7bb1f] [text-shadow:0_2px_6px_#000]" style={{ top: 64 }}>
        THE STONES&apos; JOURNEY
      </p>
      <button onClick={() => { play("tap"); onDone(); }} className="pointer-events-auto absolute right-3 top-[58px] rounded-full bg-[#021230d9] px-3 py-1 text-[12.5px] font-semibold text-[#ffe7a6] shadow-[inset_0_0_0_1px_rgba(247,187,31,.6)]">Skip ▸</button>
    </div>
  );
}
