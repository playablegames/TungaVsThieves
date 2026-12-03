"use client";
// (owner 2026-12-03: "there's no option to logout") the signed-in email + Sign out, in the menu's Settings sheet.
// Signing out ends the session on this phone only; the next Play asks to sign in again.
import { useEffect, useState } from "react";
import { realtime, signOut } from "@/lib/client";

export function AccountLine() {
  const [email, setEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    void realtime?.auth.getSession().then((r) => { if (live) setEmail(r.data.session?.user.email ?? null); });
    return () => { live = false; };
  }, []);
  if (!email) return null;
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl bg-night-deep/60 px-4 py-3 text-[14px] text-moon">
      <span className="min-w-0 truncate">Signed in as <b className="text-white">{email}</b></span>
      <button type="button" disabled={busy}
        onClick={async () => { setBusy(true); await signOut()?.catch(() => {}); try { localStorage.removeItem("tunga:name"); } catch {} setEmail(null); setBusy(false); }}
        className="min-h-11 shrink-0 rounded-full border border-moon/40 px-4 font-semibold text-white disabled:opacity-50">
        {busy ? "…" : "Sign out"}
      </button>
    </div>
  );
}
