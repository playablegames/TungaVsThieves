import { attachAccount } from "@/server/game";
import { handle, tokenOf } from "@/server/http";
import { limit } from "@/server/limits";
import { userOf } from "@/server/points";

/** PLAY TO PAY: tie the signed-in Google account to this phone's seat (signed in after sitting down) */
export async function POST(req: Request, ctx: RouteContext<"/api/games/[code]/account">) {
  const { code } = await ctx.params;
  return handle(async () => { await limit(req, "account"); return attachAccount(code, tokenOf(req), (await userOf(req))?.id); });
}
