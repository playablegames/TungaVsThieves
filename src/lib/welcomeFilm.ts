"use client";
// The Welcome film (video/Welcome.tsx) is fetched while the group waits in the lobby, so it starts at once when the game
// does. Not fetched early on Data Saver / slow data: there it streams, and the intro goes on without it if it can't start.
const URL_ = "/video/welcome-v5.mp4";
let ready: string | null = null, loading = false;

export async function preloadWelcome() {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (ready || loading || c?.saveData || (c?.effectiveType && c.effectiveType !== "4g")) return;
  loading = true;
  try {
    const r = await fetch(URL_, { priority: "low" } as RequestInit);
    if (r.ok) ready = URL.createObjectURL(await r.blob());
  } catch { /* offline for a moment: it streams when it plays */ }
  loading = false;
}
export const welcomeSrc = () => ready ?? URL_;
