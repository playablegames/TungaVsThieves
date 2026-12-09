"use client";
// THE COACH LINE (owner 2026-12-09): one gold line above your cards; tap = why. At most one tip a turn; it hides in a
// spotlight and in a vote's last 5 seconds; 2 tips left untouched = quiet until the next round. See coach.ts.
import { useState } from "react";
import type { TableView } from "@/server/game";
import { play } from "@/lib/sfx";
import { coachTip, type Tip } from "./coach";

const SHOW_MS = 9000;

export function useCoach(view: TableView, plan: boolean, on: boolean, blocked: boolean, now: number): { tip: Tip | null; open: boolean; tap: () => void; close: () => void } {
  const [shown, setShown] = useState<{ key: string; at: number } | null>(null); // the tip on screen, since when
  const [turnKey, setTurnKey] = useState<Record<number, string>>({}); // turn count → the one tip it got
  const [done, setDone] = useState<Record<string, true>>({});
  const [open, setOpen] = useState<string | null>(null);
  const [ignored, setIgnored] = useState(0);
  const [quietRound, setQuietRound] = useState(-1);
  const turns = view.events.filter((e) => e.type === "turn").length;

  const candidate = on && !blocked && quietRound !== view.round ? coachTip(view, plan) : null;
  const allowed = candidate && !done[candidate.key] && (turnKey[turns] === undefined || turnKey[turns] === candidate.key) ? candidate : null;
  // a new tip comes on screen: remember when (state from the render before — React's "adjusting state" pattern)
  if (allowed && shown?.key !== allowed.key && now > 0) {
    setShown({ key: allowed.key, at: now });
    setTurnKey((t) => ({ ...t, [turns]: allowed.key }));
  }
  const live = allowed && shown?.key === allowed.key ? allowed : null;
  const expired = live !== null && now - shown!.at > SHOW_MS && open !== live.key;
  if (expired && live) { // left untouched: it counts as ignored; 2 in a row = quiet till the next round
    setDone((d) => ({ ...d, [live.key]: true }));
    if (ignored + 1 >= 2) { setQuietRound(view.round); setIgnored(0); } else setIgnored(ignored + 1);
  }
  const tip = live && !expired ? live : null;
  return {
    tip, open: tip !== null && open === tip.key,
    tap: () => { if (!tip) return; play("tap"); setIgnored(0); setOpen(open === tip.key ? null : tip.key); },
    close: () => { if (!tip) return; play("tap"); setIgnored(0); setDone((d) => ({ ...d, [tip.key]: true })); setOpen(null); },
  };
}

export function CoachLine({ tip, open, onTap, onClose }: { tip: Tip; open: boolean; onTap: () => void; onClose: () => void }) {
  return (
    <div className="tt-fade mx-3 flex items-start gap-2 rounded-2xl px-3 py-2 shadow-[inset_0_0_0_1.5px_#f7bb1f,0_6px_16px_rgba(0,0,0,.55)]"
      style={{ background: "linear-gradient(rgba(42,29,4,.97), rgba(26,17,2,.97))" }} role="status" aria-label="Coach tip">
      <button onClick={onTap} className="min-w-0 flex-1 text-left" aria-expanded={open}>
        <p className="text-[13.5px] font-semibold leading-[1.3] text-[#ffe7a6]"><span aria-hidden>💡 </span>{tip.text}</p>
        {open ? <p className="mt-1 text-[12.5px] leading-[1.35] text-[#ffe7a6c0]">{tip.why}</p>
          : <p className="mt-0.5 text-[11px] font-medium text-[#f7bb1f99]">tap · why</p>}
      </button>
      <button onClick={onClose} aria-label="Hide tip" className="grid size-7 shrink-0 place-items-center rounded-full text-[15px] text-[#ffe7a6a0] active:bg-white/10">✕</button>
    </div>
  );
}
