"use client";
// PLAY TO PAY (owner 2026-11-29, slim test, screens approved): one line on the home screen + a cream card sheet.
// Signed out: "◆ Win a free Bale box ›" → Sign in with Google. Signed in: "◆ 120 / 500 points ›" → progress.
// At 500: ① GET MY BALE BOX → ② where to send it → ③ BALE IS YOURS (gift locked in, NO buy button; small
// "Try Bale now, free online" link) → ④ ONE thank-you offer: same parcel, + Tunga, cash on delivery / Continue.
// Free never sits beside paid: by ④ the Bale is already theirs (research: zero-price effect; CCPA dark-pattern rules —
// not pre-ticked, full price shown, plain Continue, shown once).
import { useState } from "react";
import { answerOffer, claimBox, lookupPin, signInWithGoogle, signOut, usePoints, type Points } from "@/lib/client";

const PER_WIN = 10;
const BALE_ONLINE = "https://bale.playablegames.in";
type Step = "progress" | "address" | "booked" | "offer" | "done";

const field = "min-h-14 w-full rounded-xl border-[1.5px] border-card-ink/30 bg-white/60 px-4 text-[17px] font-medium text-card-ink caret-marigold-deep outline-none placeholder:font-normal placeholder:text-card-ink/40 focus:border-marigold-deep";
const title = "font-[family-name:var(--font-engraved)] text-[24px] font-bold uppercase leading-tight tracking-wide";
const gold = "btn-gold flex min-h-14 w-full items-center justify-center gap-3 whitespace-nowrap rounded-full text-[17px] font-semibold";

export function PlayToPayLine({ startOpen = false, hideLine = false }: { startOpen?: boolean; hideLine?: boolean }) {
  const p = usePoints();
  const [open, setOpen] = useState(startOpen);
  if (!p) return hideLine ? null : <div className="min-h-11" aria-hidden />; // keep the layout still while it loads
  // the test is over (date or boxes): nothing to offer someone who isn't playing for points yet
  if (!p.signedIn && p.ended) return null;
  const label = !p.signedIn ? "Win a free Bale box" : p.won ? "Your free Bale box" : `${Math.min(p.points, p.goal)} / ${p.goal} points`;

  return (
    <>
      {!hideLine && <button type="button" onClick={() => setOpen(true)}
        className="box-focus flex min-h-11 w-full items-center justify-center gap-2 rounded-lg text-[15px] font-semibold text-boxgold">
        <span aria-hidden>◆</span>{label}<span aria-hidden className="text-boxgold/70">›</span>
      </button>}
      {open && <Sheet p={p} onClose={() => setOpen(false)} />}
    </>
  );
}

