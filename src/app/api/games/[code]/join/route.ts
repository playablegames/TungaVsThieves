import { joinRoom } from "@/server/game";
import { body, handle } from "@/server/http";
import { limit } from "@/server/limits";
import { userOf } from "@/server/points";

export async function POST(req: Request, ctx: RouteContext<"/api/games/[code]/join">) {
  const { code } = await ctx.params;
  return handle(async () => {
    await limit(req, "join");
    const b = await body(req);
    return joinRoom(code, b.name, 0, b.games, (await userOf(req))?.id);
  });
}
