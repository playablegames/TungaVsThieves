// The server's clock (BGA has no phase timer either — the deadline is ours). Supabase pg_cron POSTs here every
// few seconds (supabase/migrations/0002_sweep.sql); a phone's own tick still closes its room on time while open.
import { sweep } from "@/server/game";
import { handle } from "@/server/http";
import { cleanLimits } from "@/server/limits";
import { releaseStale } from "@/server/points";

export const dynamic = "force-dynamic";
// PLAY TO PAY: claimed boxes whose thank-you offer was never answered ship after 30 min (checked at most every 5 min)
const run = async () => ({ ...(await sweep()), released: await releaseStale().catch(() => 0), limitsCleaned: await cleanLimits().catch(() => 0) });
export async function POST() { return handle(run); }
export async function GET() { return handle(run); }