function Sheet({ p, onClose }: { p: Points; onClose: () => void }) {
  // a box claimed earlier whose offer was never answered reopens on ③ → ④
  const [step, setStep] = useState<Step>(p.signedIn && p.pending ? "booked" : "progress");
  const [order, setOrder] = useState<number | null>(p.signedIn && p.pending ? p.pending.order : null);
  const [added, setAdded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ phone: "", name: "", address: "", pin: "" });
  const [place, setPlace] = useState("");

  const run = async (f: () => Promise<void>) => {
    setBusy(true); setError(null);
    try { await f(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const setPin = (v: string) => {
    const pin = v.replace(/\D/g, "").slice(0, 6);
    setForm((f) => ({ ...f, pin }));
    setPlace("");
    if (pin.length === 6) void lookupPin(pin).then((r) => setPlace(r.city ? `${r.city}, ${r.state}` : "PIN not found"));
  };
  const formOk = form.phone.replace(/\D/g, "").length >= 10 && form.name.trim().length >= 2 && form.address.trim().length >= 8 && form.pin.length === 6 && place !== "PIN not found";
  // the sheet can't be tapped away between claiming and answering the offer (the order waits on the answer)
  const locked = step === "booked" || step === "offer";

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-night-deep/70" onClick={() => !locked && !busy && onClose()}>
      <div role="dialog" aria-labelledby="ptp-title" onClick={(e) => e.stopPropagation()}
        className="sheet-up flex max-h-[100dvh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-3xl bg-stock px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6 font-[family-name:var(--font-text)] text-card-ink shadow-[0_-12px_40px_rgba(0,0,0,.6)]">
        <span aria-hidden className="mx-auto -mt-2 h-1 w-10 shrink-0 rounded-full bg-card-ink/20" />

        {!p.signedIn && (<>
          <div className="flex flex-col gap-1">
            <h2 id="ptp-title" className={title}>Win a free Bale box</h2>
            <p className="text-[15px] leading-snug text-card-ink/75">Win a game, with friends or bots = 10 points.<br />500 points = Bale, free.</p>
          </div>
          <button type="button" disabled={busy} onClick={() => { setBusy(true); void signInWithGoogle(); }} className={gold}>
            <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[16px] font-bold text-[#4285F4]">G</span>
            {busy ? "One moment…" : "Sign in with Google"}
          </button>
        </>)}

        {p.signedIn && step === "progress" && (<>
          <h2 id="ptp-title" className="font-[family-name:var(--font-engraved)] text-[28px] font-bold leading-tight tracking-wide">
            {Math.min(p.points, p.goal)} / {p.goal}
          </h2>
          <div className="h-3 w-full overflow-hidden rounded-full bg-card-ink/15" role="progressbar" aria-valuemin={0} aria-valuemax={p.goal} aria-valuenow={Math.min(p.points, p.goal)}>
            <div className="h-full rounded-full bg-marigold-deep transition-[width] duration-700" style={{ width: `${Math.min(100, (p.points / p.goal) * 100)}%` }} />
          </div>
          <p className="text-[15px] text-card-ink/75">
            {p.won ? "Your Bale box is on its way" : p.ended ? "The free box offer has ended"
              : p.points >= p.goal ? "You've won a Bale box" : `${Math.ceil((p.goal - p.points) / PER_WIN)} wins to go`}
          </p>
          {!p.won && !p.ended && p.points >= p.goal
            ? <button type="button" onClick={() => setStep("address")} className={gold}>GET MY BALE BOX</button>
            : <button type="button" onClick={onClose} className={gold}>Done</button>}
          <button type="button" onClick={() => { void signOut(); onClose(); }} className="-mt-1 min-h-11 truncate text-[13px] text-card-ink/60">
            {p.email} · <span className="underline">Sign out</span>
          </button>
        </>)}

        {p.signedIn && step === "address" && (
          <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void run(async () => { const r = await claimBox(form); setOrder(r.order); setStep("booked"); }); }}>
            <h2 id="ptp-title" className={title}>Where do we send it?</h2>
            <input aria-label="Phone" type="tel" inputMode="tel" autoComplete="tel-national" maxLength={16} placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={field} />
            <input aria-label="Full name" autoComplete="name" maxLength={60} placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={field} />
            <input aria-label="House, street, area" autoComplete="street-address" maxLength={200} placeholder="House, street, area" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={field} />
            <div className="flex items-center gap-3">
              <input aria-label="PIN code" inputMode="numeric" autoComplete="postal-code" placeholder="PIN code" value={form.pin} onChange={(e) => setPin(e.target.value)} className={`${field.replace("w-full", "w-36")} shrink-0`} />
              <span aria-live="polite" className={`text-[15px] ${place === "PIN not found" ? "text-crimson-deep" : "text-card-ink/75"}`}>{place}</span>
            </div>
            <p className="text-[14px] text-card-ink/70">Your points go back to 0.</p>
            {error && <p role="alert" className="rounded-xl bg-crimson-deep p-3 text-center text-[14px] text-white">{error}</p>}
            <button type="submit" disabled={busy || !formOk} className={gold}>{busy ? "One moment…" : "SEND MY BALE"}</button>
          </form>
        )}

        {p.signedIn && step === "booked" && (<>
          <h2 id="ptp-title" className={`${title} text-center`}>✦ Bale is yours ✦</h2>
          {/* eslint-disable-next-line @next/next/no-img-element -- static art */}
          <img src="/art/pp-bale-box.webp" alt="The Bale box" className="mx-auto w-52 mix-blend-multiply" />
          <p className="text-center text-[15px] text-card-ink/75">Order #{order} · worth ₹499<br />Free. Packing it for you.</p>
          <button type="button" onClick={() => setStep("offer")} className={gold}>Next</button>
          <a href={BALE_ONLINE} target="_blank" rel="noopener" className="-mt-1 flex min-h-11 items-center justify-center text-[14px] text-card-ink/70 underline">Try Bale now, free online</a>
        </>)}

        {p.signedIn && step === "offer" && (<>
          <h2 id="ptp-title" className={title}>Same parcel, no extra delivery</h2>
          {/* eslint-disable-next-line @next/next/no-img-element -- static art */}
          <img src="/art/pp-tunga-box.webp" alt="The Tunga vs Thieves box" className="mx-auto w-52 mix-blend-multiply" />
          <p className="text-[15px] text-card-ink/75">Add {p.offer.name}<br />Pay ₹{p.offer.price} when it arrives</p>
          {error && <p role="alert" className="rounded-xl bg-crimson-deep p-3 text-center text-[14px] text-white">{error}</p>}
          <button type="button" disabled={busy} className={gold}
            onClick={() => void run(async () => { await answerOffer("tunga"); setAdded(true); setStep("done"); })}>
            {busy ? "One moment…" : `ADD TUNGA ₹${p.offer.price}`}
          </button>
          <button type="button" disabled={busy} className="min-h-12 text-[16px] font-semibold text-card-ink/80"
            onClick={() => void run(async () => { await answerOffer("none"); setStep("done"); })}>
            Continue
          </button>
        </>)}

        {p.signedIn && step === "done" && (<>
          <h2 id="ptp-title" className={title}>{added ? "Both are on their way" : "Your Bale is on its way"}</h2>
          <p className="text-[15px] text-card-ink/75">We&apos;ll WhatsApp you the tracking.</p>
          <button type="button" onClick={() => { onClose(); location.replace("/"); }} className={gold}>Done</button>
        </>)}
      </div>
    </div>
  );
}
