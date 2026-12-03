"use client";
// GOOGLE SIGN-IN, Google's own button + One Tap (2026-12-03, owner pasted Supabase's "Sign in with Google" guide).
// Before: signInWithOAuth sent the whole page away to Google and back, and Google's screen said "continue to
// wbidmtgnhiinvfnrsqkk.supabase.co" (looks like a scam). Now: Google's button opens a small popup over the game,
// Google shows OUR address (the page's origin), the ID token goes to Supabase with signInWithIdToken, and the game
// carries on where it was: no reload, no "/?go=" round trip. On Android Chrome with a Google account, One Tap offers
// the account at once.
// Needs (Google Auth Platform console): https://tunga.playablegames.in under "Authorized JavaScript origins" of the web
// client, and openid among the scopes. If Google's script can't load in 5 s, the old full-page sign-in is offered.
// Instagram / Facebook in-app browsers: Google blocks sign-in there on purpose, so the button is not offered.
import { useEffect, useRef, useState } from "react";
import { realtime, signInWithGoogle } from "@/lib/client";

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID
  ?? "669223745762-l0opeu2pl21mgaaj6koda2k13b1rrfa5.apps.googleusercontent.com"; // public id, not a secret

type Credential = { credential: string };
type Gsi = {
  initialize: (o: Record<string, unknown>) => void;
  renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
  prompt: () => void;
  cancel: () => void;
};
declare global { interface Window { google?: { accounts?: { id?: Gsi } } } }

/** Instagram, Facebook, TikTok, Snapchat … built-in browsers: Google refuses sign-in there (403 disallowed_useragent) */
export const inAppBrowser = () =>
  typeof navigator !== "undefined" && /Instagram|FBAN|FBAV|FB_IAB|Snapchat|musical_ly|BytedanceWebview|TikTok|Line\//i.test(navigator.userAgent);

let loading: Promise<Gsi> | null = null;
function loadGsi(): Promise<Gsi> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  loading ??= new Promise<Gsi>((ok, fail) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => (window.google?.accounts?.id ? ok(window.google.accounts.id) : fail(new Error("gsi")));
    s.onerror = () => { loading = null; fail(new Error("gsi")); };
    document.head.appendChild(s);
  });
  return loading;
}

/** raw nonce for Supabase, SHA-256 hex of it for Google (Supabase compares the two) */
async function makeNonce(): Promise<[string, string]> {
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce));
  return [nonce, Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("")];
}

/** `back` = where the old full-page sign-in returns to, used only if Google's button can't load */
export function GoogleButton({ onSignedIn, back }: { onSignedIn: () => void; back: string }) {
  const box = useRef<HTMLDivElement>(null);
  const done = useRef(onSignedIn);
  useEffect(() => { done.current = onSignedIn; }, [onSignedIn]);
  const [blocked] = useState(inAppBrowser);
  const [mode, setMode] = useState<"loading" | "ready" | "fallback" | "working">("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (blocked || !realtime) return;
    let live = true;
    const slow = setTimeout(() => live && setMode((m) => (m === "loading" ? "fallback" : m)), 5000);
    (async () => {
      try {
        const [gsi, [nonce, hashed]] = await Promise.all([loadGsi(), makeNonce()]);
        if (!live || !box.current) return;
        gsi.initialize({
          client_id: CLIENT_ID,
          nonce: hashed,
          ux_mode: "popup",
          itp_support: true,
          use_fedcm_for_prompt: true,
          cancel_on_tap_outside: true,
          callback: async (r: Credential) => {
            if (!live) return;
            setMode("working"); setError(null);
            const { error } = await realtime!.auth.signInWithIdToken({ provider: "google", token: r.credential, nonce });
            if (!live) return;
            if (error) { setError("Sign-in didn't finish. Try again."); setMode("ready"); return; }
            done.current();
          },
        });
        gsi.renderButton(box.current, {
          type: "standard", theme: "outline", size: "large", shape: "pill", text: "continue_with",
          logo_alignment: "center", width: Math.min(400, Math.max(200, box.current.offsetWidth)),
        });
        gsi.prompt(); // One Tap, where the phone has a Google account
        clearTimeout(slow);
        setMode("ready");
      } catch {
        if (live) setMode("fallback");
      }
    })();
    return () => { live = false; clearTimeout(slow); window.google?.accounts?.id?.cancel(); };
  }, [blocked]);

  if (blocked) {
    return (
      <p className="rounded-xl bg-[#f0f4f9] px-4 py-3 text-center text-[15px] leading-snug text-[#1f1f1f]">
        Google sign-in doesn&apos;t work inside this app.<br />Tap <b>•••</b> at the top, then <b>Open in browser</b>.
      </p>
    );
  }
  return (
    <div className="flex flex-col items-center gap-2">
      {/* Google draws its own button here (its look is Google's rule, not ours) */}
      <div ref={box} className={`flex min-h-[44px] w-full justify-center ${mode === "fallback" ? "hidden" : ""}`} />
      {mode === "loading" && <p className="text-[14px] text-[#444746]">Loading Google…</p>}
      {mode === "working" && <p className="text-[14px] text-[#444746]">Signing you in…</p>}
      {mode === "fallback" && (
        <button type="button" onClick={() => { setMode("working"); void signInWithGoogle(back)?.catch(() => setMode("fallback")); }}
          className="flex min-h-[44px] w-full items-center justify-center rounded-full border border-[#747775] bg-white text-[15px] font-medium text-[#1f1f1f]">
          Continue with Google
        </button>
      )}
      {error && <p role="alert" className="text-[14px] text-[#b3261e]">{error}</p>}
    </div>
  );
}
