import { ready } from "@/server/game";
import { handle, tokenOf } from "@/server/http";

export async function POST(req: Request, ctx: RouteContext<"/api/games/[code]/ready">) {
  const { code } = await ctx.params;
  return handle(() => ready(code, tokenOf(req)));
}
