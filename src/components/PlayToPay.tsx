"use client";
// PLAY TO PAY (owner 2026-11-29, slim test, sketch approved): one line on the home screen + a cream card sheet.
// Signed out: "◆ Win a free Bale box ›" → sheet with Sign in with Google. Signed in: "◆ 120 / 500 points ›" → progress.
import { useState } from "react";
import { signInWithGoogle, signOut, usePoints } from "@/lib/client";

const PER_WIN = 10;

export function PlayToPayLine({ startOpen = false }: { startOpen?: boolean }) {
  const p = usePoints();
  const [open, setOpen] = useState(startOpen);
  const [busy, setBusy] = useState(false);
  if (!p) return <div className="min-h-11" aria-hidden />; // keep the layout still while it loads
  // all the test's boxes are taken: nothing to offer someone who isn't playing for points yet
  if (!p.signedIn && p.ended) return null;

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="box-focus flex min-h-11 w-full items-center justify-center gap-2 rounded-lg text-[15px] font-semibold text-boxgold">
        <span aria-hidden>◆</span>
        {!p.signedIn ? "Win a free Bale box" : p.won ? "Your free Bale box" : `${Math.min(p.points, p.goal)} / ${p.goal} points`}
        <span aria-hidden className="text-boxgold/70">›</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-20 flex items-end justify-center bg-night-deep/70" onClick={() => setOpen(false)}>
          <div role="dialog" aria-labelledby="ptp-title" onClick={(e) => e.stopPropagation()}
            className="sheet-up flex w-full max-w-md flex-col gap-4 rounded-t-3xl bg-stock px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6 font-[family-name:var(--font-text)] text-card-ink shadow-[0_-12px_40px_rgba(0,0,0,.6)]">
            <span aria-hidden className="mx-auto -mt-2 h-1 w-10 rounded-full bg-card-ink/20" />
            {p.signedIn ? (
              <>
                <h2 id="ptp-title" className="font-[family-name:var(--font-engraved)] text-[28px] font-bold leading-tight tracking-wide">
                  {Math.min(p.points, p.goal)} / {p.goal}
                </h2>
                <div className="h-3 w-full overflow-hidden rounded-full bg-card-ink/15" role="progressbar"
                  aria-valuemin={0} aria-valuemax={p.goal} aria-valuenow={Math.min(p.points, p.goal)}>
                  <div className="h-full rounded-full bg-marigold-deep transition-[width] duration-700"
                    style={{ width: `${Math.min(100, (p.points / p.goal) * 100)}%` }} />
                </div>
                <p className="text-[15px] text-card-ink/75">
                  {p.won ? "Your Bale box is on its way" : p.ended ? "All the free boxes are taken"
                    : p.points >= p.goal ? "You've won a Bale box" : `${Math.ceil((p.goal - p.points) / PER_WIN)} wins to go`}
                </p>
                <button type="button" onClick={() => setOpen(false)}
                  className="btn-gold min-h-14 whitespace-nowrap rounded-full text-[17px] font-semibold">Done</button>
                {/* a shared phone: let the next person use their own Google account */}
                <button type="button" onClick={() => { void signOut(); setOpen(false); }}
                  className="-mt-1 min-h-11 truncate text-[13px] text-card-ink/60">
                  {p.email} · <span className="underline">Sign out</span>
                </button>
              </>
            ) : (
              <>
                <div className="flex flex-col gap-1">
                  <h2 id="ptp-title" className="font-[family-name:var(--font-engraved)] text-[24px] font-bold uppercase leading-tight tracking-wide">
                    Win a free Bale box
                  </h2>
                  <p className="text-[15px] leading-snug text-card-ink/75">
                    Win at a table of 4+ friends = 10 points.<br />500 points = Bale, free.
                  </p>
                </div>
                <button type="button" disabled={busy} onClick={() => { setBusy(true); void signInWithGoogle(); }}
                  className="btn-gold flex min-h-14 items-center justify-center gap-3 whitespace-nowrap rounded-full text-[17px] font-semibold">
                  <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[16px] font-bold text-[#4285F4]">G</span>
                  {busy ? "One moment…" : "Sign in with Google"}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
