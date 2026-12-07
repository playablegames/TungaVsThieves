import { announce, chat } from "@/server/game";
import { body, handle, tokenOf } from "@/server/http";

export async function POST(req: Request, ctx: RouteContext<"/api/games/[code]/chat">) {
  const { code } = await ctx.params;
  return handle(async () => {
    const b = await body(req);
    // (owner 2026-12-07) ANNOUNCE: { about, text } — said to everyone, about one player
    if (b.about !== undefined) { await announce(code, tokenOf(req), b.about, b.text); return { ok: true }; }
    return chat(code, tokenOf(req), b.text);
  });
}
