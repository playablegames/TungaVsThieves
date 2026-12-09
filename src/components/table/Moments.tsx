"use client";
// BIG MOMENTS ON THE TABLE (owner 2026-12-09: "Dal Badal… should have given a popup, very silent card"; Teer Kaman
// "didn't show… was it hit or miss"). Nothing leaves the table and nothing takes a tap:
//  · Dal Badal: the thief's role card face up over the centre, "DAL BADAL", who they are and who swapped (3.4 s)
//  · Teer Kaman: a HIT / MISS stamp on the target's seat (2.8 s)
// Only moments that happen while you are at the table show (a reload stays quiet).
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { roleArt } from "@/components/CardIcon";
import type { TableView } from "@/server/game";
import { isThiefRole } from "./knowledge";
import { BOX_TOP, W, seatSpot } from "./layout";

type Ev = TableView["events"][number];
const SEEN = new Map<number, number>();
export const DAL_MS = 3400, STAMP_MS = 2800;

/** the newest event of this type that first showed less than `ms` ago (and after the table opened) */
function recent(events: Ev[], type: string, now: number | null, after: number, ms: number): Ev | null {
  if (now === null) return null;
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.n <= after) return null;
    if (e.type !== type) continue;
    if (!SEEN.has(e.n)) SEEN.set(e.n, now);
    return now - SEEN.get(e.n)! < ms ? e : null;
  }
  return null;
}

export function Moments({ view, now }: { view: TableView; now: number | null }) {
  const [opened] = useState(() => view.events.at(-1)?.n ?? 0);
  const names = view.players.map((p) => p.name);
  const dal = recent(view.events, "dal_badal", now, opened, DAL_MS);
  const tk = recent(view.events, "teer_kaman", now, opened, STAMP_MS);
  const dd = (dal?.data ?? {}) as { seat?: number; role?: string; targets?: number[] };
  const td = (tk?.data ?? {}) as { target?: number; hit?: boolean; roles?: string[] };
  const at = tk && typeof td.target === "number" ? seatSpot(td.target, view.you, view.players.length) : null;
  return (
    <>
      {dal && typeof dd.seat === "number" && (
        <div key={dal.n} className="tt-pop pointer-events-none absolute z-[8] w-[236px] -translate-x-1/2 rounded-2xl px-3 pb-3 pt-2.5 text-center shadow-[inset_0_0_0_2px_#f7bb1f,0_0_40px_rgba(247,187,31,.45),0_18px_40px_rgba(0,0,0,.75)]"
          style={{ left: W / 2, top: BOX_TOP - 96, background: "linear-gradient(rgba(45,31,74,.98), rgba(10,8,30,.98))" }} role="status" aria-live="assertive">
          <p className="font-[family-name:var(--font-cinzel)] text-[19px] font-black tracking-[2px] text-[#f7bb1f]">DAL BADAL</p>
          <img src={roleArt(dd.role) ?? "/art/cards/back.webp"} alt="" className="mx-auto mt-1.5 h-[112px] w-[78px] rounded-[7px] object-cover"
            style={{ boxShadow: `0 0 0 3px ${dd.role && isThiefRole(dd.role) ? "#ff8a7a" : "#f7bb1f"}, 0 10px 22px rgba(0,0,0,.6)` }} />
          <p className="mt-2 text-[15px] font-bold text-white">{names[dd.seat]} is <span className="text-[#ff8a7a]">{(dd.role ?? "").toUpperCase()}</span></p>
          <p className="mt-0.5 text-[12.5px] leading-snug text-[#e6dcff]">Roles shuffled with {(dd.targets ?? []).map((x) => names[x]).join(", ")}</p>
        </div>
      )}
      {tk && at && (
        <div key={tk.n} className="tt-stamp pointer-events-none absolute z-[8]" style={{ left: at.x, top: at.y - 8 }} role="status" aria-live="assertive">
          <div className="-translate-x-1/2 -translate-y-1/2 -rotate-12 whitespace-nowrap rounded-lg border-[3px] px-2.5 py-0.5 font-[family-name:var(--font-cinzel)] text-[24px] font-black tracking-[2px] shadow-[0_6px_16px_rgba(0,0,0,.7)]"
            style={td.hit ? { color: "#7ee0a1", borderColor: "#7ee0a1", background: "rgba(6,40,22,.92)" } : { color: "#ff8a7a", borderColor: "#ff8a7a", background: "rgba(48,10,10,.92)" }}>
            {td.hit ? "HIT" : "MISS"}
          </div>
        </div>
      )}
    </>
  );
}
