"use client";
// EMAIL CODE SIGN-IN, for Instagram / Facebook visitors only (owner 2026-12-03: "if insta then email code, if direct
// then one tap"). Google refuses to sign anyone in inside those apps' own browsers, but a typed code works there: the
// person never leaves Instagram. Same Supabase account as Google when it is the same email (Supabase links them).
// The game emails the code itself through our Google Workspace mailbox (src/server/emailcode.ts).
import { useRef, useState } from "react";
import { realtime } from "@/lib/client";

const field = "min-h-14 w-full rounded-xl border-[1.5px] border-[#747775] bg-white px-4 text-[17px] text-[#1f1f1f] outline-none placeholder:text-[#747775] focus:border-[#0b57d0]";
const blue = "flex min-h-12 w-full items-center justify-center rounded-full bg-[#0b57d0] text-[16px] font-medium text-white disabled:opacity-50";

export function EmailCode({ onSignedIn, onClose }: { onSignedIn: () => void; onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [len, setLen] = useState(6);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const mail = email.trim().toLowerCase();
  const mailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail);

  async function send() {
    if (!mailOk) return;
    setBusy(true); setError(null);
    // the game emails the code itself (our own mailbox), see src/server/emailcode.ts
    const res = await fetch("/api/auth/code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: mail }) }).catch(() => null);
    const json = (await res?.json().catch(() => ({}))) as { length?: number; error?: string };
    setBusy(false);
    if (!res?.ok) { setError(res?.status === 429 ? "Too many tries. Wait a few minutes, then try again." : json.error || "Couldn't send the code. Try again."); return; }
    setLen(json.length || 6);
    setSent(true);
    setTimeout(() => codeRef.current?.focus(), 50);
  }
  async function verify(token: string) {
    if (!realtime || token.length < 6) return;
    setBusy(true); setError(null);
    let { error } = await realtime.auth.verifyOtp({ email: mail, token, type: "email" });
    if (error) ({ error } = await realtime.auth.verifyOtp({ email: mail, token, type: "magiclink" }));
    setBusy(false);
    if (error) { setError("That code didn't work. Check it, or send a new one."); return; }
    onSignedIn();
  }

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-black/60" onClick={() => !busy && onClose()}>
      <div role="dialog" aria-label="Sign in with an email code" onClick={(e) => e.stopPropagation()}
        style={{ fontFamily: "Roboto, Arial, sans-serif" }}
        className="sheet-up flex w-full max-w-md flex-col gap-3 rounded-t-[28px] bg-white px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 text-[#1f1f1f] shadow-[0_-8px_30px_rgba(0,0,0,.35)]">
        <span aria-hidden className="mx-auto mb-2 h-1 w-9 rounded-full bg-[#c4c7c5]" />
        {!sent ? (
          <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void send(); }}>
            <input type="email" inputMode="email" autoComplete="email" autoFocus aria-label="Your email" placeholder="Your email"
              value={email} maxLength={120} onChange={(e) => setEmail(e.target.value)} className={field} />
            <button type="submit" disabled={busy || !mailOk} className={blue}>{busy ? "Sending…" : "Send code"}</button>
          </form>
        ) : (
          <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void verify(code); }}>
            <p className="text-[15px] text-[#444746]">Code sent to <b className="text-[#1f1f1f]">{mail}</b></p>
            <input ref={codeRef} inputMode="numeric" autoComplete="one-time-code" aria-label="Code from the email" placeholder="Code"
              value={code} maxLength={10}
              onChange={(e) => { const v = e.target.value.replace(/\D/g, ""); setCode(v); if (v.length === len) void verify(v); }}
              className={`${field} text-center text-[22px] tracking-[0.4em]`} />
            <p className="-mt-1 text-center text-[13px] text-[#747775]">Not in your inbox? Check Spam.</p>
            <button type="submit" disabled={busy || code.length < len} className={blue}>{busy ? "Checking…" : "Play"}</button>
            <button type="button" disabled={busy} onClick={() => { setSent(false); setCode(""); setError(null); }}
              className="min-h-11 text-[14px] font-medium text-[#0b57d0]">Change email or send again</button>
          </form>
        )}
        {error && <p role="alert" className="text-center text-[14px] text-[#b3261e]">{error}</p>}
      </div>
    </div>
  );
}
